import type { Metadata } from 'next'
import Link from 'next/link'
import { RefreshCw } from 'lucide-react'

import { getFxRates, getLatestFxRates } from '@/lib/data/fx'
import { formatDate } from '@/lib/format'
import { FxRatesClient, FxAddRateButton } from '@/components/accounting/fx-rates-client'
import { PageHeader } from '@/components/ui/page-header'
import { StatStrip, Stat } from '@/components/ui/stat'
import { Button } from '@/components/ui/button'

export const metadata: Metadata = { title: 'Exchange rates' }

export default async function FxRatesPage() {
  const [rates, latest] = await Promise.all([getFxRates(), getLatestFxRates()])

  return (
    <div className="flex flex-col gap-6">
      <PageHeader className="mb-0"
        title="Exchange rates"
        description="What one unit of each foreign currency is worth in cedis"
        actions={
          <>
            <Button asChild variant="secondary" leadingIcon={<RefreshCw />}>
              <Link href="/accounting/fx/revalue">Revalue bills</Link>
            </Button>
            {rates.length > 0 && <FxAddRateButton />}
          </>
        }
      />

      {latest.length > 0 && (
        <StatStrip columns={Math.min(4, Math.max(2, latest.length)) as 2 | 3 | 4}>
          {latest.slice(0, 4).map((r) => (
            <Stat
              key={r.id}
              label={`1 ${r.currency_code}`}
              value={`GH₵${r.rate_to_base.toFixed(4)}`}
              hint={`Latest, ${formatDate(r.as_of_date)}`}
            />
          ))}
        </StatStrip>
      )}

      <FxRatesClient initialRates={rates} />
    </div>
  )
}
