import type { Metadata } from 'next'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { MessageSquareHeart, Star } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { PageHeader } from '@/components/ui/page-header'
import { Stat } from '@/components/ui/stat'
import { Badge, StatusBadge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/feedback'
import { formatDate } from '@/lib/format'
import { REPORTS_CRUMB, ReportCard } from '@/components/reports/report-ui'
import { FeedbackReviewActions } from '@/components/reports/feedback-review-actions'

export const metadata: Metadata = { title: 'Guest feedback' }

function Stars({ rating, max = 5 }: { rating: number; max?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${rating} out of ${max}`}>
      {Array.from({ length: max }).map((_, i) => (
        <Star
          key={i}
          aria-hidden="true"
          className={`size-3.5 ${i < rating ? 'fill-[hsl(var(--chart-4))] text-[hsl(var(--chart-4))]' : 'text-border-strong'}`}
        />
      ))}
    </span>
  )
}

export default async function FeedbackPage() {
  const supabase = await createTenantAdminClientFromHeaders()
  const { data: rows } = await supabase
    .from('occupant_feedback')
    .select('*, bookings(booking_ref, check_in_date, check_out_date, occupants(first_name, last_name))')
    .order('submitted_at', { ascending: false })
    .limit(200)

  const feedback = rows ?? []
  const avg = (key: string) => {
    const vals = feedback.map((f: any) => f[key]).filter(Boolean)
    return vals.length ? (vals.reduce((a: number, b: number) => a + b, 0) / vals.length).toFixed(1) : '—'
  }

  const overall     = avg('overall_rating')
  const cleanliness = avg('cleanliness_rating')
  const staff       = avg('staff_rating')
  const value       = avg('value_rating')
  // Only guests who answered the question count; no answers shows "—", not 0%.
  const recAnswered = feedback.filter((f: any) => f.would_recommend != null)
  const recPct = recAnswered.length
    ? Math.round((recAnswered.filter((f: any) => f.would_recommend).length / recAnswered.length) * 100)
    : null
  const ratedCount = (key: string) => feedback.filter((f: any) => f[key]).length
  const pendingCount = feedback.filter((f: any) => f.status === 'pending').length
  const subRatings = [
    ratedCount('cleanliness_rating') ? { label: 'Cleanliness', value: `${cleanliness} / 5` } : null,
    ratedCount('staff_rating') ? { label: 'Staff', value: `${staff} / 5` } : null,
    ratedCount('value_rating') ? { label: 'Value', value: `${value} / 5` } : null,
    recPct !== null ? { label: 'Would recommend', value: `${recPct}% of ${recAnswered.length}` } : null,
  ].filter((r): r is { label: string; value: string } => r !== null)
  const missingRatings = [
    !ratedCount('cleanliness_rating') && 'Cleanliness',
    !ratedCount('staff_rating') && 'staff',
    !ratedCount('value_rating') && 'value',
    recPct === null && 'would recommend',
  ].filter((w): w is string => Boolean(w))

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        className="mb-0"
        breadcrumbs={[REPORTS_CRUMB, { label: 'Feedback' }]}
        title="Guest feedback"
        description={`${feedback.length} review${feedback.length !== 1 ? 's' : ''} collected`}
        meta={pendingCount > 0 ? (
          <Badge tone="warning" dot>{pendingCount} pending review{pendingCount !== 1 ? 's' : ''}</Badge>
        ) : undefined}
      />

      {/* One headline stat; the other ratings read as one line, so no grid cell sits empty. */}
      <Card className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:gap-8 sm:p-5">
        <Stat
          className="p-0 sm:w-56 sm:shrink-0 sm:p-0"
          label="Overall"
          info="Average overall rating across every review, out of 5."
          value={overall}
          hint={ratedCount('overall_rating') ? `Out of 5 · ${ratedCount('overall_rating')} rating${ratedCount('overall_rating') === 1 ? '' : 's'}` : 'No ratings yet'}
        />
        <div className="border-t border-border-muted pt-4 text-sm text-text-secondary sm:border-l sm:border-t-0 sm:pl-8 sm:pt-0">
          {subRatings.length > 0 ? (
            <p className="flex flex-wrap gap-x-5 gap-y-1">
              {subRatings.map((r) => (
                <span key={r.label}>
                  {r.label} <span className="num font-medium text-text-primary">{r.value}</span>
                </span>
              ))}
            </p>
          ) : null}
          {missingRatings.length > 0 && (
            <p className={subRatings.length > 0 ? 'mt-1 text-xs text-text-tertiary' : undefined}>
              {listWords(missingRatings)}: no ratings yet
            </p>
          )}
        </div>
      </Card>

      {feedback.length === 0 ? (
        <Card>
          <EmptyState
            icon={<MessageSquareHeart />}
            title="No feedback yet"
            description="Reviews guests send after their stay show up here for you to approve."
          />
        </Card>
      ) : (
        <ReportCard title="All reviews" flush>
          <ul className="divide-y divide-border-muted">
            {feedback.map((f: any) => {
              const booking = Array.isArray(f.bookings) ? f.bookings[0] : f.bookings
              const occ = booking ? (Array.isArray(booking.occupants) ? booking.occupants[0] : booking.occupants) : null
              return (
                <li key={f.id} className="flex flex-col gap-2.5 px-4 py-4 sm:px-5">
                  <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium text-text-primary">
                          {occ ? `${occ.first_name} ${occ.last_name}` : 'Anonymous'}
                        </p>
                        <StatusBadge status={f.status} size="sm" />
                      </div>
                      <p className="mt-0.5 text-xs text-text-tertiary">
                        {formatDate(f.submitted_at)}
                        {booking && <> · <span className="ref-number">{booking.booking_ref}</span></>}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Stars rating={f.overall_rating} />
                      <span className="num text-sm font-semibold text-text-primary">{f.overall_rating}/5</span>
                    </div>
                  </div>

                  {f.comments && (
                    <p className="max-w-reading text-sm leading-relaxed text-text-primary">“{f.comments}”</p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-text-secondary">
                      {f.cleanliness_rating && (
                        <span className="inline-flex items-center gap-1.5">Cleanliness <Stars rating={f.cleanliness_rating} /></span>
                      )}
                      {f.staff_rating && (
                        <span className="inline-flex items-center gap-1.5">Staff <Stars rating={f.staff_rating} /></span>
                      )}
                      {f.value_rating && (
                        <span className="inline-flex items-center gap-1.5">Value <Stars rating={f.value_rating} /></span>
                      )}
                      {f.would_recommend != null && (
                        <span className="text-text-secondary">
                          {f.would_recommend ? 'Would recommend us' : 'Would not recommend us'}
                        </span>
                      )}
                    </div>
                    <FeedbackReviewActions feedbackId={f.id} status={f.status} featured={f.featured} />
                  </div>
                </li>
              )
            })}
          </ul>
        </ReportCard>
      )}
    </div>
  )
}

/** "a, b and c" — first word capitalised. */
function listWords(words: string[]) {
  const w = words.map((x, i) => (i === 0 ? x.charAt(0).toUpperCase() + x.slice(1) : x.toLowerCase()))
  return w.length <= 1 ? w.join('') : `${w.slice(0, -1).join(', ')} and ${w[w.length - 1]}`
}
