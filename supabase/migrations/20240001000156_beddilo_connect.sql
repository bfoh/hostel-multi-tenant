-- ═══════════════════════════════════════════════════════════════════════════
-- Migration 156 — Beddilo Connect
--
-- Lets a property that runs its own management system (PMS) sell on Beddilo
-- with that system in charge: it pushes availability, prices and offers to
-- the Connect API (/api/connect/v1) with an API key, and receives Beddilo's
-- bookings and enquiries through the existing webhooks (migration 147),
-- acknowledging each booking with its own reference.
--
--   connect_settings     per property: who manages rooms ('beddilo' or
--                        'external'), the system's name, how long a booking
--                        may wait for acknowledgement before the owner is told
--   connect_api_keys     hashed API keys (the key itself is shown once)
--   category_inventory   the property's calendar per room type and night:
--                        rooms free, price, closed, minimum stay
--   connect_requests     a log of API calls, for Settings → Integrations
--   room_categories.external_code   the PMS's own code for a room type
--   rate_overrides.external_id/source   offers pushed by the PMS
--   bookings.category_id/external_ref/connect_*   Beddilo bookings for an
--                        externally managed property: no Beddilo room (the
--                        PMS assigns it), so room_id becomes nullable; every
--                        capacity trigger (101, 130, 142) already returns
--                        early for a null room_id.
--
-- Inventory is taken in the database, in the same transaction as the
-- booking: a Connect booking (connect_status set, category_id set, no room)
-- takes one unit from every night of the stay (the check-in date only for
-- semester rooms) or fails with 'connect_unavailable', so two guests can't
-- buy the last room. Cancelling gives the units back for nights not yet
-- past. A night with no calendar row, closed, or with 0 units isn't sold; a
-- row with units_available null has no limit set and isn't counted down.
--
-- All new tables are service-only (RLS on, no policies): the app reads them
-- with the service client after its own role checks, and key hashes are
-- never readable from the browser.
-- ═══════════════════════════════════════════════════════════════════════════

-- ── Settings ─────────────────────────────────────────────────────────────────

create table if not exists connect_settings (
  tenant_id           uuid primary key references tenants(id) on delete cascade,
  inventory_source    text not null default 'beddilo'
                      check (inventory_source in ('beddilo', 'external')),
  system_name         text check (char_length(system_name) <= 80),
  ack_timeout_minutes smallint not null default 10
                      check (ack_timeout_minutes between 2 and 1440),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

drop trigger if exists connect_settings_updated_at on connect_settings;
create trigger connect_settings_updated_at
  before update on connect_settings
  for each row execute function set_updated_at();

-- ── API keys ─────────────────────────────────────────────────────────────────

create table if not exists connect_api_keys (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    uuid not null references tenants(id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 80),
  -- 'bdl_live_' plus the first characters of the secret, to tell keys apart.
  key_prefix   text not null,
  -- hex SHA-256 of the whole key; the key itself is never stored.
  key_hash     text not null unique,
  created_by   uuid references auth.users(id) on delete set null,
  created_at   timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at   timestamptz
);

create index if not exists connect_api_keys_tenant_idx on connect_api_keys (tenant_id);

-- ── Room type codes ──────────────────────────────────────────────────────────

alter table room_categories add column if not exists external_code text
  check (external_code is null or char_length(external_code) between 1 and 64);

create unique index if not exists room_categories_external_code_idx
  on room_categories (tenant_id, lower(external_code))
  where external_code is not null;

-- ── Calendar ─────────────────────────────────────────────────────────────────

create table if not exists category_inventory (
  tenant_id       uuid not null references tenants(id) on delete cascade,
  category_id     uuid not null references room_categories(id) on delete cascade,
  stay_date       date not null,
  -- Rooms (or beds) free that night; null = no limit given.
  units_available integer check (units_available >= 0),
  -- Price per rate unit in pesewas; null = the room type's base_rate.
  price           integer check (price >= 0),
  closed          boolean not null default false,
  min_stay        smallint check (min_stay between 1 and 365),
  updated_at      timestamptz not null default now(),
  primary key (category_id, stay_date)
);

create index if not exists category_inventory_tenant_date_idx
  on category_inventory (tenant_id, stay_date);

-- ── Offers pushed by the PMS ─────────────────────────────────────────────────

alter table rate_overrides add column if not exists external_id text
  check (external_id is null or char_length(external_id) between 1 and 64);
alter table rate_overrides add column if not exists source text not null default 'dashboard';
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'rate_overrides_source_check') then
    alter table rate_overrides add constraint rate_overrides_source_check
      check (source in ('dashboard', 'connect'));
  end if;
end $$;

create unique index if not exists rate_overrides_external_id_idx
  on rate_overrides (tenant_id, external_id)
  where external_id is not null;

-- ── Bookings ─────────────────────────────────────────────────────────────────

alter table bookings alter column room_id drop not null;

alter table bookings add column if not exists category_id uuid references room_categories(id) on delete set null;
alter table bookings add column if not exists external_ref text
  check (external_ref is null or char_length(external_ref) between 1 and 100);
alter table bookings add column if not exists connect_status text;
alter table bookings add column if not exists connect_acknowledged_at timestamptz;
alter table bookings add column if not exists connect_alerted_at timestamptz;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'bookings_connect_status_check') then
    alter table bookings add constraint bookings_connect_status_check
      check (connect_status in ('pending', 'acknowledged', 'rejected'));
  end if;
end $$;

create index if not exists bookings_connect_pending_idx
  on bookings (tenant_id, created_at)
  where connect_status = 'pending';

-- ── Request log ──────────────────────────────────────────────────────────────

create table if not exists connect_requests (
  id         bigint generated always as identity primary key,
  tenant_id  uuid not null references tenants(id) on delete cascade,
  key_id     uuid references connect_api_keys(id) on delete set null,
  method     text not null,
  path       text not null,
  status     smallint not null,
  summary    text,
  created_at timestamptz not null default now()
);

create index if not exists connect_requests_tenant_idx on connect_requests (tenant_id, created_at desc);

-- ── Service-only ─────────────────────────────────────────────────────────────

alter table connect_settings   enable row level security;
alter table connect_api_keys   enable row level security;
alter table category_inventory enable row level security;
alter table connect_requests   enable row level security;
revoke all on connect_settings, connect_api_keys, category_inventory, connect_requests
  from public, anon, authenticated;

-- ── Taking and giving back inventory ─────────────────────────────────────────

-- The nights a stay uses from the calendar: every night of [check-in,
-- check-out), or only the check-in date for semester rooms (a term is one
-- unit, and the PMS sells it from its start date).
create or replace function connect_stay_dates(p_rate_unit text, p_check_in date, p_check_out date)
returns setof date
language sql
immutable
as $$
  select p_check_in
   where p_rate_unit = 'semester' or p_check_out is null or p_check_out <= p_check_in
  union all
  select d::date
    from generate_series(p_check_in, p_check_out - 1, interval '1 day') d
   where not (p_rate_unit = 'semester' or p_check_out is null or p_check_out <= p_check_in)
$$;

create or replace function connect_take_inventory()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_needed integer;
  v_open   integer;
begin
  if new.connect_status is null or new.category_id is null or new.room_id is not null then
    return new;
  end if;
  if new.status::text not in ('pending_payment', 'pending_confirmation', 'confirmed') then
    return new;
  end if;

  -- Lock the stay's nights so two bookings can't both take the last unit.
  perform 1
     from category_inventory ci
    where ci.category_id = new.category_id
      and ci.stay_date in (select connect_stay_dates(new.rate_unit, new.check_in_date, new.check_out_date))
    order by ci.stay_date
      for update;

  select count(*) into v_needed
    from connect_stay_dates(new.rate_unit, new.check_in_date, new.check_out_date);

  select count(*) into v_open
    from category_inventory ci
   where ci.category_id = new.category_id
     and ci.stay_date in (select connect_stay_dates(new.rate_unit, new.check_in_date, new.check_out_date))
     and not ci.closed
     and (ci.units_available is null or ci.units_available > 0);

  if v_open < v_needed then
    raise exception 'connect_unavailable'
      using errcode = 'P0001',
            detail  = 'Not every night of the stay is open with a unit free.';
  end if;

  update category_inventory
     set units_available = units_available - 1,
         updated_at      = now()
   where category_id = new.category_id
     and stay_date in (select connect_stay_dates(new.rate_unit, new.check_in_date, new.check_out_date))
     and units_available is not null;

  return new;
end;
$$;

drop trigger if exists bookings_connect_take_inventory on bookings;
create trigger bookings_connect_take_inventory
  before insert on bookings
  for each row execute function connect_take_inventory();

create or replace function connect_return_inventory()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.connect_status is null or new.category_id is null or new.room_id is not null then
    return null;
  end if;
  if new.status::text = 'cancelled'
     and old.status::text in ('pending_payment', 'pending_confirmation', 'confirmed') then
    update category_inventory
       set units_available = units_available + 1,
           updated_at      = now()
     where category_id = new.category_id
       and stay_date in (select connect_stay_dates(new.rate_unit, new.check_in_date, new.check_out_date))
       and stay_date >= current_date
       and units_available is not null;
  end if;
  return null;
end;
$$;

drop trigger if exists bookings_connect_return_inventory on bookings;
create trigger bookings_connect_return_inventory
  after update of status on bookings
  for each row execute function connect_return_inventory();

revoke all on function connect_take_inventory(), connect_return_inventory() from public, anon, authenticated;

-- ── Applying calendar updates ───────────────────────────────────────────────
-- PUT /api/connect/v1/availability. Each update covers a room type and a
-- date range (both ends included) and changes only the fields it names:
-- p_updates = [{ category_id, from, to, units_available?, price?, closed?,
-- min_stay? }], already validated and scoped to the tenant by the app. A
-- night the property hasn't sent before starts with 0 units unless the
-- update gives a number (or null for no limit), so a price-only update
-- never opens rooms for sale by accident.

create or replace function connect_apply_calendar(p_tenant_id uuid, p_updates jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  u       jsonb;
  v_total integer := 0;
  v_rows  integer;
begin
  for u in select value from jsonb_array_elements(p_updates) loop
    if not exists (
      select 1 from room_categories rc
       where rc.id = (u->>'category_id')::uuid and rc.tenant_id = p_tenant_id
    ) then
      raise exception 'room type % is not this property''s', u->>'category_id' using errcode = '22023';
    end if;

    insert into category_inventory as ci
      (tenant_id, category_id, stay_date, units_available, price, closed, min_stay)
    select p_tenant_id,
           (u->>'category_id')::uuid,
           d::date,
           case when u ? 'units_available' then (u->>'units_available')::integer else 0 end,
           (u->>'price')::integer,
           coalesce((u->>'closed')::boolean, false),
           (u->>'min_stay')::smallint
      from generate_series((u->>'from')::date, (u->>'to')::date, interval '1 day') d
    on conflict (category_id, stay_date) do update set
      units_available = case when u ? 'units_available' then excluded.units_available else ci.units_available end,
      price           = case when u ? 'price'           then excluded.price           else ci.price end,
      closed          = case when u ? 'closed'          then excluded.closed          else ci.closed end,
      min_stay        = case when u ? 'min_stay'        then excluded.min_stay        else ci.min_stay end,
      updated_at      = now();

    get diagnostics v_rows = row_count;
    v_total := v_total + v_rows;
  end loop;
  return v_total;
end;
$$;

revoke all on function connect_apply_calendar(uuid, jsonb) from public, anon, authenticated;
grant execute on function connect_apply_calendar(uuid, jsonb) to service_role;

-- ── Webhook payload: room type and the PMS's reference ──────────────────────
-- Same as migration 147, plus category_id and external_ref, so a PMS knows
-- which room type was sold without a second call.

create or replace function webhook_booking_events()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_data jsonb;
begin
  v_data := jsonb_build_object(
    'booking_id',     new.id,
    'booking_ref',    new.booking_ref,
    'status',         new.status,
    'source',         new.source,
    'room_id',        new.room_id,
    'category_id',    new.category_id,
    'external_ref',   new.external_ref,
    'occupant_id',    new.occupant_id,
    'check_in_date',  new.check_in_date,
    'check_out_date', new.check_out_date,
    'rate_unit',      new.rate_unit,
    'total_amount',   new.total_amount,
    'final_amount',   new.final_amount,
    'paid_amount',    new.paid_amount,
    'payment_status', new.payment_status
  );

  if tg_op = 'INSERT' then
    perform enqueue_webhook_event(new.tenant_id, 'booking.created', v_data);
  end if;

  if new.status::text in ('confirmed', 'checked_in', 'checked_out')
     and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    perform enqueue_webhook_event(new.tenant_id, 'booking.' || new.status::text, v_data);
  end if;

  return null;
end;
$$;

-- ── Queueing webhooks from the app ───────────────────────────────────────────
-- enquiry.created is queued by the app (lib/enquiries/intake.ts) with the
-- service client. Migration 147 revoked the function from browser roles but
-- never granted it to service_role explicitly; make that certain.
grant execute on function enqueue_webhook_event(uuid, text, jsonb) to service_role;


-- ── Cancelling from the property's own system ───────────────────────────────
-- POST /api/connect/v1/bookings/{id}/cancel cancels through cancel_booking()
-- like every other path, with its own source 'connect'. The function below is
-- migration 140's, with 'connect' added to the accepted sources.

alter table bookings drop constraint if exists bookings_cancellation_source_check;
alter table bookings add constraint bookings_cancellation_source_check check (
  cancellation_source is null or cancellation_source in (
    'staff', 'bulk', 'group', 'payment_expired', 'self_checkin_expired',
    'self_checkin_rejected', 'ai_assistant', 'guest', 'legacy', 'connect'
  )
);

create or replace function cancel_booking(
  p_tenant_id      uuid,
  p_booking_id     uuid,
  p_reason         text,
  p_source         text,
  p_actor_id       uuid default null,
  p_expected_status text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_booking bookings%rowtype;
  v_previous_status text;
begin
  if nullif(btrim(p_reason), '') is null then
    raise exception 'A cancellation reason is required'
      using errcode = '22023';
  end if;

  if p_source not in (
    'staff', 'bulk', 'group', 'payment_expired', 'self_checkin_expired',
    'self_checkin_rejected', 'ai_assistant', 'guest', 'legacy', 'connect'
  ) then
    raise exception 'Invalid cancellation source: %', p_source
      using errcode = '22023';
  end if;

  select *
    into v_booking
    from bookings
   where id = p_booking_id
     and tenant_id = p_tenant_id
   for update;

  if not found then
    raise exception 'Booking not found'
      using errcode = 'P0002';
  end if;

  if v_booking.status = 'cancelled' then
    return jsonb_build_object(
      'changed', false,
      'id', v_booking.id,
      'previous_status', v_booking.status,
      'status', v_booking.status
    );
  end if;

  if v_booking.status not in ('enquiry', 'pending_confirmation', 'pending_payment', 'confirmed') then
    raise exception 'Booking cannot be cancelled from status %', v_booking.status
      using errcode = '23514';
  end if;

  if p_expected_status is not null
     and v_booking.status::text <> p_expected_status then
    raise exception 'Booking status changed from the expected value (% -> %)',
      p_expected_status, v_booking.status
      using errcode = '40001';
  end if;

  v_previous_status := v_booking.status::text;

  update bookings
     set status              = 'cancelled',
         cancelled_at        = now(),
         cancellation_reason = left(btrim(p_reason), 500),
         cancellation_source = p_source,
         cancelled_by        = p_actor_id,
         hold_expires_at     = null
   where id = v_booking.id
  returning * into v_booking;

  return jsonb_build_object(
    'changed', true,
    'id', v_booking.id,
    'booking_ref', v_booking.booking_ref,
    'previous_status', v_previous_status,
    'status', v_booking.status,
    'cancelled_at', v_booking.cancelled_at,
    'cancellation_reason', v_booking.cancellation_reason,
    'cancellation_source', v_booking.cancellation_source
  );
end;
$$;

revoke all on function cancel_booking(uuid, uuid, text, text, uuid, text)
  from public, anon, authenticated;
grant execute on function cancel_booking(uuid, uuid, text, text, uuid, text)
  to service_role;
