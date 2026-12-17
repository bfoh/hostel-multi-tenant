import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, Bot, Code2, Database, Languages, UserRound } from 'lucide-react'
import { ChatWidget } from '@/components/ai/chat-widget'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Alert } from '@/components/ui/alert'
import { EmptyState } from '@/components/ui/empty-state'

export const metadata: Metadata = { title: 'AI Assistant' }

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
    desc: 'When a question is too complex, it logs an escalation in your activity log and tells the guest someone will follow up.',
  },
]

export default function AIPage() {
  const configured = !!process.env.ANTHROPIC_API_KEY

  return (
    <div className="mx-auto w-full max-w-page">
      <PageHeader
        title="AI booking assistant"
        description="A Claude-powered assistant that answers guest questions, checks availability and passes complex issues to your staff."
        actions={
          <Button variant="secondary" asChild>
            <Link href="/ai/staff">
              Staff assistant
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        }
      />

      {!configured && (
        <Alert tone="warning" title="The AI assistant isn’t switched on yet" className="mb-6">
          Add <code className="ref-number rounded bg-surface px-1 py-0.5">ANTHROPIC_API_KEY</code> to the server’s{' '}
          <code className="ref-number rounded bg-surface px-1 py-0.5">.env.local</code> to turn it on.
        </Alert>
      )}

      <div className="grid gap-8 xl:grid-cols-[minmax(0,760px)_minmax(0,1fr)]">
        <div className="min-w-0">
          <h2 className="mb-3 font-sans text-sm font-semibold text-text-secondary">Try it</h2>
          {configured ? (
            <ChatWidget />
          ) : (
            <div className="rounded-lg border border-border bg-surface">
              <EmptyState
                icon={<Bot />}
                title="Nothing to preview yet"
                description="Once the AI key is added, you can chat with the assistant here exactly as a guest would."
              />
            </div>
          )}
        </div>

        <aside className="min-w-0" aria-labelledby="ai-capabilities">
          <h2 id="ai-capabilities" className="mb-3 font-sans text-sm font-semibold text-text-secondary">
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

          <dl className="mt-4 grid gap-3 rounded-lg border border-border bg-surface p-4 text-[13px]">
            <div>
              <dt className="font-medium text-text-primary">Model</dt>
              <dd className="mt-0.5 text-text-secondary">Claude Haiku 4.5, Claude’s fastest and most cost-efficient model, suited to many guest chats.</dd>
            </div>
            <div>
              <dt className="flex items-center gap-1.5 font-medium text-text-primary">
                <Code2 className="size-3.5 text-text-tertiary" aria-hidden="true" />
                Put it on your website
              </dt>
              <dd className="mt-0.5 text-text-secondary">
                Get the embed snippet with the AI chat button in{' '}
                <Link href="/settings/widget" className="font-medium text-brand-text underline-offset-4 hover:underline">
                  Settings › Widget
                </Link>
                .
              </dd>
            </div>
          </dl>
        </aside>
      </div>
    </div>
  )
}
