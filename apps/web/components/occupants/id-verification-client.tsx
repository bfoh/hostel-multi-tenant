'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ExternalLink, FileText, ShieldCheck } from 'lucide-react'

import { cn } from '@/lib/utils'
import { formatDate } from '@/lib/format'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { RadioGroup, RadioCard } from '@/components/ui/radio'
import { Field } from '@/components/ui/field'
import { Textarea } from '@/components/ui/input'
import { Alert } from '@/components/ui/alert'
import { toast } from '@/components/ui/toaster'
import { docTypeLabel } from '@/components/occupants/documents-card'

interface OccupantDoc { id: string; document_type?: string; file_url?: string; created_at: string }
interface QueueOccupant {
  id: string
  first_name: string; last_name: string
  phone?: string; email?: string; photo_url?: string; student_id?: string
  id_verified: boolean; id_rejection_notes?: string | null
  occupant_documents: OccupantDoc[]
}
interface Review {
  id: string; decision: string; notes?: string; created_at: string
  occupants?: { first_name: string; last_name: string } | null
}

const DECISION_LABEL: Record<string, string> = {
  approved:           'Approved',
  rejected:           'Rejected',
  needs_resubmission: 'Needs resubmission',
}
const DECISION_TONE: Record<string, 'success' | 'danger' | 'warning'> = {
  approved: 'success',
  rejected: 'danger',
  needs_resubmission: 'warning',
}
const SUBMIT_LABEL: Record<string, string> = {
  approved: 'Approve ID',
  rejected: 'Reject ID',
  needs_resubmission: 'Ask for a new upload',
}

const isImage = (url?: string) => !!url && (/^data:image\//.test(url) || /\.(png|jpe?g|webp|gif|heic)(\?|#|$)/i.test(url))
const fullName = (o: { first_name: string; last_name: string }) => `${o.first_name} ${o.last_name}`.trim()

function DocPreview({ doc }: { doc?: OccupantDoc }) {
  if (!doc) return null
  if (isImage(doc.file_url)) {
    return (
      <a href={doc.file_url} target="_blank" rel="noopener noreferrer" className="group block overflow-hidden rounded-lg border border-border bg-surface-sunken">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={doc.file_url} alt={`${docTypeLabel(doc.document_type)} upload`} className="mx-auto max-h-[360px] w-full object-contain" />
      </a>
    )
  }
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border-strong bg-surface-raised px-6 py-10 text-center">
      <FileText className="size-8 text-text-tertiary" aria-hidden="true" />
      <p className="text-sm text-text-secondary">{doc.file_url ? 'No preview for this file type.' : 'The file for this document is missing.'}</p>
      {doc.file_url && (
        <Button asChild variant="secondary" size="sm" trailingIcon={<ExternalLink />}>
          <a href={doc.file_url} target="_blank" rel="noopener noreferrer">Open file</a>
        </Button>
      )}
    </div>
  )
}

export function IdVerificationClient({
  initialQueue,
  recentReviews,
}: {
  initialQueue: QueueOccupant[]
  recentReviews: Review[]
}) {
  const [queue, setQueue]   = useState(initialQueue)
  const [reviews, setReviews] = useState(recentReviews)
  const [saving, setSaving] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<string | null>(initialQueue[0]?.id ?? null)
  const [error, setError]   = useState<string | null>(null)

  // Per-occupant review state
  const [decision, setDecision] = useState<Record<string, string>>({})
  const [notes, setNotes]       = useState<Record<string, string>>({})
  const [docId, setDocId]       = useState<Record<string, string>>({})

  async function submit(occupant: QueueOccupant) {
    const dec = decision[occupant.id]
    if (!dec) { setError('Select a decision'); return }
    setSaving(occupant.id); setError(null)
    try {
      const res = await fetch(`/api/id-verification/${occupant.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          decision:    dec,
          document_id: docId[occupant.id] || undefined,
          notes:       notes[occupant.id] || undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed')
      // Remove from queue if approved; keep if rejected/needs_resubmission (they stay unverified)
      if (dec === 'approved') {
        const rest = queue.filter((o) => o.id !== occupant.id)
        setQueue(rest)
        setExpanded(rest[0]?.id ?? null)
      }
      toast.success(`${fullName(occupant)}: ${DECISION_LABEL[dec].toLowerCase()}`)
      // Add to recent reviews
      setReviews((prev) => [{
        ...data,
        occupants: { first_name: occupant.first_name, last_name: occupant.last_name },
      }, ...prev.slice(0, 19)])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
    } finally {
      setSaving(null)
    }
  }

  const current = queue.find((o) => o.id === expanded) ?? null
  const docs = current && Array.isArray(current.occupant_documents) ? current.occupant_documents : []
  const shownDoc = current ? docs.find((d) => d.id === docId[current.id]) ?? docs[0] : undefined

  const recent = (
    <Card>
      <CardHeader>
        <CardTitle>Recent decisions</CardTitle>
      </CardHeader>
      <CardContent flush={reviews.length > 0} className={reviews.length ? 'pb-1' : undefined}>
        {reviews.length === 0 ? (
          <p className="text-sm text-text-tertiary">Decisions you make show here.</p>
        ) : (
          <ul role="list" className="divide-y divide-border-muted border-t border-border-muted">
            {reviews.map((r) => (
              <li key={r.id} className="flex items-start justify-between gap-3 px-4 py-3 sm:px-5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-text-primary">{r.occupants ? fullName(r.occupants) : 'Unknown'}</p>
                  {r.notes && <p className="mt-0.5 line-clamp-2 text-[13px] text-text-secondary">{r.notes}</p>}
                  <p className="mt-0.5 text-[13px] text-text-tertiary">{formatDate(r.created_at)}</p>
                </div>
                <Badge tone={DECISION_TONE[r.decision] ?? 'neutral'} dot className="shrink-0">{DECISION_LABEL[r.decision] ?? r.decision}</Badge>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )

  if (queue.length === 0) {
    return (
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card>
          <EmptyState
            icon={<ShieldCheck />}
            title="No IDs waiting"
            description="When an occupant uploads an ID card or passport, it shows here for you to check."
            action={<Button asChild variant="secondary"><Link href="/occupants">Back to occupants</Link></Button>}
          />
        </Card>
        {recent}
      </div>
    )
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Waiting</CardTitle>
            <CardDescription>{queue.length} {queue.length === 1 ? 'person' : 'people'} with documents to check</CardDescription>
          </CardHeader>
          <CardContent flush className="pb-1">
            <ul role="list" className="divide-y divide-border-muted border-t border-border-muted">
              {queue.map((occ) => {
                const list = Array.isArray(occ.occupant_documents) ? occ.occupant_documents : []
                const latest = list.map((d) => d.created_at).sort().at(-1)
                const on = occ.id === expanded
                return (
                  <li key={occ.id}>
                    <button
                      type="button"
                      onClick={() => { setExpanded(occ.id); setError(null) }}
                      aria-current={on ? 'true' : undefined}
                      className={cn(
                        'flex min-h-16 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors duration-fast sm:px-5',
                        on ? 'bg-brand-subtle/70' : 'hover:bg-surface-raised',
                      )}
                    >
                      <Avatar name={fullName(occ)} src={occ.photo_url} size="lg" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-text-primary">{fullName(occ)}</span>
                        <span className="mt-0.5 block truncate text-[13px] text-text-tertiary">
                          {list.length} {list.length === 1 ? 'document' : 'documents'}{latest ? ` · ${formatDate(latest)}` : ''}
                        </span>
                      </span>
                      {occ.id_rejection_notes && <Badge tone="warning">Resubmitted</Badge>}
                    </button>
                  </li>
                )
              })}
            </ul>
          </CardContent>
        </Card>
        <div className="hidden lg:block">{recent}</div>
      </div>

      {current && (
        <Card className="min-w-0 self-start">
          <CardHeader
            actions={
              <Button asChild variant="link" size="sm">
                <Link href={`/occupants/${current.id}`}>View profile</Link>
              </Button>
            }
          >
            <CardTitle as="h2">{fullName(current)}</CardTitle>
            <CardDescription>
              {[current.phone ?? current.email, current.student_id ? `Student ID ${current.student_id}` : null].filter(Boolean).join(' · ')}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            {current.id_rejection_notes && (
              <Alert tone="warning" title="Sent back before">{current.id_rejection_notes}</Alert>
            )}

            {docs.length > 1 && (
              <div role="tablist" aria-label="Documents" className="flex flex-wrap gap-2">
                {docs.map((d) => {
                  const on = d.id === shownDoc?.id
                  return (
                    <button
                      key={d.id}
                      type="button"
                      role="tab"
                      aria-selected={on}
                      onClick={() => setDocId((prev) => ({ ...prev, [current.id]: d.id }))}
                      className={cn(
                        'inline-flex h-10 items-center gap-2 rounded-md border px-3 text-[13px] font-medium transition-colors md:h-8',
                        on ? 'border-brand bg-brand-subtle text-text-primary' : 'border-border bg-surface text-text-secondary hover:text-text-primary',
                      )}
                    >
                      <FileText className="size-4" aria-hidden="true" />
                      {docTypeLabel(d.document_type)}
                    </button>
                  )
                })}
              </div>
            )}

            <div className="flex flex-col gap-2">
              <DocPreview doc={shownDoc} />
              {shownDoc && (
                <p className="text-[13px] text-text-tertiary">
                  {docTypeLabel(shownDoc.document_type)} · uploaded {formatDate(shownDoc.created_at)}
                </p>
              )}
            </div>

            <div className="rounded-lg bg-surface-raised px-4 py-3 text-[13px] text-text-secondary">
              <p className="font-medium text-text-primary">Before you approve, check that</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                <li>the name matches {fullName(current)}</li>
                <li>the photo is clear and the card isn’t expired</li>
                <li>the ID number is readable</li>
              </ul>
            </div>

            <RadioGroup
              name={`decision-${current.id}`}
              legend="Decision"
              layout="cards"
              columns={3}
              value={decision[current.id] ?? ''}
              onValueChange={(v) => setDecision((prev) => ({ ...prev, [current.id]: v }))}
            >
              <RadioCard value="approved" label="Approve" description="ID is valid" />
              <RadioCard value="needs_resubmission" label="Ask again" description="Unclear or expired" />
              <RadioCard value="rejected" label="Reject" description="Not a valid ID" />
            </RadioGroup>

            <Field label="Note to the occupant" optional help="Shown to them when you reject or ask again.">
              <Textarea
                value={notes[current.id] ?? ''}
                onChange={(e) => setNotes((prev) => ({ ...prev, [current.id]: e.target.value }))}
                rows={2}
                placeholder="e.g. The photo is blurred. Please upload it again in good light."
              />
            </Field>

            {error && <Alert tone="danger">{error}</Alert>}

            <div className="flex flex-col-reverse gap-2 border-t border-border-muted pt-4 sm:flex-row sm:justify-end">
              <Button
                variant={decision[current.id] === 'rejected' ? 'danger' : 'primary'}
                onClick={() => submit(current)}
                loading={saving === current.id}
                disabled={!decision[current.id]}
              >
                {SUBMIT_LABEL[decision[current.id]] ?? 'Choose a decision'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="lg:hidden">{recent}</div>
    </div>
  )
}

