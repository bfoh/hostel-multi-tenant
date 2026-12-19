-- ═══════════════════════════════════════════════════════════════════════════
-- 166: the founding owner offer (launch campaign, approved 2026-12-19).
--
-- The first 25 properties created from now on get:
--   - a 90-day free trial instead of 30 days;
--   - their plan price held for 12 months after the trial ends
--     (price_locked_until; honoured when prices change);
--   - free setup (a service, nothing to store).
--
-- Decided here, in the trigger that already sets trial_ends_at, so the 26th
-- signup can't get a seat however many owners sign up at once (an advisory
-- lock serialises the count). Only new properties (INSERT) qualify; a
-- property put back on trial later keeps the normal 30 days.
-- ═══════════════════════════════════════════════════════════════════════════

alter table public.tenants
  add column if not exists founding_owner_at  timestamptz,
  add column if not exists price_locked_until timestamptz;

comment on column public.tenants.founding_owner_at  is 'When this property claimed a founding owner seat (90-day trial, price lock). Null if not a founding owner.';
comment on column public.tenants.price_locked_until is 'Founding owner price lock: the plan price at signup is held until this time.';

create index if not exists tenants_founding_owner_idx on public.tenants (founding_owner_at) where founding_owner_at is not null;

-- Seats offered, and how many are left. One place to change the number.
create or replace function public.founding_seats_total()
returns integer language sql immutable as $$ select 25 $$;

create or replace function public.founding_seats_left()
returns integer language sql stable security definer
set search_path = public
as $$
  select greatest(0, public.founding_seats_total() - count(*)::integer)
  from public.tenants
  where founding_owner_at is not null
$$;

revoke all on function public.founding_seats_left() from public, anon, authenticated;
grant execute on function public.founding_seats_left() to service_role;

-- security definer: whoever creates the property, the seat check can run.
create or replace function public.set_trial_ends_at()
returns trigger language plpgsql security definer
set search_path = public
as $$
begin
  if new.status = 'trial' and new.trial_ends_at is null then
    if tg_op = 'INSERT' and new.founding_owner_at is null then
      -- One signup at a time past this point, so the count stays true.
      perform pg_advisory_xact_lock(hashtext('beddilo.founding_owner_seats'));
      if public.founding_seats_left() > 0 then
        new.founding_owner_at  := now();
        new.trial_ends_at      := now() + interval '90 days';
        new.price_locked_until := now() + interval '90 days' + interval '12 months';
        return new;
      end if;
    end if;
    new.trial_ends_at := now() + interval '30 days';
  end if;
  return new;
end;
$$;
