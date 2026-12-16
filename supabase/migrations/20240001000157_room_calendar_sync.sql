-- ═══════════════════════════════════════════════════════════════════════════
-- Migration 157 — Calendar sync (iCal) with Airbnb, Booking.com and others
--
-- For a property that lists its rooms on other sites without a management
-- system (Beddilo Connect, migration 156, is for those with one):
--
--   room_calendar_feeds  the other site's iCal link for a room, fetched by
--                        the app every 15 minutes (lib/ical/sync.ts)
--   room_blocks          the dates each link says are taken, replaced in
--                        full on every successful fetch
--   room_ical_exports    a secret per-room link to Beddilo's own bookings,
--                        for the other site to import
--
-- room_free_for_dates() picks rooms for a stay by date (the same rule as
-- enforce_room_capacity(), migration 130), leaving out rooms blocked by an
-- imported calendar. An online booking (website, widget, assistant) can't
-- take a blocked room: the insert trigger below refuses it, so a booking
-- made elsewhere a moment ago can't be sold again here. Staff can still
-- book a blocked room: they may be entering that very guest.
--
-- All three tables are service-only: the dashboard reaches them through
-- the app's tenant-scoped server client.
-- ═══════════════════════════════════════════════════════════════════════════

create table if not exists room_calendar_feeds (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null references tenants(id) on delete cascade,
  room_id         uuid not null references rooms(id) on delete cascade,
  name            text not null check (char_length(name) between 1 and 60),
  url             text not null check (url ~ '^https://' and char_length(url) <= 2000),
  created_by      uuid references auth.users(id) on delete set null,
  created_at      timestamptz not null default now(),
  last_synced_at  timestamptz,
  last_status     text check (last_status in ('ok', 'error')),
  last_error      text,
  event_count     integer not null default 0,
  failures        integer not null default 0,
  next_sync_at    timestamptz not null default now(),
  unique (room_id, url)
);

create index if not exists room_calendar_feeds_due_idx on room_calendar_feeds (next_sync_at);
create index if not exists room_calendar_feeds_tenant_idx on room_calendar_feeds (tenant_id);

create table if not exists room_blocks (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references tenants(id) on delete cascade,
  room_id     uuid not null references rooms(id) on delete cascade,
  feed_id     uuid not null references room_calendar_feeds(id) on delete cascade,
  starts_on   date not null,
  ends_on     date not null,                       -- exclusive, like check_out_date
  uid         text not null,
  summary     text,
  created_at  timestamptz not null default now(),
  check (ends_on > starts_on)
);

create index if not exists room_blocks_room_dates_idx on room_blocks (room_id, starts_on, ends_on);
create index if not exists room_blocks_feed_idx on room_blocks (feed_id);
create index if not exists room_blocks_tenant_idx on room_blocks (tenant_id, starts_on);

create table if not exists room_ical_exports (
  room_id     uuid primary key references rooms(id) on delete cascade,
  tenant_id   uuid not null references tenants(id) on delete cascade,
  token       text not null unique check (char_length(token) >= 32),
  created_at  timestamptz not null default now()
);

alter table room_calendar_feeds enable row level security;
alter table room_blocks         enable row level security;
alter table room_ical_exports   enable row level security;
revoke all on room_calendar_feeds, room_blocks, room_ical_exports from public, anon, authenticated;

-- ── Picking a room for a stay ───────────────────────────────────────────────
-- Rooms of a room type with space for [p_in, p_out), fullest first. A room
-- counts every booking overlapping those dates that isn't cancelled, a
-- no-show or checked out, against its capacity (1 for hotels), exactly as
-- enforce_room_capacity() does, so a room picked here won't then be refused.
-- Rooms on hold (maintenance, blocked) or with a calendar block on any of
-- the nights are left out.

create or replace function room_free_for_dates(
  p_tenant_id   uuid,
  p_category_id uuid,
  p_in          date,
  p_out         date
)
returns table (room_id uuid, free_beds integer)
language sql
stable
security definer
set search_path = public
as $$
  with span as (
    select daterange(p_in, greatest(p_out, p_in + 1), '[)') as stay
  ),
  cap as (
    select case when t.business_type = 'hotel' then 1 else c.capacity end as capacity
      from room_categories c
      join tenants t on t.id = c.tenant_id
     where c.id = p_category_id and c.tenant_id = p_tenant_id
  )
  select r.id,
         (cap.capacity - (
           select count(*)::int from bookings b, span
            where b.room_id = r.id
              and b.status not in ('cancelled', 'no_show', 'checked_out')
              and daterange(b.check_in_date, b.check_out_date, '[)') && span.stay
         ))::int as free_beds
    from rooms r, cap, span
   where r.tenant_id = p_tenant_id
     and r.category_id = p_category_id
     and r.status not in ('maintenance', 'blocked')
     and not exists (
       select 1 from room_blocks rb
        where rb.room_id = r.id
          and daterange(rb.starts_on, rb.ends_on, '[)') && span.stay
     )
     and cap.capacity - (
           select count(*)::int from bookings b
            where b.room_id = r.id
              and b.status not in ('cancelled', 'no_show', 'checked_out')
              and daterange(b.check_in_date, b.check_out_date, '[)') && span.stay
         ) > 0
   order by 2, r.room_number;
$$;

revoke all on function room_free_for_dates(uuid, uuid, date, date) from public, anon, authenticated;
grant execute on function room_free_for_dates(uuid, uuid, date, date) to service_role;

-- ── Online bookings can't take a blocked room ───────────────────────────────

create or replace function enforce_room_blocks()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.room_id is null
     or new.source::text not in ('website', 'widget', 'voice_ai')
     or new.status::text in ('cancelled', 'no_show', 'checked_out') then
    return new;
  end if;

  if exists (
    select 1 from room_blocks rb
     where rb.room_id = new.room_id
       and daterange(rb.starts_on, rb.ends_on, '[)')
        && daterange(new.check_in_date, greatest(new.check_out_date, new.check_in_date + 1), '[)')
  ) then
    raise exception 'room_blocked: room % is booked elsewhere for those dates', new.room_id
      using errcode = '23P01';
  end if;
  return new;
end;
$$;

drop trigger if exists bookings_enforce_room_blocks on bookings;
create trigger bookings_enforce_room_blocks
  before insert on bookings
  for each row execute function enforce_room_blocks();

-- ── Recording a successful fetch ────────────────────────────────────────────
-- p_events = [{ uid, starts_on, ends_on, summary }], already parsed, limited
-- and validated by the app. Replaces the feed's blocks in one transaction
-- and returns online bookings that a NEW block overlaps (a likely double
-- booking for the owner to check). A block with exactly a booking's dates
-- is left out: that is usually the other site showing Beddilo's own
-- booking back after importing Beddilo's link.

create or replace function ical_record_sync(p_feed_id uuid, p_events jsonb)
returns table (booking_id uuid, booking_ref text, check_in_date date, check_out_date date, block_starts date, block_ends date)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_feed room_calendar_feeds%rowtype;
  v_old  text[];
begin
  select * into v_feed from room_calendar_feeds where id = p_feed_id for update;
  if not found then
    raise exception 'feed % not found', p_feed_id using errcode = '22023';
  end if;

  select coalesce(array_agg(uid), '{}') into v_old from room_blocks where feed_id = p_feed_id;
  delete from room_blocks where feed_id = p_feed_id;

  insert into room_blocks (tenant_id, room_id, feed_id, starts_on, ends_on, uid, summary)
  select v_feed.tenant_id, v_feed.room_id, p_feed_id,
         (e->>'starts_on')::date, (e->>'ends_on')::date,
         left(e->>'uid', 500), left(e->>'summary', 120)
    from jsonb_array_elements(coalesce(p_events, '[]'::jsonb)) e
   where (e->>'ends_on')::date > (e->>'starts_on')::date;

  update room_calendar_feeds
     set last_synced_at = now(),
         last_status    = 'ok',
         last_error     = null,
         failures       = 0,
         event_count    = (select count(*) from room_blocks where feed_id = p_feed_id),
         next_sync_at   = now() + interval '15 minutes'
   where id = p_feed_id;

  return query
    select b.id, b.booking_ref, b.check_in_date, b.check_out_date, rb.starts_on, rb.ends_on
      from room_blocks rb
      join bookings b on b.room_id = rb.room_id
     where rb.feed_id = p_feed_id
       and not (rb.uid = any (v_old))
       and b.source::text in ('website', 'widget', 'voice_ai')
       and b.status::text not in ('cancelled', 'no_show', 'checked_out')
       and daterange(b.check_in_date, b.check_out_date, '[)') && daterange(rb.starts_on, rb.ends_on, '[)')
       and not (b.check_in_date = rb.starts_on and b.check_out_date = rb.ends_on);
end;
$$;

revoke all on function ical_record_sync(uuid, jsonb) from public, anon, authenticated;
grant execute on function ical_record_sync(uuid, jsonb) to service_role;

-- A failed fetch keeps the last good blocks and backs off: 15 min, 30, 60 …
-- up to 6 hours.
create or replace function ical_record_failure(p_feed_id uuid, p_error text)
returns void
language sql
security definer
set search_path = public
as $$
  update room_calendar_feeds
     set last_synced_at = now(),
         last_status    = 'error',
         last_error     = left(p_error, 300),
         failures       = failures + 1,
         next_sync_at   = now() + least(interval '6 hours', interval '15 minutes' * power(2, least(failures, 5)))
   where id = p_feed_id;
$$;

revoke all on function ical_record_failure(uuid, text) from public, anon, authenticated;
grant execute on function ical_record_failure(uuid, text) to service_role;

-- Claims due feeds for one sync run so overlapping cron runs don't fetch
-- the same link twice.
create or replace function ical_claim_due_feeds(p_limit integer default 5)
returns setof room_calendar_feeds
language sql
security definer
set search_path = public
as $$
  update room_calendar_feeds f
     set next_sync_at = now() + interval '5 minutes'
   where f.id in (
     select id from room_calendar_feeds
      where next_sync_at <= now()
      order by next_sync_at
      limit greatest(1, least(p_limit, 20))
      for update skip locked
   )
  returning f.*;
$$;

revoke all on function ical_claim_due_feeds(integer) from public, anon, authenticated;
grant execute on function ical_claim_due_feeds(integer) to service_role;
