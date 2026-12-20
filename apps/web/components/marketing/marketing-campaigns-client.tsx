'use client'

import { useState } from 'react'
import { Plus, Send, Trash2, MessageSquare, Mail, QrCode, Download, MoreHorizontal, Megaphone, SearchX } from 'lucide-react'
import { formatDate, formatNumber } from '@/lib/format'
import { PageHeader } from '@/components/ui/page-header'
import { Button, IconButton } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { StatusBadge } from '@/components/ui/badge'
import { Field } from '@/components/ui/field'
import { Input, Textarea, NativeSelect } from '@/components/ui/input'
import { RadioGroup, RadioCard } from '@/components/ui/radio'
import { SearchInput } from '@/components/ui/filter-bar'
import { EmptyState } from '@/components/ui/empty-state'
import { Alert } from '@/components/ui/alert'
import { TableCard, Table, THead, TBody, TR, TH, TD } from '@/components/ui/table'
import { Sheet, SheetContent, SheetFooter } from '@/components/ui/sheet'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { CAMPAIGN_AUDIENCE_LABEL, type CampaignAudience, type CampaignChannel } from '@/lib/marketing/audience'
import { SaveFileLink } from '@/components/documents/save-file-link'

interface Campaign {
  id: string
  name: string
  channel: CampaignChannel
  subject: string | null
  body: string
  audience: CampaignAudience
  status: 'draft' | 'sent' | 'failed'
  recipient_count: number
  sent_at: string | null
  created_at: string
}

function audienceLabel(a: string): string {
  return (CAMPAIGN_AUDIENCE_LABEL as Record<string, string>)[a]
    ?? (a ? (a.charAt(0).toUpperCase() + a.slice(1)).replace(/_/g, ' ') : 'Everyone')
}

export function MarketingCampaignsClient({ initialCampaigns }: { initialCampaigns: Campaign[] }) {
  const confirm = useConfirm()
  const [campaigns, setCampaigns] = useState(initialCampaigns)
  const [showForm, setShowForm]   = useState(false)
  const [saving, setSaving]       = useState(false)
  const [sendingId, setSendingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [error, setError]         = useState<string | null>(null)
  const [search, setSearch]       = useState('')

  const [name, setName]         = useState('')
  const [channel, setChannel]   = useState<CampaignChannel>('sms')
  const [subject, setSubject]   = useState('')
  const [body, setBody]         = useState('')
  const [audience, setAudience] = useState<CampaignAudience>('all_occupants')
  const searchTerms = search.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const visibleCampaigns = campaigns.filter((campaign) => {
    const haystack = [
      campaign.name,
      campaign.subject,
      campaign.body,
      campaign.channel,
      campaign.status,
      audienceLabel(campaign.audience),
    ].filter(Boolean).join(' ').toLowerCase()
    return searchTerms.every(term => haystack.includes(term))
  })

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true); setError(null)
    try {
      const res = await fetch('/api/marketing/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, channel, subject: channel === 'email' ? subject : undefined, body, audience }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Failed to create campaign')
      setCampaigns((prev) => [data, ...prev])
      setShowForm(false)
      setName(''); setChannel('sms'); setSubject(''); setBody(''); setAudience('all_occupants')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
    } finally {
      setSaving(false)
    }
  }

  async function send(campaign: Campaign) {
    const ok = await confirm({
      title: `Send “${campaign.name}” now?`,
      description: `It goes to ${campaign.recipient_count} recipient${campaign.recipient_count === 1 ? '' : 's'} by ${campaign.channel === 'sms' ? 'SMS' : 'email'}. This can't be undone.`,
      confirmLabel: 'Send campaign',
    })
    if (!ok) return
    setSendingId(campaign.id); setError(null)
    try {
      const res = await fetch(`/api/marketing/campaigns/${campaign.id}/send`, { method: 'POST' })
      const data = await res.json()
      if (!res.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Send failed')
      setCampaigns((prev) => prev.map((c) => (c.id === campaign.id ? data : c)))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Send failed')
    } finally {
      setSendingId(null)
    }
  }

  async function remove(id: string) {
    const ok = await confirm({
      title: 'Delete this draft?',
      description: 'The campaign and its message will be removed.',
      confirmLabel: 'Delete draft',
      tone: 'danger',
    })
    if (!ok) return
    setDeletingId(id)
    await fetch(`/api/marketing/campaigns/${id}`, { method: 'DELETE' })
    setCampaigns((prev) => prev.filter((c) => c.id !== id))
    setDeletingId(null)
  }

  const hasCampaigns = campaigns.length > 0

  function channelLabel(c: Campaign) {
    return (
      <span className="inline-flex items-center gap-1.5 text-text-secondary">
        {c.channel === 'sms' ? <MessageSquare className="size-4" aria-hidden="true" /> : <Mail className="size-4" aria-hidden="true" />}
        {c.channel === 'sms' ? 'SMS' : 'Email'}
      </span>
    )
  }
  function whenLabel(c: Campaign) {
    return c.sent_at ? `Sent ${formatDate(c.sent_at)}` : `Created ${formatDate(c.created_at)}`
  }
  function actions(c: Campaign) {
    if (c.status !== 'draft') return null
    return (
      <div className="flex items-center justify-end gap-1">
        <Button size="sm" variant="secondary" leadingIcon={<Send />} loading={sendingId === c.id} onClick={() => send(c)}>
          Send
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <IconButton label={`More actions for ${c.name}`} icon={<MoreHorizontal />} size="sm" loading={deletingId === c.id} />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem icon={<Trash2 />} tone="danger" onSelect={() => remove(c.id)}>
              Delete draft
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    )
  }

  return (
    <>
      <PageHeader
        title="Marketing"
        description="SMS and email campaigns to current and past residents, and a QR code for your listing."
        actions={
          <Button onClick={() => { setShowForm(true); setError(null) }} leadingIcon={<Plus />}>
            New campaign
          </Button>
        }
      />

      <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_300px]">
        <section aria-label="Campaigns" className="flex min-w-0 flex-col gap-4">
          {error && !showForm && <Alert tone="danger" title="Something went wrong">{error}</Alert>}

          {!hasCampaigns ? (
            <div className="rounded-lg border border-dashed border-border-strong bg-surface">
              <EmptyState
                icon={<Megaphone />}
                title="No campaigns yet"
                description="Write a message once, then send it to everyone in an audience by SMS or email."
                action={<Button onClick={() => setShowForm(true)} leadingIcon={<Plus />}>New campaign</Button>}
              />
            </div>
          ) : (
            <>
              <SearchInput
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onClear={() => setSearch('')}
                placeholder="Search campaigns"
                aria-label="Search campaigns"
                className="w-full sm:max-w-xs"
              />
              {visibleCampaigns.length === 0 ? (
                <div className="rounded-lg border border-border bg-surface">
                  <EmptyState
                    size="sm"
                    icon={<SearchX />}
                    title="No campaigns match"
                    description={`Nothing found for “${search.trim()}”.`}
                    action={<Button variant="secondary" size="sm" onClick={() => setSearch('')}>Clear search</Button>}
                  />
                </div>
              ) : (
                <>
                  <div className="hidden md:block">
                    <TableCard>
                      <Table>
                        <THead>
                          <TR>
                            <TH>Campaign</TH>
                            <TH>Channel</TH>
                            <TH>Audience</TH>
                            <TH align="right">Recipients</TH>
                            <TH>Status</TH>
                            <TH><span className="sr-only">Actions</span></TH>
                          </TR>
                        </THead>
                        <TBody>
                          {visibleCampaigns.map((c) => (
                            <TR key={c.id}>
                              <TD className="max-w-0 min-w-[200px]">
                                <p className="truncate font-medium text-text-primary">{c.name}</p>
                                <p className="truncate text-[13px] text-text-tertiary">{whenLabel(c)} · {c.body}</p>
                              </TD>
                              <TD className="whitespace-nowrap">{channelLabel(c)}</TD>
                              <TD className="whitespace-nowrap text-text-secondary">{audienceLabel(c.audience)}</TD>
                              <TD align="right">{formatNumber(c.recipient_count)}</TD>
                              <TD><StatusBadge status={c.status} /></TD>
                              <TD align="right" className="w-px whitespace-nowrap">{actions(c)}</TD>
                            </TR>
                          ))}
                        </TBody>
                      </Table>
                    </TableCard>
                  </div>
                  <ul role="list" className="divide-y divide-border-muted overflow-hidden rounded-lg border border-border bg-surface md:hidden">
                    {visibleCampaigns.map((c) => (
                      <li key={c.id} className="flex flex-col gap-2 px-4 py-3.5">
                        <div className="flex items-start justify-between gap-3">
                          <p className="min-w-0 text-[15px] font-medium leading-5 text-text-primary">{c.name}</p>
                          <StatusBadge status={c.status} />
                        </div>
                        <p className="line-clamp-2 text-[13px] text-text-secondary">{c.body}</p>
                        <p className="flex flex-wrap items-center gap-x-2 text-[13px] text-text-tertiary">
                          {channelLabel(c)}
                          <span aria-hidden="true">·</span>
                          <span>{audienceLabel(c.audience)}</span>
                          <span aria-hidden="true">·</span>
                          <span className="num">{formatNumber(c.recipient_count)} recipients</span>
                        </p>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] text-text-tertiary">{whenLabel(c)}</span>
                          {actions(c)}
                        </div>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          )}
        </section>

        <aside className="min-w-0 max-w-form 2xl:max-w-none">
          <Card>
            <CardHeader><CardTitle>Property QR code</CardTitle></CardHeader>
            <CardContent className="flex flex-col gap-4 pt-0 sm:flex-row 2xl:flex-col">
              <div className="flex size-36 shrink-0 items-center justify-center self-center rounded-lg border border-border bg-white p-2 sm:self-start 2xl:self-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/api/marketing/qr?size=256" alt="QR code linking to your public listing page" className="size-full" />
              </div>
              <div className="flex flex-col gap-3">
                <p className="text-sm text-text-secondary">
                  Opens your public listing page. Print it on flyers or put it at reception.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button asChild variant="secondary" size="sm" leadingIcon={<Download />}>
                    <SaveFileLink href="/api/marketing/qr?format=png&size=1024" filename="property-qr.png">PNG</SaveFileLink>
                  </Button>
                  <Button asChild variant="secondary" size="sm" leadingIcon={<QrCode />}>
                    <SaveFileLink href="/api/marketing/qr?format=svg" filename="property-qr.svg">SVG</SaveFileLink>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>

      <Sheet open={showForm} onOpenChange={(o) => { setShowForm(o); if (!o) setError(null) }}>
        <SheetContent side="right" title="New campaign" description="Saved as a draft. You can check it before sending." bare className="sm:max-w-md">
          <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
              <Field label="Campaign name" required help="Only you see this.">
                <Input value={name} onChange={(e) => setName(e.target.value)} required maxLength={150} placeholder="e.g. Early booking for next year" />
              </Field>
              <RadioGroup name="campaign-channel" legend="Channel" layout="cards" columns={2} value={channel} onValueChange={(v) => setChannel(v as CampaignChannel)}>
                <RadioCard value="sms" icon={<MessageSquare />} label="SMS" description="Billed per 160 characters" />
                <RadioCard value="email" icon={<Mail />} label="Email" description="Needs an email address" />
              </RadioGroup>
              <Field label="Audience">
                <NativeSelect value={audience} onChange={(e) => setAudience(e.target.value as CampaignAudience)}>
                  {Object.entries(CAMPAIGN_AUDIENCE_LABEL).map(([v, label]) => (
                    <option key={v} value={v}>{label}</option>
                  ))}
                </NativeSelect>
              </Field>
              {channel === 'email' && (
                <Field label="Subject" optional>
                  <Input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={200} placeholder="Email subject" />
                </Field>
              )}
              <Field
                label="Message"
                required
                help={channel === 'sms' ? <span className="num">{body.length} characters · {Math.max(1, Math.ceil(body.length / 160))} SMS per person</span> : undefined}
              >
                <Textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  required
                  rows={5}
                  autoGrow
                  maxLength={4000}
                  placeholder={channel === 'sms' ? 'Keep it short. SMS is billed per 160 characters.' : 'Write your email'}
                />
              </Field>
              {error && <Alert tone="danger" title="Couldn't save the campaign">{error}</Alert>}
            </div>
            <SheetFooter>
              <Button type="button" variant="secondary" onClick={() => setShowForm(false)}>Cancel</Button>
              <Button type="submit" loading={saving}>Save as draft</Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
    </>
  )
}
