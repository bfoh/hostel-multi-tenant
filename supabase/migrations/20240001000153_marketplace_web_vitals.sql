-- Real-user page speed and the redesign's targets, on the same anonymous
-- marketplace_events table (migration 152).
--
-- 1. A 'web_vital' event: one Core Web Vital (LCP, INP or CLS) from one real
--    page load, with its value, Google's rating, the page type it was
--    measured on (home, browse, listing, book — never a URL), how the page
--    was reached and the release. Same rules as every other event: no
--    cookie, no storage, no IP, no id; the API route checks each field
--    against a fixed list (lib/analytics/marketplace-events.ts).
-- 2. marketplace_funnel() also returns 'results_search': result pages that
--    came from a search (a typed place or name, or a chosen town), first
--    page only, for the "visitors who search" target.
-- 3. marketplace_web_vitals(): p75 and good / needs-improvement / poor
--    counts per page type, metric and device class. Google judges each
--    vital at the 75th percentile, and phones and computers separately.

alter table public.marketplace_events drop constraint if exists marketplace_events_event_check;
alter table public.marketplace_events add constraint marketplace_events_event_check
  check (event in ('home_view', 'results_view', 'listing_view', 'book_view', 'booking_submitted', 'web_vital'));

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
     and e.event <> 'web_vital'
   group by e.event
  union all
  select 'results_search', count(*)::bigint
    from public.marketplace_events e
   where e.event = 'results_view'
     and e.occurred_at >= p_from and e.occurred_at < p_to
     and coalesce((e.props->>'page')::int, 1) = 1
     and ((e.props->>'has_query')::boolean or coalesce(e.props->>'town', '') <> '')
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

create or replace function public.marketplace_web_vitals(p_from timestamptz, p_to timestamptz)
returns table (
  route             text,
  metric            text,
  device            text,
  samples           bigint,
  p75               double precision,
  good              bigint,
  needs_improvement bigint,
  poor              bigint
)
language sql
stable
security invoker
set search_path = public
as $$
  select e.props->>'route',
         e.props->>'metric',
         e.device,
         count(*)::bigint,
         percentile_cont(0.75) within group (order by (e.props->>'value')::double precision),
         count(*) filter (where e.props->>'rating' = 'good')::bigint,
         count(*) filter (where e.props->>'rating' = 'needs-improvement')::bigint,
         count(*) filter (where e.props->>'rating' = 'poor')::bigint
    from public.marketplace_events e
   where e.event = 'web_vital'
     and e.occurred_at >= p_from and e.occurred_at < p_to
   group by 1, 2, 3;
$$;

revoke all on function public.marketplace_web_vitals(timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.marketplace_web_vitals(timestamptz, timestamptz) to service_role;
