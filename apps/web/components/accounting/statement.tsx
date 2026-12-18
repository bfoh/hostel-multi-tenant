import * as React from 'react'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import { Money } from '@/components/ui/money'
import { formatPercent } from '@/lib/format'

/**
 * Financial statement layout shared by profit and loss, balance sheet,
 * cash flow, trial balance and custom reports. Server-safe.
 *
 *   <Statement caption="Profit and loss" columns={['Amount', '% of revenue']}>
 *     <StatementSection title="Revenue" />
 *     <StatementLine code="4000" name="Room revenue" values={[479400]} share={83.4} />
 *     <StatementSubtotal label="Total revenue" values={[574600]} />
 *     <StatementTotal label="Net profit" values={[264340]} />
 *   </Statement>
 *
 * Reads like a printed statement: account code in tertiary 12 px before
 * the name, amounts right-aligned with even digits, subtotals with a rule,
 * the bottom line in bold. No colour per row; only a negative bottom line
 * turns red (with its minus sign).
 */

export function Statement({
  caption,
  columns,
  showShare,
  className,
  children,
}: {
  caption: string
  /** Amount column headings, left to right */
  columns: string[]
  /** Adds a muted "% of" column on ≥640 px */
  showShare?: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={cn('overflow-x-auto', className)}>
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-border">
            <th scope="col" className="h-9 bg-surface-raised px-4 text-left text-xs font-medium text-text-secondary sm:px-5">
              Account
            </th>
            {columns.map((c) => (
              <th key={c} scope="col" className="h-9 whitespace-nowrap bg-surface-raised px-3 text-right text-xs font-medium text-text-secondary last:pr-4 sm:last:pr-5">
                {c}
              </th>
            ))}
            {showShare && (
              <th scope="col" className="hidden h-9 w-24 whitespace-nowrap bg-surface-raised px-3 pr-4 text-right text-xs font-medium text-text-secondary sm:table-cell sm:pr-5">
                {showShare}
              </th>
            )}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

/** Section heading row ("Revenue", "Current assets"). */
export function StatementSection({ title, span, note }: { title: React.ReactNode; span: number; note?: React.ReactNode }) {
  return (
    <tr>
      <th
        scope="colgroup"
        colSpan={span}
        className="px-4 pb-1.5 pt-5 text-left text-[13px] font-semibold text-text-primary sm:px-5"
      >
        {title}
        {note && <span className="ml-2 font-normal text-text-tertiary">{note}</span>}
      </th>
    </tr>
  )
}

export function StatementLine({
  code,
  name,
  values,
  share,
  showShare,
  href,
  indent = true,
  muted,
}: {
  code?: string | null
  name: React.ReactNode
  values: (number | null | React.ReactNode)[]
  share?: number | null
  showShare?: boolean
  href?: string
  indent?: boolean
  muted?: boolean
}) {
  // Code and name sit in two grid columns so a wrapped name lines up under the name, not under the code.
  const label = (
    <span className={cn('grid items-baseline gap-x-2', code ? 'grid-cols-[3rem_minmax(0,1fr)]' : 'grid-cols-[minmax(0,1fr)]')}>
      {code && <span className="num text-xs text-text-tertiary">{code}</span>}
      <span className={muted ? 'text-text-secondary' : 'text-text-primary'}>{name}</span>
    </span>
  )
  return (
    <tr className="border-b border-border-muted last:border-0 hover:bg-surface-raised/60">
      <td className={cn('py-2.5 pr-3 align-middle', indent ? 'pl-6 sm:pl-8' : 'pl-4 sm:pl-5')}>
        {href ? (
          <Link href={href} className="block rounded-sm hover:underline underline-offset-4">
            {label}
          </Link>
        ) : (
          label
        )}
      </td>
      {values.map((v, i) => (
        <td key={i} className="num whitespace-nowrap px-3 py-2.5 text-right align-middle text-text-primary last:pr-4 sm:last:pr-5">
          {typeof v === 'number' ? <Money value={v} /> : v ?? <span className="text-text-placeholder">—</span>}
        </td>
      ))}
      {showShare && (
        <td className="num hidden whitespace-nowrap px-3 py-2.5 pr-4 text-right align-middle text-[13px] text-text-tertiary sm:table-cell sm:pr-5">
          {share == null ? '—' : formatPercent(share, 1)}
        </td>
      )}
    </tr>
  )
}

/** Section total: a rule above, medium weight. */
export function StatementSubtotal({
  label,
  values,
  showShare,
}: {
  label: React.ReactNode
  values: (number | React.ReactNode)[]
  showShare?: boolean
}) {
  return (
    <tr className="border-t border-border">
      <td className="py-2.5 pl-4 pr-3 font-medium text-text-primary sm:pl-5">{label}</td>
      {values.map((v, i) => (
        <td key={i} className="num whitespace-nowrap px-3 py-2.5 text-right font-semibold text-text-primary last:pr-4 sm:last:pr-5">
          {typeof v === 'number' ? <Money value={v} /> : v}
        </td>
      ))}
      {showShare && <td className="hidden sm:table-cell" />}
    </tr>
  )
}

/** Bottom line: double rule, bold; red only when negative. */
export function StatementTotal({
  label,
  values,
  showShare,
  hint,
}: {
  label: React.ReactNode
  values: number[]
  showShare?: boolean
  hint?: React.ReactNode
}) {
  return (
    <tr className="border-t-[3px] border-double border-border-strong bg-surface-raised">
      <td className="py-3.5 pl-4 pr-3 sm:pl-5">
        <span className="font-semibold text-text-primary">{label}</span>
        {hint && <span className="mt-0.5 block text-[13px] text-text-tertiary">{hint}</span>}
      </td>
      {values.map((v, i) => (
        <td key={i} className="whitespace-nowrap px-3 py-3.5 text-right text-base font-semibold text-text-primary last:pr-4 sm:last:pr-5">
          <Money value={v} tone="auto" />
        </td>
      ))}
      {showShare && <td className="hidden sm:table-cell" />}
    </tr>
  )
}

/** Plain empty row inside a section. */
export function StatementEmpty({ span, children }: { span: number; children: React.ReactNode }) {
  return (
    <tr className="border-b border-border-muted">
      <td colSpan={span} className="py-2.5 pl-6 pr-4 text-[13px] text-text-tertiary sm:pl-8">
        {children}
      </td>
    </tr>
  )
}
