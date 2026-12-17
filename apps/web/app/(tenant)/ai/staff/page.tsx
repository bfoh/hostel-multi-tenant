import type { Metadata } from 'next'
import { Bot } from 'lucide-react'
import { StaffAssistantWidget } from '@/components/ai/staff-assistant-widget'
import { PageHeader } from '@/components/ui/page-header'
import { EmptyState } from '@/components/ui/empty-state'

export const metadata: Metadata = { title: 'Staff Assistant' }

export default function StaffAssistantPage() {
  const configured = !!process.env.ANTHROPIC_API_KEY

  return (
    <div className="mx-auto w-full max-w-reading">
      <PageHeader
        breadcrumbs={[{ label: 'AI assistant', href: '/ai' }, { label: 'Staff assistant' }]}
        title="Staff assistant"
        description="Look up bookings and check availability by chat. It can also create or cancel bookings, check guests in or out and add folio charges, but only after you confirm. For owners, managers and receptionists."
      />

      {configured ? (
        <StaffAssistantWidget />
      ) : (
        <div className="rounded-lg border border-border bg-surface">
          <EmptyState
            icon={<Bot />}
            title="The staff assistant isn’t switched on yet"
            description={
              <>
                Add <code className="ref-number">ANTHROPIC_API_KEY</code> to the server to turn it on.
              </>
            }
          />
        </div>
      )}
    </div>
  )
}
