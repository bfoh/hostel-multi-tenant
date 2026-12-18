import * as React from 'react'
import Link from 'next/link'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { RegisterCrumbs } from './header-crumbs'
import { PageHeaderSlot } from './page-header-slot'

/**
 * PageHeader — title, context and the page's main actions.
 *
 *   <PageHeader
 *     breadcrumbs={[{ label: 'Bookings', href: '/bookings' }, { label: 'BK-1042' }]}
 *     title="Ama Owusu"
 *     description="Room 12 · 3 nights"
 *     meta={<StatusBadge status="confirmed" />}
 *     actions={<><Button variant="secondary">Edit</Button><Button>Check in</Button></>}
 *   />
 *
 * Title: Lexend 24/32 (20/28 on phones). One breadcrumb system: inside the
 * app shell the trail shows in the top bar on desktop, in the page on
 * tablets, and as a "‹ Parent" back link on phones. Actions wrap under the title;
 * pass `mobileActions` to show a shorter set there.
 * `toolbar` renders below (tabs, filters) inside the same header block.
 */
export interface Crumb {
  label: React.ReactNode
  href?: string
}

export function Breadcrumbs({ items, className }: { items: Crumb[]; className?: string }) {
  if (!items.length) return null
  const parent = [...items].reverse().find((c) => c.href)
  return (
    <>
      {/* Inside the app shell the top bar shows this trail from 1024 px, so hide it here then */}
      <nav aria-label="Breadcrumb" className={cn('hidden min-w-0 sm:block lg:[[data-app-shell]_&]:hidden', className)}>
        <ol className="flex min-w-0 items-center gap-1 text-[13px] text-text-tertiary">
          {items.map((c, i) => {
            const last = i === items.length - 1
            return (
              <li key={i} className="flex min-w-0 items-center gap-1">
                {c.href && !last ? (
                  <Link href={c.href} className="truncate rounded-sm hover:text-text-primary hover:underline underline-offset-4">
                    {c.label}
                  </Link>
                ) : (
                  <span aria-current={last ? 'page' : undefined} className={cn('truncate', last && 'text-text-secondary')}>
                    {c.label}
                  </span>
                )}
                {!last && <ChevronRight className="size-3.5 shrink-0 text-text-placeholder" aria-hidden="true" />}
              </li>
            )
          })}
        </ol>
      </nav>
      {parent?.href && (
        <Link
          href={parent.href}
          className={cn('-ml-1 inline-flex min-h-[44px] items-center gap-0.5 rounded-md pr-2 text-sm font-medium text-text-secondary sm:hidden', className)}
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
          {parent.label}
        </Link>
      )}
    </>
  )
}

export function PageHeader({
  title,
  description,
  breadcrumbs,
  meta,
  actions,
  mobileActions,
  toolbar,
  className,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  breadcrumbs?: Crumb[]
  /** Badges or small facts beside the title */
  meta?: React.ReactNode
  actions?: React.ReactNode
  /** Replaces `actions` on phones (e.g. one primary button) */
  mobileActions?: React.ReactNode
  /** Tabs, segmented control or filter bar under the title */
  toolbar?: React.ReactNode
  className?: string
}) {
  return (
    <header className={cn('mb-6 flex flex-col gap-4', className)}>
      {breadcrumbs && breadcrumbs.length > 0 && (
        <>
          <RegisterCrumbs items={breadcrumbs} />
          <Breadcrumbs items={breadcrumbs} className="-mb-2" />
        </>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="font-display text-xl font-semibold leading-7 tracking-[-0.015em] text-text-primary sm:text-2xl sm:leading-8 sm:tracking-[-0.02em]">
              {title}
            </h1>
            {meta && <div className="flex flex-wrap items-center gap-2">{meta}</div>}
          </div>
          {description && <p className="mt-1 max-w-[70ch] text-sm text-text-secondary">{description}</p>}
          {/* e.g. the settings "Jump to" select on phones, under the title rather than above it */}
          <div className="mt-3 empty:hidden max-lg:max-w-sm lg:hidden">
            <PageHeaderSlot />
          </div>
        </div>
        {(actions || mobileActions) && (
          <>
            <div className={cn('flex flex-wrap items-center gap-2 sm:shrink-0 sm:justify-end', mobileActions && 'hidden sm:flex')}>{actions}</div>
            {mobileActions && <div className="flex flex-wrap items-center gap-2 sm:hidden">{mobileActions}</div>}
          </>
        )}
      </div>
      {toolbar}
    </header>
  )
}

/** Heading for a section inside a page: 16/24 semibold with optional actions. */
export function SectionHeader({
  title,
  description,
  actions,
  as: Tag = 'h2',
  className,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  actions?: React.ReactNode
  as?: 'h2' | 'h3'
  className?: string
}) {
  return (
    <div className={cn('mb-3 flex items-baseline justify-between gap-4', className)}>
      <div className="min-w-0">
        <Tag className="font-sans text-base font-semibold leading-6 text-text-primary">{title}</Tag>
        {description && <p className="mt-0.5 text-[13px] text-text-tertiary">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  )
}
