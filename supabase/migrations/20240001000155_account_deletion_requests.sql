-- Account deletion requests (required by Google Play and the App Store for
-- any app where people can create an account).
--
-- POST /api/account/delete closes the sign-in straight away (all sessions
-- revoked, the auth user banned, memberships and push tokens removed) and
-- records the request here; the platform team then erases the person's
-- personal details within 30 days, keeping only booking and payment records
-- a property must hold by law, unlinked from any login.
--
-- Service role only: no RLS policies, so no client can read or write it.

create table if not exists public.account_deletion_requests (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null,
  email         text,
  roles         text[] not null default '{}',
  reason        text,
  requested_at  timestamptz not null default now(),
  completed_at  timestamptz
);

create index if not exists account_deletion_requests_open_idx
  on public.account_deletion_requests (requested_at)
  where completed_at is null;

alter table public.account_deletion_requests enable row level security;
