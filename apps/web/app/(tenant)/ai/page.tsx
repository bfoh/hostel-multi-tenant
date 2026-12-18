import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, Bot, Code2, Database, Languages, UserRound } from 'lucide-react'
import { ChatWidget } from '@/components/ai/chat-widget'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { PHONE_FULL_HEIGHT } from '@/components/ai/layout'
import { EmptyState } from '@/components/ui/empty-state'

export const metadata: Metadata = { title: 'AI assistant' }

const CAPABILITIES = [
  {
    icon: Languages,
    title: 'Answers in plain language',
    desc: 'Guests ask in English or another language and get a natural reply about availability, prices, check-in and your house rules.',
  },
  {
    icon: Database,
    title: 'Uses your live data',
    desc: 'It checks availability, prices and your FAQs while it answers, so replies match your actual rooms.',
  },
  {
    icon: Bot,
    title: 'Looks things up before it replies',
    desc: 'It can take several steps (look up, reason, answer) and still reply in one message.',
  },
  {
    icon: UserRound,
    title: 'Hands over to your staff',
    desc: 'When a question is too hard, it tells the guest someone will follow up and adds a note to your activity log so your team sees it.',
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

      <div className="mt-4 rounded-lg border border-border bg-surface p-4 text-[13px] xl:mt-auto">
        <p className="flex items-center gap-1.5 font-medium text-text-primary">
          <Code2 className="size-3.5 text-text-tertiary" aria-hidden="true" />
          Put it on your website
        </p>
        <p className="mt-0.5 text-text-secondary">
          Add the chat button to your own website from{' '}
          <Link href="/settings/widget" className="font-medium text-brand-text underline-offset-4 hover:underline">
            Settings › Widget
          </Link>
          .
        </p>
      </div>
    </>
  )
}

export default function AIPage() {
  const configured = !!process.env.ANTHROPIC_API_KEY

  return (
    <div className="w-full">
      <div className={cn('flex flex-col', configured && PHONE_FULL_HEIGHT)}>
        <PageHeader
          title="AI assistant"
          description="The booking assistant answers guest questions, checks availability and passes harder questions to your staff."
          className="max-lg:mb-3 max-lg:gap-2"
          actions={
            <Button variant="secondary" asChild trailingIcon={<ArrowRight aria-hidden="true" />}>
              <Link href="/ai/staff">Staff assistant</Link>
            </Button>
          }
          mobileActions={
            <Button variant="secondary" size="sm" asChild trailingIcon={<ArrowRight aria-hidden="true" />}>
              <Link href="/ai/staff">Staff assistant</Link>
            </Button>
          }
        />

        <div className="grid min-h-0 flex-1 gap-8 xl:grid-cols-[minmax(0,760px)_minmax(0,1fr)]">
          <div className="flex min-h-0 min-w-0 flex-col">
            <h2 className="mb-3 font-sans text-sm font-semibold text-text-secondary max-lg:sr-only">Try it</h2>
            {configured ? (
              <div className="flex min-h-0 flex-1 flex-col">
                <ChatWidget />
              </div>
            ) : (
              <div className="rounded-lg border border-border bg-surface">
                <EmptyState
                  icon={<Bot />}
                  title="The assistant isn’t available yet"
                  description="It hasn’t been turned on for your account. Contact Beddilo support and we’ll switch it on."
                />
              </div>
            )}
          </div>

          <aside className="flex min-w-0 flex-col max-xl:hidden" aria-labelledby="ai-capabilities">
            <Capabilities id="ai-capabilities" />
          </aside>
        </div>
      </div>

      {/* Below the chat on phones and tablets */}
      <aside className="mt-8 min-w-0 xl:hidden" aria-labelledby="ai-capabilities-below">
        <Capabilities id="ai-capabilities-below" />
      </aside>
    </div>
  )
}
