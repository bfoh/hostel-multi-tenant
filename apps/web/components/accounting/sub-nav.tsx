import type { SectionNavGroup } from '@/components/ui/section-nav'

/**
 * Accounting sections, grouped by the job the owner is doing.
 * Rendered by app/(tenant)/accounting/layout.tsx as a left rail on
 * desktop and a "Jump to" select on phones. Routes are unchanged.
 */
export const ACCOUNTING_NAV: SectionNavGroup[] = [
  { items: [{ href: '/accounting', label: 'Overview', exact: true }] },
  {
    label: 'Money in',
    items: [{ href: '/accounting/ar', label: 'Receivables' }],
  },
  {
    label: 'Money out',
    items: [
      { href: '/accounting/ap', label: 'Bills' },
      { href: '/accounting/suppliers', label: 'Suppliers' },
      { href: '/accounting/expenses', label: 'Expenses' },
      { href: '/accounting/recurring', label: 'Recurring' },
    ],
  },
  {
    label: 'Books',
    items: [
      { href: '/accounting/journal', label: 'Journal' },
      { href: '/accounting/chart', label: 'Chart of accounts' },
      { href: '/accounting/reconcile', label: 'Bank reconciliation' },
      { href: '/accounting/close', label: 'Close month' },
    ],
  },
  {
    label: 'Reports',
    items: [
      { href: '/accounting/pnl', label: 'Profit and loss' },
      { href: '/accounting/balance-sheet', label: 'Balance sheet' },
      { href: '/accounting/cash-flow', label: 'Cash flow' },
      { href: '/accounting/trial-balance', label: 'Trial balance' },
      { href: '/accounting/budgets', label: 'Budgets' },
      { href: '/accounting/reports', label: 'Custom reports' },
    ],
  },
  {
    label: 'Tax and payroll',
    items: [
      { href: '/accounting/tax', label: 'Tax' },
      { href: '/accounting/payroll', label: 'Payroll' },
      { href: '/accounting/fx', label: 'Exchange rates' },
      { href: '/accounting/depreciation', label: 'Depreciation' },
    ],
  },
]
