import Link from 'next/link'
import { Money } from '@/components/ui/money'
import { StatStrip, Stat } from '@/components/ui/stat'
import { TableCard, Table, THead, TBody, TFoot, TR, TH, TD } from '@/components/ui/table'
import { EmptyState } from '@/components/ui/feedback'
import { Users } from 'lucide-react'

/** One employee's line on a payroll run. Amounts in pesewas. */
export interface PayrollLine {
  key: string
  name: string
  subtitle?: string | null
  href?: string | null
  basic: number
  allowances: number
  gross: number
  ssnit_employee: number
  paye: number
  other: number
  net: number
  ssnit_employer: number
}

export interface PayrollTotals {
  basic: number
  allowances: number
  gross: number
  ssnit_employee: number
  paye: number
  other: number
  deductions: number
  net: number
  ssnit_employer: number
}

export function sumPayrollLines(lines: PayrollLine[]): PayrollTotals {
  const t = lines.reduce(
    (a, l) => ({
      basic: a.basic + l.basic,
      allowances: a.allowances + l.allowances,
      gross: a.gross + l.gross,
      ssnit_employee: a.ssnit_employee + l.ssnit_employee,
      paye: a.paye + l.paye,
      other: a.other + l.other,
      net: a.net + l.net,
      ssnit_employer: a.ssnit_employer + l.ssnit_employer,
    }),
    { basic: 0, allowances: 0, gross: 0, ssnit_employee: 0, paye: 0, other: 0, net: 0, ssnit_employer: 0 },
  )
  return { ...t, deductions: t.ssnit_employee + t.paye + t.other }
}

/** Four headline figures for a run. Deductions stay neutral — they are not a loss. */
export function PayrollRunSummary({ totals, people }: { totals: PayrollTotals; people: number }) {
  return (
    <StatStrip columns={4} className="mb-6">
      <Stat label="Gross pay" value={<Money value={totals.gross} />} hint={`${people} ${people === 1 ? 'person' : 'people'}`} />
      <Stat label="Deductions" value={<Money value={totals.deductions} />} hint="SSNIT, PAYE and other" />
      <Stat label="Take-home pay" value={<Money value={totals.net} />} hint="Paid to staff" />
      <Stat label="Cost to you" value={<Money value={totals.gross + totals.ssnit_employer} />} hint="Gross plus employer SSNIT" />
    </StatStrip>
  )
}

const dash = <span className="text-text-tertiary">—</span>
const amt = (v: number, negative?: boolean) =>
  v === 0 ? dash : <Money value={negative ? -v : v} />

/**
 * Employee-by-employee table with a totals footer and a phone layout.
 * Basic and allowances fold into gross (with a hint) so it fits ~900 px;
 * the full breakdown is in the payslips and the CSV export.
 */
export function PayrollRunTable({ lines, totals, caption = 'Payroll lines' }: { lines: PayrollLine[]; totals: PayrollTotals; caption?: string }) {
  if (lines.length === 0) {
    return (
      <TableCard>
        <EmptyState icon={<Users />} title="No one on this run" description="Only active staff with a basic salary are added when payroll runs." />
      </TableCard>
    )
  }

  const showOther = totals.other > 0
  const grossCell = (gross: number, allowances: number) => (
    <>
      <Money value={gross} />
      {allowances > 0 && (
        <span className="block text-xs text-text-tertiary">incl. <Money value={allowances} /> allowances</span>
      )}
    </>
  )

  return (
    <TableCard>
      <div className="hidden md:block">
        <Table caption={caption}>
          <THead>
            <TR>
              <TH>Staff</TH>
              <TH align="right">Gross pay</TH>
              <TH align="right">SSNIT 5.5%</TH>
              <TH align="right">PAYE</TH>
              {showOther && <TH align="right">Other</TH>}
              <TH align="right">Take-home</TH>
              <TH align="right" className="hidden xl:table-cell">Employer SSNIT 13%</TH>
            </TR>
          </THead>
          <TBody>
            {lines.map(l => (
              <TR key={l.key}>
                <TD>
                  {l.href ? (
                    <Link href={l.href} className="whitespace-nowrap font-medium text-text-primary underline-offset-4 hover:underline">{l.name}</Link>
                  ) : (
                    <span className="whitespace-nowrap font-medium text-text-primary">{l.name}</span>
                  )}
                  {l.subtitle && <p className="whitespace-nowrap text-xs text-text-tertiary">{l.subtitle}</p>}
                </TD>
                <TD align="right" numeric className="whitespace-nowrap">{grossCell(l.gross, l.allowances)}</TD>
                <TD align="right" numeric muted className="whitespace-nowrap">{amt(l.ssnit_employee, true)}</TD>
                <TD align="right" numeric muted className="whitespace-nowrap">{amt(l.paye, true)}</TD>
                {showOther && <TD align="right" numeric muted className="whitespace-nowrap">{amt(l.other, true)}</TD>}
                <TD align="right" numeric className="whitespace-nowrap"><Money value={l.net} className="font-semibold text-text-primary" /></TD>
                <TD align="right" numeric muted className="hidden whitespace-nowrap xl:table-cell">{amt(l.ssnit_employer)}</TD>
              </TR>
            ))}
          </TBody>
          <TFoot>
            <TR>
              <TD>Totals</TD>
              <TD align="right" numeric className="whitespace-nowrap">{grossCell(totals.gross, totals.allowances)}</TD>
              <TD align="right" numeric className="whitespace-nowrap"><Money value={-totals.ssnit_employee} /></TD>
              <TD align="right" numeric className="whitespace-nowrap"><Money value={-totals.paye} /></TD>
              {showOther && <TD align="right" numeric className="whitespace-nowrap"><Money value={-totals.other} /></TD>}
              <TD align="right" numeric className="whitespace-nowrap"><Money value={totals.net} /></TD>
              <TD align="right" numeric className="hidden whitespace-nowrap xl:table-cell"><Money value={totals.ssnit_employer} /></TD>
            </TR>
          </TFoot>
        </Table>
      </div>

      <ul role="list" className="divide-y divide-border-muted md:hidden">
        {lines.map(l => {
          const inner = (
            <>
              <span className="flex items-baseline justify-between gap-3">
                <span className="truncate text-[15px] font-medium text-text-primary">{l.name}</span>
                <Money value={l.net} className="shrink-0 text-[15px] font-semibold text-text-primary" />
              </span>
              <span className="mt-0.5 flex items-baseline justify-between gap-3 text-[13px] text-text-tertiary">
                <span className="truncate">{l.subtitle ?? 'Take-home'}</span>
                <span className="num shrink-0">Gross <Money value={l.gross} /></span>
              </span>
              <span className="mt-0.5 block text-[13px] text-text-tertiary">
                SSNIT <Money value={-l.ssnit_employee} /> · PAYE <Money value={-l.paye} />{l.other > 0 && <> · Other <Money value={-l.other} /></>}
              </span>
            </>
          )
          return (
            <li key={l.key}>
              {l.href ? <Link href={l.href} className="block px-4 py-3">{inner}</Link> : <div className="px-4 py-3">{inner}</div>}
            </li>
          )
        })}
      </ul>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 border-t border-border bg-surface-raised px-4 py-3 text-sm md:hidden">
        <dt className="text-text-secondary">Gross</dt><dd className="text-right"><Money value={totals.gross} /></dd>
        <dt className="text-text-secondary">Deductions</dt><dd className="text-right"><Money value={-totals.deductions} /></dd>
        <dt className="font-semibold text-text-primary">Take-home</dt><dd className="text-right font-semibold"><Money value={totals.net} /></dd>
        <dt className="text-text-secondary">Employer SSNIT</dt><dd className="text-right"><Money value={totals.ssnit_employer} /></dd>
      </dl>
    </TableCard>
  )
}
