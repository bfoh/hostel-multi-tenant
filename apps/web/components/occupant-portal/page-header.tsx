import * as React from 'react'
import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Page header for every resident-portal screen.
 *   Root screens:   <PortalPageHeader title="Payments" description="…" actions={…} />
 *   Detail screens: <PortalPageHeader back={{ href: '/occupant-portal/invoices', label: 'Receipts' }} title="INV-0912" />
 * One H1 per screen, Inter semibold (the property leads, not our display face).
 */
export function PortalPageHeader({
  title,
  description,
  back,
  actions,
  meta,
  className,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  back?: { href: string; label: string }
  actions?: React.ReactNode
  /** A badge or small line under the title */
  meta?: React.ReactNode
  className?: string
}) {
  return (
    <header className={cn('mb-5 lg:mb-6', className)}>
      {back && (
        <Link
          href={back.href}
          className="-ml-2 mb-1 inline-flex min-h-[44px] items-center gap-0.5 rounded-md pl-1 pr-2 text-[15px] font-medium text-prop-text"
        >
          <ChevronLeft className="size-5" aria-hidden="true" />
          {back.label}
        </Link>
      )}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-sans text-[22px] font-semibold leading-7 tracking-[-0.01em] text-text-primary lg:text-2xl">
            {title}
          </h1>
          {description && <p className="mt-1 text-sm text-text-secondary">{description}</p>}
          {meta && <div className="mt-2 flex flex-wrap items-center gap-2">{meta}</div>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
    </header>
  )
}

/** A section heading inside a portal page (sentence case, quiet). */
export function PortalSection({
  title,
  action,
  children,
  className,
  id,
}: {
  id?: string
  title?: React.ReactNode
  action?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <section id={id} className={cn('scroll-mt-20 space-y-2', className)}>
      {(title || action) && (
        <div className="flex min-h-6 items-center justify-between gap-3">
          {title && <h2 className="font-sans text-[13px] font-semibold text-text-secondary">{title}</h2>}
          {action && <div className="-my-2.5 text-[13px]">{action}</div>}
        </div>
      )}
      {children}
    </section>
  )
}

/** The bordered list every portal list uses (rows are 16 px from the edge). */
export const portalListCls = 'divide-y divide-border-muted overflow-hidden rounded-lg border border-border bg-surface'

/** A "See all"-style link in a section header, with a 44 px tap area. */
export const sectionLinkCls = '-mx-2 inline-flex min-h-11 items-center px-2 font-medium text-prop-text underline-offset-4 hover:underline'

/** Plain-language names for payment methods (never show raw keys like "momo"). */
export function paymentMethodLabel(method: string | null | undefined): string {
  switch ((method ?? '').toLowerCase()) {
    case 'momo':
    case 'mobile_money':    return 'Mobile money'
    case 'momo_mtn':        return 'MTN Mobile Money'
    case 'momo_vodafone':   return 'Vodafone Cash'
    case 'momo_airteltigo': return 'AirtelTigo Money'
    case 'card':          return 'Card'
    case 'cash':          return 'Cash'
    case 'bank_transfer': return 'Bank transfer'
    case 'bank_draft':    return 'Bank draft'
    case 'bank':          return 'Bank'
    case 'paystack':      return 'Online payment'
    case 'online':        return 'Online payment'
    case 'cheque':        return 'Cheque'
    case '':              return 'Payment'
    default:              return method!.replace(/[_-]+/g, ' ').replace(/^\w/, (c) => c.toUpperCase())
  }
}
