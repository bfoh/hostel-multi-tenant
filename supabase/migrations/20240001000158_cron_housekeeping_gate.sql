-- ═══════════════════════════════════════════════════════════════════════════
-- Migration 158 — Run the every-minute job when housekeeping is due, too
--
-- /api/cron/webhook-deliveries does more than send webhooks: it also syncs
-- other sites' calendars (migration 157), alerts owners about Beddilo Connect
-- bookings their own system hasn't acknowledged (migration 156) and, at
-- minute 7 of each hour, trims the Connect request log.
--
-- private.invoke_webhook_deliveries() (migration 148) skipped the call
-- whenever no webhook was pending, so those three ran only when a webhook
-- happened to be waiting: in practice almost never. It now calls the route
-- when any of the four is due, and still skips it when none is.
--
-- Unchanged: the Vault secrets, the request and the cron schedule.
-- ═══════════════════════════════════════════════════════════════════════════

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
