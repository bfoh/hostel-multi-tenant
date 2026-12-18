import { SectionNav } from '@/components/ui/section-nav'
import { ACCOUNTING_NAV } from '@/components/accounting/sub-nav'

/*
 * Accounting sections. The rail only shows from 1280 px: below that the
 * black sidebar plus a rail left too little room for ledgers, so phones,
 * tablets and small laptops get the "Jump to" select instead.
 * SectionNav renders <div lg:hidden>(select) + <nav hidden lg:block>(rail)
 * as siblings; the wrappers below pick one of them per breakpoint.
 * The rail sticks at top-8: #app-scroll starts under the header and the
 * page has 32 px top padding, so it never jumps between short and long pages.
 */
export default function AccountingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto grid w-full max-w-page grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[200px_minmax(0,1fr)] xl:gap-8">
      <div className="max-w-sm xl:hidden [&>div]:!block [&>nav]:!hidden">
        <SectionNav groups={ACCOUNTING_NAV} aria-label="Accounting" />
      </div>
      <div className="hidden xl:sticky xl:top-8 xl:block xl:max-h-[calc(100dvh-var(--header-h)-4rem)] xl:self-start xl:overflow-y-auto">
        <SectionNav groups={ACCOUNTING_NAV} aria-label="Accounting" />
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  )
}
