'use client'

import { useState } from 'react'
import { CheckCircle2, XCircle } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Money } from '@/components/ui/money'
import { Alert } from '@/components/ui/feedback'
import { DescriptionList } from '@/components/ui/description-list'
import { formatDateTime } from '@/lib/format'

interface Sale {
  id:               string
  total_amount:     number
  description:      string
  sold_at:          string
  status:           string
  customer_name:    string | null
  weight_kg:        number | null
  duration_minutes: number | null
  entry_token:      string
  payment_method:   string
}


export function VerifyCodeWidget({
  pointId,
  pointType,
}: {
  pointId:   string
  pointType: string
}) {
  const [token, setToken] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<
    | { valid: boolean; reason: string | null; sale: Sale | null }
    | null
  >(null)

  async function verify() {
    if (token.trim().length < 4) return
    setLoading(true); setResult(null)
    try {
      const res = await fetch(`/api/revenue-points/${pointId}/verify-code`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ token: token.trim() }),
      })
      const data = await res.json()
      if (!res.ok) {
        setResult({ valid: false, reason: data.error ?? 'Lookup failed', sale: null })
        return
      }
      setResult({ valid: data.valid, reason: data.reason ?? null, sale: data.sale ?? null })
    } catch {
      setResult({ valid: false, reason: 'Network error', sale: null })
    } finally {
      setLoading(false)
    }
  }

  function reset() {
    setToken(''); setResult(null)
  }

  const what = pointType === 'laundry' ? 'pickup' : 'entry'

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">Check a {what} code</CardTitle>
        <CardDescription>Type the code from the customer’s receipt or text message.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <form
          className="flex gap-2"
          onSubmit={(e) => { e.preventDefault(); verify() }}
        >
          <Input
            aria-label={`${what} code`}
            value={token}
            onChange={(e) => setToken(e.target.value.toUpperCase())}
            placeholder="ABCDEF"
            maxLength={8}
            autoComplete="off"
            className="ref-number text-base tracking-[0.2em]"
          />
          <Button type="submit" loading={loading} disabled={token.trim().length < 4}>Check</Button>
        </form>

        {result && (
          <Alert
            tone={result.valid ? 'success' : 'danger'}
            icon={result.valid ? <CheckCircle2 /> : <XCircle />}
            title={result.valid ? 'Code is valid' : 'Code is not valid'}
            action={<Button size="sm" variant="ghost" className="max-md:h-11" onClick={reset}>Check another</Button>}
          >
            {result.reason && <p>{result.reason}</p>}
            {result.sale && (
              <DescriptionList
                className="mt-2"
                items={[
                  { label: 'Customer', value: result.sale.customer_name ?? '—' },
                  { label: 'Service', value: result.sale.description },
                  { label: 'Amount', value: <Money value={result.sale.total_amount} /> },
                  { label: 'Paid', value: formatDateTime(result.sale.sold_at) },
                  ...(result.sale.weight_kg != null ? [{ label: 'Weight', value: `${result.sale.weight_kg} kg` }] : []),
                  ...(result.sale.duration_minutes != null ? [{ label: 'Duration', value: `${result.sale.duration_minutes} min` }] : []),
                ]}
              />
            )}
          </Alert>
        )}
      </CardContent>
    </Card>
  )
}
