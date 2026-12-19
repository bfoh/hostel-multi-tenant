-- ═══════════════════════════════════════════════════════════════════════════
-- 165: a map pin for each property.
--
-- Owners set it in Settings → Profile (a Google Maps link, or coordinates).
-- The public listing page uses it for "Get directions" and gives it to
-- search engines as the property's GeoCoordinates. Both columns or neither.
-- Writes go through the settings API (service role); migration 160 already
-- keeps anon and authenticated from writing to tenants.
-- ═══════════════════════════════════════════════════════════════════════════

alter table public.tenants
  add column if not exists latitude  double precision,
  add column if not exists longitude double precision;

alter table public.tenants
  drop constraint if exists tenants_map_pin_check;

alter table public.tenants
  add constraint tenants_map_pin_check check (
    (latitude is null and longitude is null)
    or (latitude between -90 and 90 and longitude between -180 and 180)
  );

comment on column public.tenants.latitude  is 'Map pin latitude (WGS84), set by the owner in Settings → Profile. Null with longitude.';
comment on column public.tenants.longitude is 'Map pin longitude (WGS84), set by the owner in Settings → Profile. Null with latitude.';
