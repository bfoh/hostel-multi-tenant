import type { Metadata } from 'next'

import { getReconSummary } from '@/lib/data/reconciliation'
import { ReconUploadForm } from '@/components/accounting/recon-upload-form'
import { PageHeader } from '@/components/ui/page-header'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { StatStrip, Stat } from '@/components/ui/stat'
import { Money } from '@/components/ui/money'

export const metadata: Metadata = { title: 'Bank reconciliation' }

export default async function ReconcilePage() {
  const summary = await getReconSummary()
  const hasRows = summary.totalRows > 0

  return (
    <div>
      <PageHeader
        title="Bank reconciliation"
        description="Upload a statement from your bank or mobile money provider. Each line is checked against your books so you can see what is missing."
      />

      {hasRows && (
        <section aria-labelledby="recon-summary" className="mb-6 flex flex-col gap-3">
          <h2 id="recon-summary" className="sr-only">Statement lines so far</h2>
          <StatStrip columns={4}>
            <Stat label="Statement lines" value={summary.totalRows} />
            <Stat label="Matched" value={summary.matched} hint={`${Math.round((summary.matched / summary.totalRows) * 100)}% of lines`} />
            <Stat label="Need review" value={summary.unmatched} tone={summary.unmatched > 0 ? 'warning' : 'default'} hint={summary.unmatched > 0 ? 'No match found yet' : 'All lines checked'} />
            <Stat label="Left out" value={summary.excluded} hint="Marked as not for the books" />
          </StatStrip>
          <StatStrip columns={3}>
            <Stat label="Money in" value={<Money value={summary.totalCredit} />} />
            <Stat label="Money out" value={<Money value={summary.totalDebit} />} />
            <Stat label="Money in not yet matched" value={<Money value={summary.unmatchedCredit} />} tone={summary.unmatchedCredit > 0 ? 'warning' : 'default'} />
          </StatStrip>
        </section>
      )}

      <Card>
        <CardHeader>
          <CardTitle as="h2">Upload a statement</CardTitle>
          <CardDescription>
            A line is matched automatically when your books have the same amount (within 5 pesewas), a date within 2 days and, if the bank gives one, the same reference. Anything else waits for you to review.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ReconUploadForm />
        </CardContent>
      </Card>
    </div>
  )
}
