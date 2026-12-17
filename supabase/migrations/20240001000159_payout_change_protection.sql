-- ═══════════════════════════════════════════════════════════════════════════
-- Migration 159 — Protect the bank account that receives guest payments
--
-- Changing a property's payout account used to take effect at once, so one
-- stolen login could redirect its guest payments before anyone noticed. A
-- change now waits 72 hours in payout_account_changes, where the owner can
-- cancel it; the old account keeps receiving payments meanwhile. The
-- every-minute job applies it when it is due (lib/payouts/change.ts).
--
-- Row-level security also let a signed-in user reach the same result without
-- the app: an owner's session could write the payout columns on tenants, and
-- a manager's could make itself owner in tenant_members. Two triggers close
-- those for browser sessions. The app writes both with the service role, so
-- nothing it does changes.
-- ═══════════════════════════════════════════════════════════════════════════

create schema if not exists private;

-- ── Waiting changes ─────────────────────────────────────────────────────────

create table public.payout_account_changes (
  id                       uuid primary key default gen_random_uuid(),
  tenant_id                uuid not null references public.tenants(id) on delete cascade,
  requested_by             uuid,
  bank_code                text not null,
  account_number           text not null,
  account_name             text not null,
  settlement_bank          text not null,
  status                   text not null default 'pending'
    check (status in ('pending', 'applying', 'applied', 'cancelled', 'failed')),
  requested_at             timestamptz not null default now(),
  apply_after              timestamptz not null default now() + interval '72 hours',
  -- When the job should next pick it up: the end of the wait, then retries.
  next_attempt_at          timestamptz not null default now() + interval '72 hours',
  attempts                 integer not null default 0,
  last_error               text,
  closed_at                timestamptz,
  closed_by                uuid,
  constraint payout_change_waits_72_hours check (
    apply_after >= requested_at + interval '72 hours' and next_attempt_at >= apply_after
  )
);

comment on table public.payout_account_changes is
  'Requested changes to a property''s payout bank account. Each waits 72 hours and can be cancelled by the owner. Service role only.';

-- One open change per property.
create unique index payout_account_changes_one_open
  on public.payout_account_changes (tenant_id)
  where status in ('pending', 'applying');

create index payout_account_changes_due
  on public.payout_account_changes (next_attempt_at)
  where status in ('pending', 'applying');

alter table public.payout_account_changes enable row level security;
revoke all on public.payout_account_changes from anon, authenticated;
grant all on public.payout_account_changes to service_role;

-- ── Payout columns: the app only, never a browser session ───────────────────

create or replace function private.guard_payout_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') and (
       new.paystack_subaccount_code is distinct from old.paystack_subaccount_code
    or new.paystack_bank_code       is distinct from old.paystack_bank_code
    or new.paystack_bank_account_no is distinct from old.paystack_bank_account_no
    or new.paystack_settlement_bank is distinct from old.paystack_settlement_bank
    or new.paystack_account_name    is distinct from old.paystack_account_name
  ) then
    raise exception 'Change the payout account in Settings → Payouts'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger guard_payout_columns
  before update on public.tenants
  for each row execute function private.guard_payout_columns();

-- ── Owner memberships: only an owner may add, change or remove one ──────────

create or replace function private.guard_owner_memberships()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_tenant uuid := case when tg_op = 'DELETE' then old.tenant_id else new.tenant_id end;
begin
  if current_user in ('anon', 'authenticated')
     and (   (tg_op <> 'DELETE' and new.role::text = 'owner')
          or (tg_op <> 'INSERT' and old.role::text = 'owner'))
     and not exists (
       select 1 from public.tenant_members m
        where m.tenant_id = v_tenant
          and m.user_id   = auth.uid()
          and m.role::text = 'owner'
          and m.is_active
     )
  then
    raise exception 'Only an owner can add, change or remove an owner'
      using errcode = '42501';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create trigger guard_owner_memberships
  before insert or update or delete on public.tenant_members
  for each row execute function private.guard_owner_memberships();

-- ── Run the every-minute job when a payout change is due ────────────────────
-- Same function as migration 158 with one more check.

create or replace function private.invoke_webhook_deliveries()
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url        text;
  v_secret     text;
  v_request_id bigint;
begin
  -- Skip the HTTP call entirely when nothing is due.
  if not (
       -- Webhooks waiting to be sent (or retried).
       exists (select 1 from public.webhook_events where status = 'pending')
       -- Another site's calendar due a sync (same test as ical_claim_due_feeds).
    or exists (select 1 from public.room_calendar_feeds where next_sync_at <= now())
       -- A payout account change whose 72 hours are over, or due a retry.
    or exists (
         select 1 from public.payout_account_changes
          where status in ('pending', 'applying')
            and next_attempt_at <= now()
       )
       -- A Connect booking not yet acknowledged and not yet alerted, past the
       -- two-minute floor in alertUnacknowledgedBookings(); the route applies
       -- each property's own timeout.
    or exists (
         select 1 from public.bookings
          where connect_status = 'pending'
            and connect_alerted_at is null
            and status::text in ('pending_confirmation', 'confirmed')
            and created_at < now() - interval '2 minutes'
       )
       -- The hourly Connect request-log trim (the route checks the same minute).
    or extract(minute from (now() at time zone 'utc')) = 7
  ) then
    return null;
  end if;

  select decrypted_secret
    into v_url
    from vault.decrypted_secrets
   where name = 'webhook_deliveries_url';

  select decrypted_secret
    into v_secret
    from vault.decrypted_secrets
   where name = 'webhook_deliveries_secret';

  if nullif(btrim(v_url), '') is null then
    raise exception 'Vault secret webhook_deliveries_url is not configured';
  end if;

  if nullif(btrim(v_secret), '') is null then
    raise exception 'Vault secret webhook_deliveries_secret is not configured';
  end if;

  select net.http_post(
    url                  := v_url,
    headers              := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_secret
    ),
    body                 := jsonb_build_object(
      'scheduler', 'supabase_cron',
      'requested_at', now()
    ),
    timeout_milliseconds := 60000
  )
  into v_request_id;

  return v_request_id;
end;
$$;

revoke all on function private.invoke_webhook_deliveries()
  from public, anon, authenticated;
