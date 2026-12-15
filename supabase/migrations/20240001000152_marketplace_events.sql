-- Anonymous marketplace funnel counts.
--
-- The marketplace (homepage → results → property page → booking form) had no
-- measurement at all, so there was no baseline to judge a redesign against.
-- The privacy policy promises no analytics cookies, so this records counts
-- only: no cookie, no browser storage, no IP address, no user or session id.
-- Each row is one view of one marketplace screen; rows are never joined to a
-- person. Bookings and payments are not duplicated here: marketplace_funnel()
-- reads them from bookings (source = 'website', the public /book form).
--
-- Writes come only from POST /api/public/events through the service role.
-- anon and authenticated get nothing, so the public anon key can neither read
-- nor forge events directly.

create table if not exists public.marketplace_events (
  id            bigint generated always as identity primary key,
  occurred_at   timestamptz not null default now(),
  event         text not null
                check (event in ('home_view', 'results_view', 'listing_view', 'book_view', 'booking_submitted')),
  vertical      text check (vertical in ('hostel', 'hotel', 'apartment')),
  tenant_id     uuid references public.tenants(id) on delete set null,
  device        text not null default 'unknown'
                check (device in ('mobile', 'tablet', 'desktop', 'unknown')),
  referrer_host text check (char_length(referrer_host) <= 255),
  props         jsonb not null default '{}'::jsonb
                check (jsonb_typeof(props) = 'object' and pg_column_size(props) <= 2048)
);

create index if not exists marketplace_events_occurred_at_idx
  on public.marketplace_events (occurred_at desc);
create index if not exists marketplace_events_event_occurred_at_idx
  on public.marketplace_events (event, occurred_at desc);

alter table public.marketplace_events enable row level security;

-- Supabase's default privileges grant every role everything on a new table;
-- events are only ever added, so even the service role cannot rewrite them.
revoke all on public.marketplace_events from public, anon, authenticated, service_role;
grant select, insert on public.marketplace_events to service_role;

-- Funnel totals for a period: each tracked screen, plus bookings made through
-- the public booking form and how many of those have money against them.
create or replace function public.marketplace_funnel(p_from timestamptz, p_to timestamptz)
returns table (step text, total bigint)
language sql
stable
security invoker
set search_path = public
as $$
  select e.event, count(*)::bigint
    from public.marketplace_events e
   where e.occurred_at >= p_from and e.occurred_at < p_to
   group by e.event
  union all
  select 'booking_created', count(*)::bigint
    from public.bookings b
   where b.source = 'website' and b.created_at >= p_from and b.created_at < p_to
  union all
  select 'booking_paid', count(*)::bigint
    from public.bookings b
   where b.source = 'website' and b.created_at >= p_from and b.created_at < p_to
     and b.payment_status in ('partial', 'paid');
$$;

revoke all on function public.marketplace_funnel(timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.marketplace_funnel(timestamptz, timestamptz) to service_role;
