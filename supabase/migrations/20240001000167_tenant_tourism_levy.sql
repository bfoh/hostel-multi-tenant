-- Tax settings for invoices (lib/tax/ghana.ts → inclusiveTaxBreakdown).
-- tin, vat_reg_number and is_vat_registered already exist (migration 008).
-- A property registered with the Ghana Tourism Authority collects the 1%
-- Tourism Levy (Tourism Act 2011, Act 817) and shows it on its invoices.
-- Off by default: nothing changes until the owner turns it on.

alter table tenants
  add column if not exists charges_tourism_levy boolean not null default false,
  add column if not exists gta_license_number   text;

comment on column tenants.charges_tourism_levy is
  'Registered with the Ghana Tourism Authority: invoices show the 1% Tourism Levy inside the price.';
comment on column tenants.gta_license_number is
  'Ghana Tourism Authority licence or registration number, printed on invoices.';
