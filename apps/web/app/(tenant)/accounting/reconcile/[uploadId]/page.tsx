import type { Metadata } from 'next'
import { FileX } from 'lucide-react'

import { getStatementRows } from '@/lib/data/reconciliation'
import { ReconReviewTable } from '@/components/accounting/recon-review-table'
import { PageHeader } from '@/components/ui/page-header'
import { Card, CardContent } from '@/components/ui/card'
import { Money } from '@/components/ui/money'
import { EmptyState, Progress } from '@/components/ui/feedback'

export const metadata: Metadata = { title: 'Review statement' }

export default async function ReconUploadPage({ params }: { params: Promise<{ uploadId: string }> }) {
  const { uploadId } = await params
  const rows         = await getStatementRows(uploadId, undefined, 500)

  const matched   = rows.filter((r) => r.status === 'matched').length
  const unmatched = rows.filter((r) => r.status === 'unmatched').length
  const excluded  = rows.filter((r) => r.status === 'excluded').length
  const manual    = rows.filter((r) => r.status === 'manual').length

  const totalCredit = rows.reduce((s, r) => s + r.credit, 0)
  const totalDebit  = rows.reduce((s, r) => s + r.debit,  0)

  const done = matched + excluded + manual
  const pct = rows.length > 0 ? Math.round((done / rows.length) * 100) : 0

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Bank reconciliation', href: '/accounting/reconcile' }, { label: 'Review statement' }]}
        title="Review statement"
        description={
          unmatched > 0
            ? `${unmatched} ${unmatched === 1 ? 'line needs' : 'lines need'} your review. Open a line to match it, leave it out, or add a note.`
            : 'Every line on this statement has been dealt with.'
        }
      />

      {rows.length > 0 && (
        <Card className="mb-6">
          <CardContent className="flex flex-col gap-4 pt-5">
            <Progress
              value={pct}
              tone={pct === 100 ? 'success' : 'brand'}
              label={<span>{done} of {rows.length} lines dealt with</span>}
              showValue
            />
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-4">
              <div>
                <dt className="text-[13px] text-text-tertiary">Matched</dt>
                <dd className="num font-semibold text-text-primary">{matched}</dd>
              </div>
              <div>
                <dt className="text-[13px] text-text-tertiary">Need review</dt>
                <dd className={unmatched > 0 ? 'num font-semibold text-warning' : 'num font-semibold text-text-primary'}>{unmatched}</dd>
              </div>
              <div>
                <dt className="text-[13px] text-text-tertiary">Money in</dt>
                <dd className="font-semibold text-text-primary"><Money value={totalCredit} /></dd>
              </div>
              <div>
                <dt className="text-[13px] text-text-tertiary">Money out</dt>
                <dd className="font-semibold text-text-primary"><Money value={totalDebit} /></dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      )}

      {rows.length === 0 ? (
        <EmptyState
          icon={<FileX />}
          title="No lines found"
          description="This statement has no lines we could read. Check the file has a date and an amount column, then upload it again."
        />
      ) : (
        <ReconReviewTable rows={rows} />
      )}
    </div>
  )
}
