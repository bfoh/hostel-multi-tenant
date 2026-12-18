import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { getMaintenanceById, getContractors } from '@/lib/data/maintenance'
import { getThread } from '@/lib/maintenance/messages'
import { formatDate, formatDateTime } from '@/lib/format'
import { MaintenanceEditPanel } from '@/components/maintenance/maintenance-edit-panel'
import { ConversationView } from '@/components/maintenance/conversation-view'
import { PageHeader } from '@/components/ui/page-header'
import { PriorityIndicator, StatusBadge } from '@/components/ui/badge'
import { mrDisplayStatus } from '@/components/maintenance/status-word'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { DescriptionList } from '@/components/ui/description-list'
import { Money } from '@/components/ui/money'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Work order' }

const CATEGORY_LABELS: Record<string, string> = {
  plumbing:     'Plumbing',
  electrical:   'Electrical',
  hvac:         'Air conditioning and ventilation',
  structural:   'Structural',
  furniture:    'Furniture',
  appliance:    'Appliance',
  cleaning:     'Cleaning',
  pest_control: 'Pest control',
  security:     'Security',
  other:        'Other',
}

export default async function MaintenanceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const [req, contractors] = await Promise.all([
    getMaintenanceById(id),
    getContractors(),
  ])

  if (!req) notFound()

  const thread = await getThread(req.id, req.tenant_id)

  const room       = Array.isArray(req.room)       ? req.room[0]       : req.room
  const contractor = Array.isArray(req.contractor) ? req.contractor[0] : req.contractor
  const roomLabel  = room
    ? `Room ${room.room_number}${room.block && !String(room.room_number).startsWith(room.block) ? `, Block ${room.block}` : ''}`
    : 'Common area'
  const category   = CATEGORY_LABELS[req.category] ?? req.category ?? 'Other'
  const overBy     = req.actual_cost != null && req.estimated_cost != null ? req.actual_cost - req.estimated_cost : null

  // Every step shows, so the card reads as progress: done steps get a time,
  // the rest stay hollow with "Not yet".
  const timeline = [
    { label: 'Reported', date: req.created_at as string | null },
    { label: 'Contractor assigned', date: req.assigned_at as string | null },
    { label: 'Completed', date: req.resolved_at as string | null },
  ]

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Maintenance', href: '/maintenance' }, { label: req.ref_number }]}
        title={<span className="[text-wrap:balance]">{req.title}</span>}
        meta={
          <>
            <StatusBadge status={mrDisplayStatus(req.status)} size="md" />
            <PriorityIndicator level={req.priority} />
          </>
        }
        description={
          <>
            <span className="font-mono text-[13px]">{req.ref_number}</span> · {roomLabel} · {category} · Reported {formatDate(req.created_at)}
          </>
        }
      />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-6">
          {req.description && req.description.trim() !== `${req.title}.` && req.description.trim() !== req.title && (
            <Card>
              <CardHeader><CardTitle as="h2">What was reported</CardTitle></CardHeader>
              <CardContent>
                <p className="whitespace-pre-line text-sm leading-6 text-text-primary">{req.description}</p>
              </CardContent>
            </Card>
          )}

          <ConversationView
            requestId={req.id}
            tenantId={req.tenant_id}
            initialThread={thread}
            initialStatus={req.status}
          />
        </div>

        <aside className="flex min-w-0 flex-col gap-4" aria-label="Work order details">
          {/* Read-only facts the form below doesn't hold, plus progress. */}
          <Card>
            <CardHeader><CardTitle as="h2">Summary</CardTitle></CardHeader>
            <CardContent className="flex flex-col gap-5">
              <DescriptionList
                items={[
                  { label: 'Where', value: roomLabel },
                  { label: 'Category', value: category },
                  { label: 'Estimate', value: req.estimated_cost != null ? <Money value={req.estimated_cost} /> : <span className="text-text-tertiary">None</span> },
                  ...(overBy != null && overBy !== 0
                    ? [{
                        label: 'Against estimate',
                        value: (
                          <span className={cn('font-medium', overBy > 0 ? 'text-danger' : 'text-success')}>
                            <Money value={Math.abs(overBy)} /> {overBy > 0 ? 'over' : 'under'}
                          </span>
                        ),
                      }]
                    : []),
                  ...(contractor?.phone
                    ? [{
                        label: 'Contractor phone',
                        value: <a href={`tel:${contractor.phone}`} className="font-medium text-brand-text underline-offset-4 hover:underline">{contractor.phone}</a>,
                      }]
                    : []),
                ]}
              />

              <div className="border-t border-border pt-4">
                <h3 className="mb-3 text-[13px] font-medium text-text-secondary">Progress</h3>
                <ol className="flex flex-col">
                  {timeline.map((t, i) => {
                    const last = i === timeline.length - 1
                    return (
                      <li key={t.label} className="relative flex gap-3 pb-4 last:pb-0">
                        {!last && <span className="absolute left-[4px] top-3 h-full w-px bg-border" aria-hidden="true" />}
                        <span
                          className={cn(
                            'relative mt-1 size-[9px] shrink-0 rounded-full',
                            t.date ? 'bg-brand' : 'border border-border-strong bg-surface',
                          )}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className={cn('text-sm leading-5', t.date ? 'font-medium text-text-primary' : 'text-text-tertiary')}>{t.label}</p>
                          <p className="text-[13px] leading-[18px] text-text-tertiary">{t.date ? formatDateTime(t.date) : 'Not yet'}</p>
                        </div>
                      </li>
                    )
                  })}
                </ol>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle as="h2">Update</CardTitle></CardHeader>
            <CardContent>
              <MaintenanceEditPanel
                requestId={id}
                currentStatus={req.status}
                currentPriority={req.priority}
                currentContractorId={req.contractor_id}
                currentActualCost={req.actual_cost}
                currentNotes={req.notes}
                currentScheduled={req.scheduled_date}
                contractors={contractors}
              />
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  )
}
