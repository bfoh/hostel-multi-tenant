import type { Metadata } from 'next'
import { createAdminClient } from '@/lib/supabase/admin'
import { getOccupantSession } from '@/lib/auth/occupant-session'
import { redirect } from 'next/navigation'
import { Bell, Pin } from 'lucide-react'
import { PortalPageHeader, PortalSection } from '@/components/occupant-portal/page-header'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/feedback'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Notices · My Portal' }

const CATEGORY: Record<string, { label: string; variant: 'danger' | 'outline' }> = {
  urgent:      { label: 'Urgent',      variant: 'danger'  },
  payment:     { label: 'Payment',     variant: 'outline' },
  maintenance: { label: 'Maintenance', variant: 'outline'    },
  event:       { label: 'Event',       variant: 'outline' },
  general:     { label: 'General',     variant: 'outline' },
}

export default async function NoticesPage() {
  const session = await getOccupantSession()
  if (!session) redirect('/occupant-portal')

  const { tenantId } = session
  const admin = createAdminClient()

  const { data: noticesRaw } = await admin
    .from('notices')
    .select('id, title, category, body, is_pinned, published_at, expires_at')
    .eq('tenant_id', tenantId)
    .lte('published_at', new Date().toISOString())
    .or(`expires_at.is.null,expires_at.gte.${new Date().toISOString()}`)
    .order('is_pinned', { ascending: false })
    .order('published_at', { ascending: false })
    .limit(50)

  const notices = (noticesRaw ?? []) as any[]
  const pinned  = notices.filter(n => n.is_pinned)
  const rest    = notices.filter(n => !n.is_pinned)

  return (
    <div className="space-y-6">
      <PortalPageHeader
        title="Notices"
        description={notices.length > 0 ? `${notices.length} current notice${notices.length !== 1 ? 's' : ''} from the property` : 'Announcements from the property'}
        className="mb-0"
      />

      {notices.length === 0 && (
        <section className="rounded-xl border border-border bg-surface">
          <EmptyState icon={<Bell />} title="No notices right now" description="Announcements from the property will show here." />
        </section>
      )}

      {pinned.length > 0 && (
        <PortalSection title={<span className="inline-flex items-center gap-1.5"><Pin className="size-3.5" aria-hidden="true" />Pinned</span>}>
          <div className="space-y-3">
            {pinned.map(n => <NoticeCard key={n.id} notice={n} />)}
          </div>
        </PortalSection>
      )}

      {rest.length > 0 && (
        <PortalSection title={pinned.length > 0 ? 'Latest' : undefined}>
          <div className="space-y-3">
            {rest.map(n => <NoticeCard key={n.id} notice={n} />)}
          </div>
        </PortalSection>
      )}
    </div>
  )
}

function NoticeCard({ notice }: { notice: any }) {
  const cat = CATEGORY[notice.category] ?? CATEGORY.general
  const urgent = notice.category === 'urgent'

  return (
    <article className={cn('rounded-xl border bg-surface p-4', urgent ? 'border-danger-border' : 'border-border')}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-text-tertiary">
        <Badge variant={urgent ? 'danger' : 'outline'}>{cat.label}</Badge>
        <span>{formatDate(notice.published_at)}</span>
        {/* Pinned notices sit under their own "Pinned" heading, so no repeat here. */}
      </div>
      <h2 className="mt-2 font-sans text-base font-semibold leading-6 text-text-primary">{notice.title}</h2>
      {notice.body && (
        <p className="mt-1.5 whitespace-pre-line text-[15px] leading-6 text-text-secondary">{notice.body}</p>
      )}
      {notice.expires_at && (
        <p className="mt-3 text-[13px] text-text-tertiary">Until {formatDate(notice.expires_at)}</p>
      )}
    </article>
  )
}
