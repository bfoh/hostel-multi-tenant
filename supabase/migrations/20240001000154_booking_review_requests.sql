-- When a guest was asked to rate their stay (the rate-your-stay link by
-- SMS), so the daily review-request job (app/api/cron/review-requests)
-- asks each booking once. Set by that job, and by the booking status route
-- when staff check a guest out (that SMS already carries the link).
alter table public.bookings add column if not exists review_requested_at timestamptz;

-- The job looks for recent stays that are over and not yet asked.
create index if not exists bookings_review_request_due_idx
  on public.bookings (check_out_date)
  where review_requested_at is null and status in ('checked_in', 'checked_out');
