-- ═══════════════════════════════════════════════════════════════════════════
-- 164: three small fixes approved by the owner on 2026-12-18.
--
--   1. Activity log: a payment row inserted as 'pending' (a guest's bank
--      transfer waiting for approval, or a mobile money charge the guest
--      hasn't approved yet) was logged as "payment.recorded" / "Payment of
--      GHS … recorded via …". It is now logged as "payment.submitted" with
--      wording that says it is waiting. Paid rows are logged as before.
--      Existing rows are left as they are (the app rewords them on screen).
--
--   2. Inbox: conversations get last_message_sender_id, kept up to date by
--      the existing message trigger and backfilled from the newest message,
--      so the inbox can say who wrote last ("You: …").
--
--   3. Daily report: maintenance_open counted open + in progress, while the
--      Maintenance page's Open tab (where the dashboard tile links) and the
--      Today page count status 'open' only. It now counts 'open' only.
-- ═══════════════════════════════════════════════════════════════════════════


-- ── 1. Payment audit trigger ───────────────────────────────────────────────

create or replace function trg_audit_payment()
returns trigger language plpgsql security definer
set search_path = public
as $$
declare
  v_amount text := 'GHS ' || to_char(new.amount::numeric / 100, 'FM999999990.00');
begin
  if tg_op = 'INSERT' then
    if new.status = 'pending' then
      insert into audit_log (tenant_id, action, entity_type, entity_id, description, new_values)
      values (
        new.tenant_id,
        'payment.submitted',
        'booking_payment',
        new.id,
        case
          when new.method = 'bank_draft'
            then 'Bank transfer of ' || v_amount || ' submitted, waiting for approval'
          else 'Payment of ' || v_amount || ' started via ' || new.method || ', not yet confirmed'
        end,
        jsonb_build_object('amount', new.amount, 'method', new.method, 'status', new.status)
      );
    else
      insert into audit_log (tenant_id, action, entity_type, entity_id, description, new_values)
      values (
        new.tenant_id,
        'payment.recorded',
        'booking_payment',
        new.id,
        'Payment of ' || v_amount || ' recorded via ' || new.method,
        jsonb_build_object('amount', new.amount, 'method', new.method, 'status', new.status)
      );
    end if;
  elsif tg_op = 'UPDATE' and old.status <> new.status then
    insert into audit_log (tenant_id, action, entity_type, entity_id, description, old_values, new_values)
    values (
      new.tenant_id,
      'payment.status_changed',
      'booking_payment',
      new.id,
      'Payment status changed from ' || old.status || ' to ' || new.status,
      jsonb_build_object('status', old.status),
      jsonb_build_object('status', new.status)
    );
  end if;
  return coalesce(new, old);
end;
$$;


-- ── 2. Inbox: who sent the last message ────────────────────────────────────

alter table conversations
  add column if not exists last_message_sender_id uuid references auth.users(id) on delete set null;

create or replace function messaging_bump_last_message()
returns trigger language plpgsql security definer
set search_path = public
as $$
begin
  update conversations
     set last_message_at        = new.created_at,
         last_message_sender_id = new.sender_id,
         last_message_preview   = case
           when new.kind = 'text' and new.body is not null
             then substr(new.body, 1, 120)
           when new.kind = 'image' then '📷 Photo'
           when new.kind = 'file'  then '📎 File'
           when new.kind = 'audio' then '🎤 Voice note'
           when new.kind = 'system' then '·'
           else ''
         end
   where id = new.conversation_id;
  return new;
end;
$$;

update conversations c
   set last_message_sender_id = m.sender_id
  from (
    select distinct on (conversation_id) conversation_id, sender_id
      from messages
     order by conversation_id, created_at desc
  ) m
 where m.conversation_id = c.id
   and c.last_message_sender_id is distinct from m.sender_id;


-- ── 3. Daily report: maintenance open = status 'open' ──────────────────────
-- Same function as migration 163, plus the maintenance_open override.

create or replace function compute_daily_report(
  p_tenant_id uuid,
  p_date      date default current_date
)
returns tenant_daily_reports
language plpgsql
security definer
set search_path = public
as $$
declare
  v_result            tenant_daily_reports;
  v_tz                text;
  v_day_start         timestamptz;
  v_day_end           timestamptz;
  v_booking_receipts  bigint := 0;
  v_charge_cash       bigint := 0;
  v_charge_momo       bigint := 0;
  v_charge_card       bigint := 0;
  v_charge_bank       bigint := 0;
  v_charge_other      bigint := 0;
  v_outstanding       bigint := 0;
  v_arrivals          int := 0;
  v_noshows           int := 0;
  v_maint_open        int;
begin
  select coalesce(timezone, 'Africa/Accra')
    into v_tz
    from tenants
   where id = p_tenant_id;

  if v_tz is null then
    raise exception 'Tenant % not found', p_tenant_id;
  end if;

  v_day_start := p_date::timestamp at time zone v_tz;
  v_day_end   := (p_date + 1)::timestamp at time zone v_tz;

  v_result := compute_daily_report_before_financial_reconciliation(p_tenant_id, p_date);
  v_maint_open := v_result.maintenance_open;

  -- Arrivals and no-shows by the rule in daily_movement_counts (migration 163).
  select arrivals, noshows
    into v_arrivals, v_noshows
    from daily_movement_counts(p_tenant_id, p_date, (now() at time zone v_tz)::date);

  -- Maintenance open: status 'open' only, the Maintenance page's Open tab.
  if to_regclass('public.maintenance_requests') is not null then
    execute $q$
      select count(*) from public.maintenance_requests
       where tenant_id = $1 and status = 'open'
    $q$ into v_maint_open using p_tenant_id;
  end if;

  select
    coalesce(sum(total_amount), 0),
    coalesce(sum(total_amount) filter (
      where source = 'booking_charge' and method = 'cash'
    ), 0),
    coalesce(sum(total_amount) filter (
      where source = 'booking_charge'
        and method in ('momo_mtn', 'momo_vodafone', 'momo_airteltigo')
    ), 0),
    coalesce(sum(total_amount) filter (
      where source = 'booking_charge' and method = 'card'
    ), 0),
    coalesce(sum(total_amount) filter (
      where source = 'booking_charge' and method in ('bank_transfer', 'bank_draft')
    ), 0),
    coalesce(sum(total_amount) filter (
      where source = 'booking_charge'
        and method not in (
          'cash', 'momo_mtn', 'momo_vodafone', 'momo_airteltigo',
          'card', 'bank_transfer', 'bank_draft'
        )
    ), 0)
  into
    v_booking_receipts,
    v_charge_cash,
    v_charge_momo,
    v_charge_card,
    v_charge_bank,
    v_charge_other
  from get_booking_revenue_breakdown(p_tenant_id, v_day_start, v_day_end);

  select coalesce(sum(bf.outstanding), 0)
    into v_outstanding
    from booking_financials bf
   where bf.tenant_id = p_tenant_id
     and bf.booking_status in ('pending_confirmation', 'pending_payment', 'confirmed', 'checked_in');

  update tenant_daily_reports
     set revenue_rooms      = v_booking_receipts,
         revenue_total      = v_booking_receipts
                              + v_result.revenue_food
                              + v_result.revenue_pos
                              + v_result.revenue_walkin,
         rev_cash           = v_result.rev_cash + v_charge_cash,
         rev_momo           = v_result.rev_momo + v_charge_momo,
         rev_card           = v_result.rev_card + v_charge_card,
         rev_bank           = v_result.rev_bank + v_charge_bank,
         rev_online_other   = v_result.rev_online_other + v_charge_other,
         outstanding_balance = v_outstanding,
         arrivals_today      = v_arrivals,
         no_shows_today      = v_noshows,
         maintenance_open    = v_maint_open
   where tenant_id = p_tenant_id
     and report_date = p_date
  returning * into v_result;

  return v_result;
end;
$$;

revoke all on function compute_daily_report(uuid, date)
  from public, anon, authenticated;
grant execute on function compute_daily_report(uuid, date)
  to service_role;
