-- Daily report: arrivals and no-shows that match the bookings page.
--
-- Before: arrivals_today counted only bookings already checked in today, so
-- the report said 3 while Bookings said 4 arriving. no_shows_today counted
-- every unpaid booking due today, so a guest arriving this afternoon was a
-- "no-show" at 9 a.m.
--
-- Now:
--   arrivals = bookings due in on the day that are expected or arrived
--              (held, confirmed, checked in, or already checked out);
--   no-shows = bookings marked no_show for the day, plus, once the day is
--              over, bookings due that day that never checked in.
-- The rest of compute_daily_report is unchanged from migration 145.

create or replace function public.daily_movement_counts(
  p_tenant_id uuid,
  p_date      date,
  p_today     date
)
returns table (arrivals int, noshows int)
language sql
stable
security definer
set search_path = public
as $$
  select
    count(*) filter (
      where status in ('pending_payment', 'pending_confirmation', 'confirmed', 'checked_in', 'checked_out')
    )::int,
    count(*) filter (
      where status = 'no_show'
         or (p_date < p_today and status in ('pending_payment', 'pending_confirmation', 'confirmed'))
    )::int
  from bookings
  where tenant_id = p_tenant_id
    and check_in_date = p_date;
$$;

revoke all on function public.daily_movement_counts(uuid, date, date)
  from public, anon, authenticated;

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

  -- Arrivals and no-shows by the rule in daily_movement_counts (migration 163).
  select arrivals, noshows
    into v_arrivals, v_noshows
    from daily_movement_counts(p_tenant_id, p_date, (now() at time zone v_tz)::date);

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
         no_shows_today      = v_noshows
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
