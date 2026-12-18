-- ═══════════════════════════════════════════════════════════════════════════
-- Paying turns a lapsed trial back on.
--
-- activate_tenant_on_subscription (migration 049) promotes a property to
-- 'active' when its subscription becomes active, but only from 'trial' or
-- 'suspended'. 'trial_expired' was added later (migration 118) and never
-- added here, so a property whose trial lapsed stayed 'trial_expired' after
-- paying: still on the minimal dashboard, with its money taken.
--
-- Same function, with 'trial_expired' added and search_path pinned. Triggers
-- don't need EXECUTE, so it is revoked from everyone else.
-- ═══════════════════════════════════════════════════════════════════════════

create or replace function public.activate_tenant_on_subscription()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'active' and (old.status is distinct from 'active') then
    update tenants
    set    status = 'active',
           plan   = new.plan_name::subscription_plan
    where  id = new.tenant_id
      and  status in ('trial', 'trial_expired', 'suspended');
  end if;
  return new;
end;
$$;

revoke all on function public.activate_tenant_on_subscription() from public, anon, authenticated;
