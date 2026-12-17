-- Scheduled reports and the unusual-activity check never ran: nothing
-- called them. The every-minute job (migration 148) now calls the app when
-- a report is due, and every 15 minutes when any property has an
-- unusual-activity rule on. /api/cron/webhook-deliveries does the work.
--
-- Also: any staff member could create or change a report schedule, and so
-- have guest lists emailed to any address. Only owners and managers can
-- now, as in the app.

create or replace function private.invoke_webhook_deliveries()
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url        text;
  v_secret     text;
  v_request_id bigint;
begin
  -- Skip the HTTP call entirely when nothing is due.
  if not (
       -- Webhooks waiting to be sent (or retried).
       exists (select 1 from public.webhook_events where status = 'pending')
       -- Another site's calendar due a sync (same test as ical_claim_due_feeds).
    or exists (select 1 from public.room_calendar_feeds where next_sync_at <= now())
       -- A payout account change whose 72 hours are over, or due a retry.
    or exists (
         select 1 from public.payout_account_changes
          where status in ('pending', 'applying')
            and next_attempt_at <= now()
       )
       -- A Connect booking not yet acknowledged and not yet alerted, past the
       -- two-minute floor in alertUnacknowledgedBookings(); the route applies
       -- each property's own timeout.
    or exists (
         select 1 from public.bookings
          where connect_status = 'pending'
            and connect_alerted_at is null
            and status::text in ('pending_confirmation', 'confirmed')
            and created_at < now() - interval '2 minutes'
       )
       -- The hourly Connect request-log trim (the route checks the same minute).
    or extract(minute from (now() at time zone 'utc')) = 7
       -- A scheduled report past its send time (runDueReportSchedules()).
    or exists (
         select 1 from public.report_schedules
          where is_active
            and next_run_at <= now()
       )
       -- The unusual-activity check, every 15 minutes, only when some
       -- property has a rule switched on (the route checks the same minutes).
    or (
         extract(minute from (now() at time zone 'utc'))::int % 15 = 3
         and exists (select 1 from public.anomaly_rules where is_enabled)
       )
  ) then
    return null;
  end if;

  select decrypted_secret
    into v_url
    from vault.decrypted_secrets
   where name = 'webhook_deliveries_url';

  select decrypted_secret
    into v_secret
    from vault.decrypted_secrets
   where name = 'webhook_deliveries_secret';

  if nullif(btrim(v_url), '') is null then
    raise exception 'Vault secret webhook_deliveries_url is not configured';
  end if;

  if nullif(btrim(v_secret), '') is null then
    raise exception 'Vault secret webhook_deliveries_secret is not configured';
  end if;

  select net.http_post(
    url                  := v_url,
    headers              := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_secret
    ),
    body                 := jsonb_build_object(
      'scheduler', 'supabase_cron',
      'requested_at', now()
    ),
    timeout_milliseconds := 60000
  )
  into v_request_id;

  return v_request_id;
end;
$$;

revoke all on function private.invoke_webhook_deliveries()
  from public, anon, authenticated;

-- ── Report schedules: owners and managers only ───────────────────────────
drop policy if exists "tenant members can manage report schedules" on public.report_schedules;

create policy "owners and managers manage report schedules"
  on public.report_schedules for all
  using (
    tenant_id = public.tenant_id()
    and public.tenant_role() in ('owner', 'manager', 'admin')
  )
  with check (
    tenant_id = public.tenant_id()
    and public.tenant_role() in ('owner', 'manager', 'admin')
  );
