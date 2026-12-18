import type { Metadata } from 'next'
import { Bot, CalendarPlus, DoorOpen, Receipt, Search, ShieldCheck } from 'lucide-react'
import { StaffAssistantWidget } from '@/components/ai/staff-assistant-widget'
import { PHONE_FULL_HEIGHT } from '@/components/ai/layout'
import { PageHeader } from '@/components/ui/page-header'
import { EmptyState } from '@/components/ui/empty-state'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Staff assistant' }

// What the staff tools actually do (lib/ai/staff-assistant-tools.ts), in plain words.
const CAPABILITIES = [
  {
    icon: Search,
    title: 'Finds bookings and free rooms',
    desc: 'Looks up a booking by its reference and checks which rooms are free for any dates.',
  },
  {
    icon: CalendarPlus,
    title: 'Creates and cancels bookings',
    desc: 'Books a room for a guest by chat. Only owners and managers can cancel a booking.',
  },
  {
    icon: DoorOpen,
    title: 'Checks guests in and out',
    desc: 'Checks in a confirmed booking, and checks the guest out when they leave.',
  },
  {
    icon: Receipt,
    title: 'Adds extra charges',
    desc: 'Puts minibar, laundry, room service and similar on the guest’s bill.',
  },
  {
    icon: ShieldCheck,
    title: 'Asks before it changes anything',
    desc: 'Every change waits for you to confirm it. Open to owners, managers and receptionists.',
  },
]

function Capabilities({ id }: { id: string }) {
  return (
    <>
      <h2 id={id} className="mb-3 font-sans text-sm font-semibold text-text-secondary">
        What it can do
      </h2>
      <ul className="divide-y divide-border-muted rounded-lg border border-border bg-surface">
        {CAPABILITIES.map(({ icon: Icon, title, desc }) => (
          <li key={title} className="flex gap-3 px-4 py-3.5">
            <Icon className="mt-0.5 size-4 shrink-0 text-text-tertiary" aria-hidden="true" />
            <div>
              <p className="text-sm font-medium text-text-primary">{title}</p>
              <p className="mt-0.5 text-[13px] leading-[18px] text-text-secondary">{desc}</p>
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}

export default function StaffAssistantPage() {
  const configured = !!process.env.ANTHROPIC_API_KEY

  return (
    // Same layout as the AI booking assistant: chat column up to 760 px,
    // "What it can do" beside it on wide screens and below it otherwise.
    <div className="w-full">
      <div className={cn('flex flex-col', configured && PHONE_FULL_HEIGHT)}>
        <PageHeader
          breadcrumbs={[{ label: 'AI assistant', href: '/ai' }, { label: 'Staff assistant' }]}
          title="Staff assistant"
          description="Bookings, check-ins and extra charges by chat. Nothing changes until you confirm."
          className="max-lg:mb-3 max-lg:gap-2"
        />

        <div className="grid min-h-0 flex-1 gap-8 xl:grid-cols-[minmax(0,760px)_minmax(0,1fr)]">
          <div className="flex min-h-0 min-w-0 flex-col">
            <h2 className="mb-3 font-sans text-sm font-semibold text-text-secondary max-lg:sr-only">Ask it</h2>
            {configured ? (
              <div className="flex min-h-0 flex-1 flex-col">
                <StaffAssistantWidget />
              </div>
            ) : (
              <div className="rounded-lg border border-border bg-surface">
                <EmptyState
                  icon={<Bot />}
                  title="The staff assistant isn’t available yet"
                  description="It hasn’t been turned on for your account. Contact Beddilo support and we’ll switch it on."
                />
              </div>
            )}
          </div>

          <aside className="min-w-0 max-xl:hidden" aria-labelledby="staff-capabilities">
            <Capabilities id="staff-capabilities" />
          </aside>
        </div>
      </div>

      {/* Below the chat on phones and tablets */}
      <aside className="mt-8 min-w-0 xl:hidden" aria-labelledby="staff-capabilities-below">
        <Capabilities id="staff-capabilities-below" />
      </aside>
    </div>
  )
}
