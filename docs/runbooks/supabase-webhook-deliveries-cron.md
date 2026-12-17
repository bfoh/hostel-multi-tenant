# Supabase Webhook-Delivery Cron

Tenant webhooks are queued by database triggers (migration 147) and sent by
`/api/cron/webhook-deliveries`, which Supabase Cron calls every minute
(migration 148). `booking.cancelled` is still sent immediately by the
cancellation service and does not depend on this job.

The same route also syncs other sites' calendars (migration 157), alerts
owners about Beddilo Connect bookings their own system hasn't acknowledged
(migration 156) and trims the Connect request log at minute 7 of each hour.
The job calls the route only when one of these, or a webhook, is due
(migration 158); otherwise it skips the request.

## 1. Reuse the scheduler secret

The route checks the same `CRON_SECRET` as the booking-hold sweep
([supabase-booking-holds-cron.md](supabase-booking-holds-cron.md)). If that
runbook has been completed, Vercel already has it.

## 2. Configure Supabase Vault

In **Supabase Dashboard → Project Settings → Vault**, create:

| Name | Secret value |
| --- | --- |
| `webhook_deliveries_url` | `https://<app host>/api/cron/webhook-deliveries` |
| `webhook_deliveries_secret` | The exact same value as Vercel `CRON_SECRET` |

## 3. Apply the database migrations

After the application route has deployed and both Vault secrets exist:

```bash
npx supabase db push
```

Migration 147 installs the triggers and `claim_webhook_events()`. Migration
148 registers `webhook-deliveries-every-minute`; 158 widens its check so
calendar syncs, acknowledgement alerts and the log trim run too. Events queue from the moment
147 is applied; until 148 runs successfully they wait as `pending`.

## 4. Verify

```sql
select jobid, jobname, schedule, active
from cron.job
where jobname = 'webhook-deliveries-every-minute';

select status, count(*)
from public.webhook_events
where created_at > now() - interval '1 hour'
group by status;
```

Failed runs (for example a missing Vault secret) appear in
`cron.job_run_details`.

## Delivery behaviour

- Body: `{ id, event, tenant_id, data, timestamp }`, signed in
  `X-Beddilo-Signature` as `sha256=<hex HMAC-SHA256 of the raw body>` using
  the endpoint secret. Event type is in `X-Beddilo-Event`. The older
  `X-GH-Hostels-Sig` and `X-GH-Hostels-Event` headers are still sent with the
  same values, for receivers built before the rename.
- `enquiry.created` is queued by the app (`lib/enquiries/intake.ts`, through
  `enqueue_webhook_event`), not by a trigger; if queueing fails it falls back
  to one direct, unretried attempt.
- At least once: receivers should ignore an `id` they have already processed.
- A failed delivery is retried after 1, 4, 16, 64 and 256 minutes, then marked
  `failed`. Events for a paused endpoint are marked `failed` without sending.

## Rollback

```sql
select cron.unschedule('webhook-deliveries-every-minute');
```

To stop queueing as well, drop the four `*_webhook_events` triggers on
`bookings`, `booking_payments`, `maintenance_requests` and `occupants`.
