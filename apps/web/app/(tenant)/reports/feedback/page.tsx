import type { Metadata } from 'next'
import { createTenantAdminClientFromHeaders } from '@/lib/supabase/tenant-admin'
import { MessageSquareHeart, Star } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { PageHeader } from '@/components/ui/page-header'
import { Stat, StatStrip } from '@/components/ui/stat'
import { Badge, StatusBadge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/feedback'
import { formatDate } from '@/lib/format'
import { REPORTS_CRUMB, ReportCard } from '@/components/reports/report-ui'
import { FeedbackReviewActions } from '@/components/reports/feedback-review-actions'

export const metadata: Metadata = { title: 'Occupant Feedback' }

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
  const recPct = feedback.length
    ? Math.round((feedback.filter((f: any) => f.would_recommend).length / feedback.length) * 100)
    : 0
  const pendingCount = feedback.filter((f: any) => f.status === 'pending').length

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

      <StatStrip columns={5}>
        <Stat className="col-span-full md:col-span-1" label="Overall" value={overall} hint="Out of 5" />
        <Stat label="Cleanliness" value={cleanliness} />
        <Stat label="Staff" value={staff} />
        <Stat label="Value" value={value} />
        <Stat label="Would recommend" value={`${recPct}%`} />
      </StatStrip>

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
                        {f.featured && <Badge tone="brand" size="sm">Featured</Badge>}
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
                        <span className={f.would_recommend ? 'text-success' : 'text-danger'}>
                          {f.would_recommend ? 'Would recommend' : 'Would not recommend'}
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
