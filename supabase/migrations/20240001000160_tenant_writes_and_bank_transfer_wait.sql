-- ═══════════════════════════════════════════════════════════════════════════
-- Migration 160 — Close direct writes to tenants; bank-transfer details wait
--
-- 1. "owners_can_update_own_tenant" let an owner's browser session write any
--    column of its own tenants row straight through the API: plan, status and
--    trial dates included. The app only ever writes tenants with the service
--    role (checked across apps/web), so the permission is removed rather
--    than narrowed. Reading is unchanged.
--
-- 2. The bank details shown to guests who pay by bank transfer changed at
--    once. They now wait 72 hours like the payout account (migration 159),
--    in the same table: kind says which, details holds the fields only
--    bank transfers have.
-- ═══════════════════════════════════════════════════════════════════════════

drop policy if exists "owners_can_update_own_tenant" on public.tenants;
revoke insert, update, delete, truncate on public.tenants from anon, authenticated;

alter table public.payout_account_changes
  add column kind text not null default 'payout'
    check (kind in ('payout', 'bank_transfer')),
  -- Bank transfers only: bank_branch, bank_swift_code, bank_instructions,
  -- and enable (switch deposits on when this is applied).
  add column details jsonb not null default '{}'::jsonb,
  alter column bank_code drop not null,
  add constraint payout_change_has_bank_code check (kind <> 'payout' or bank_code is not null);

comment on table public.payout_account_changes is
  'Requested changes to where a property''s guest payments go: its payout account, or its bank-transfer details. Each waits 72 hours and can be cancelled by the owner. Service role only.';

-- One open change per property and kind.
drop index public.payout_account_changes_one_open;
create unique index payout_account_changes_one_open
  on public.payout_account_changes (tenant_id, kind)
  where status in ('pending', 'applying');
