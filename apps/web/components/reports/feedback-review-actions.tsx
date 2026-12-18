'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, X, Eye, EyeOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/toaster'

export function FeedbackReviewActions({
  feedbackId,
  status,
  featured,
}: {
  feedbackId: string
  status:     'pending' | 'approved' | 'rejected'
  featured:   boolean
}) {
  const router = useRouter()
  const [loading, setLoading] = useState<string | null>(null)

  async function patch(body: Record<string, unknown>, key: string) {
    setLoading(key)
    try {
      const res = await fetch(`/api/reports/feedback/${feedbackId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (res.ok) router.refresh()
      else toast.error('Couldn’t update this review', 'Try again in a moment.')
    } finally {
      setLoading(null)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {status !== 'approved' && (
        <Button
          variant="secondary"
          size="xs"
          className="max-md:h-11 max-md:px-3.5 max-md:text-sm"
          leadingIcon={<Check />}
          loading={loading === 'approve'}
          disabled={loading !== null}
          onClick={() => patch({ status: 'approved' }, 'approve')}
        >
          Approve
        </Button>
      )}
      {status !== 'rejected' && (
        <Button
          variant="secondary"
          size="xs"
          className="max-md:h-11 max-md:px-3.5 max-md:text-sm"
          leadingIcon={<X />}
          loading={loading === 'reject'}
          disabled={loading !== null}
          onClick={() => patch({ status: 'rejected' }, 'reject')}
        >
          Reject
        </Button>
      )}
      {/* One toggle that says what it will do; the state shows in the label. */}
      <Button
        variant="secondary"
        size="xs"
          className="max-md:h-11 max-md:px-3.5 max-md:text-sm"
        leadingIcon={featured ? <EyeOff /> : <Eye />}
        loading={loading === 'feature'}
        disabled={loading !== null}
        onClick={() => patch({ featured: !featured }, 'feature')}
      >
        {featured ? 'Hide from page' : 'Show on page'}
      </Button>
    </div>
  )
}
