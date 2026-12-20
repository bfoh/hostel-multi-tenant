-- Hotels and apartments (business_type = 'hotel') start with VAT/NHIL/GETFund
-- and the 1% Tourism Levy switched on for their invoices. Hostels stay off.
-- Owners can still change either in Settings > Tax and invoices.

create or replace function tenants_hotel_tax_defaults()
returns trigger
language plpgsql
as $$
begin
  if new.business_type = 'hotel'
     and (tg_op = 'INSERT' or old.business_type is distinct from 'hotel') then
    new.is_vat_registered    := true;
    new.charges_tourism_levy := true;
  end if;
  return new;
end;
$$;

drop trigger if exists tenants_hotel_tax_defaults on tenants;
create trigger tenants_hotel_tax_defaults
  before insert or update of business_type on tenants
  for each row execute function tenants_hotel_tax_defaults();

-- Existing hotels and apartments.
update tenants
set is_vat_registered = true,
    charges_tourism_levy = true
where business_type = 'hotel';
