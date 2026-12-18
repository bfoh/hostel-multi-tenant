'use client'

import * as React from 'react'
import Link from 'next/link'
import {
  BedDouble, CalendarCheck, Download, Home, LayoutDashboard, Menu, MessageCircle, MoreHorizontal, Pencil, Plus,
  Search, Settings, Trash2, Users, Wallet, Wrench,
} from 'lucide-react'

import { Button, IconButton } from '@/components/ui/button'
import { Field, Fieldset } from '@/components/ui/field'
import { Input, InputGroup, NativeSelect, Textarea } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Combobox } from '@/components/ui/combobox'
import { Checkbox, CheckboxField } from '@/components/ui/checkbox'
import { Radio, RadioCard, RadioGroup } from '@/components/ui/radio'
import { Switch, SwitchField } from '@/components/ui/switch'
import { DatePicker, DateRangePicker } from '@/components/ui/date-picker'
import { MoneyInput } from '@/components/ui/money-input'
import { PasswordInput } from '@/components/ui/password-input'
import { FormFooter, FormGrid, FormSection } from '@/components/ui/form-layout'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Stat, StatCard, StatStrip } from '@/components/ui/stat'
import { Badge, CountBadge, PriorityIndicator, StatusBadge } from '@/components/ui/badge'
import { Avatar } from '@/components/ui/avatar'
import { Money, MoneyDelta, PercentDelta } from '@/components/ui/money'
import { DescriptionList } from '@/components/ui/description-list'
import { Alert, EmptyState, ErrorState, Progress, Skeleton, SkeletonRows } from '@/components/ui/feedback'
import { RowLink, Table, TableCard, TBody, TD, TFoot, TH, THead, TR } from '@/components/ui/table'
import { DataTable } from '@/components/ui/data-table'
import { LinkTabs, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { PageHeader, SectionHeader } from '@/components/ui/page-header'
import { FilterBar, FilterChip, SearchInput } from '@/components/ui/filter-bar'
import { SectionNav } from '@/components/ui/section-nav'
import { ListPagination } from '@/components/ui/list-pagination'
import { toast } from '@/components/ui/toaster'
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogTrigger } from '@/components/ui/dialog'
import { ConfirmDialog, useConfirm } from '@/components/ui/confirm-dialog'
import { Sheet, SheetContent, SheetFooter, SheetTrigger } from '@/components/ui/sheet'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipProvider } from '@/components/ui/tooltip'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { BottomTabBar, MobileHeader, StickyActionBar } from '@/components/ui/mobile-nav'
import { ListGroup, ListRow } from '@/components/ui/list-row'
import { PropertyTheme } from '@/components/ui/property-theme'
import { formatDate, formatDateRange, formatDateTime, formatMoney, formatRelative } from '@/lib/format'
import { STATUS_MAP } from '@/lib/status'
import { cn } from '@/lib/utils'

/* ── Layout helpers ─────────────────────────────────────────────── */

const SECTIONS = [
  ['foundations', 'Foundations'],
  ['buttons', 'Buttons'],
  ['forms', 'Form controls'],
  ['form-layout', 'Form layout'],
  ['data', 'Data display'],
  ['status', 'Status'],
  ['tables', 'Tables'],
  ['navigation', 'Navigation'],
  ['feedback', 'Feedback'],
  ['overlays', 'Overlays'],
  ['mobile', 'Phone patterns'],
  ['property', 'Property theme'],
  ['public', 'Public kit'],
] as const

function Section({ id, title, description, children }: { id: string; title: string; description?: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-20 border-t border-border py-10 first:border-0 first:pt-0">
      <h2 id={`${id}-h`} className="font-display text-xl font-semibold tracking-[-0.015em] text-text-primary">
        {title}
      </h2>
      {description && <p className="mt-1 max-w-[70ch] text-sm text-text-secondary">{description}</p>}
      <div className="mt-6 flex flex-col gap-8">{children}</div>
    </section>
  )
}

function Demo({ label, children, className, note }: { label: string; children: React.ReactNode; className?: string; note?: string }) {
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h3 className="text-[13px] font-semibold text-text-secondary">{label}</h3>
        {note && <span className="text-xs text-text-tertiary">{note}</span>}
      </div>
      <div className={cn('rounded-lg border border-border bg-surface p-4 sm:p-5', className)}>{children}</div>
    </div>
  )
}

function Row({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('flex flex-wrap items-center gap-3', className)}>{children}</div>
}

function Swatch({ name, cssVar, hex, note, dark }: { name: string; cssVar: string; hex: string; note?: string; dark?: boolean }) {
  return (
    <div className="min-w-0">
      <div
        className={cn('flex h-14 items-end rounded-md border border-border-muted p-2 text-xs font-medium', dark ? 'text-white' : 'text-text-primary')}
        style={{ background: `hsl(var(${cssVar}))` }}
      >
        {note}
      </div>
      <p className="mt-1.5 truncate text-[13px] font-medium text-text-primary">{name}</p>
      <p className="truncate text-xs text-text-tertiary">
        <span className="ref-number text-xs">{hex}</span>
      </p>
    </div>
  )
}

/* ── Sample data ─────────────────────────────────────────────────── */

interface Expense {
  id: string
  date: string
  description: string
  category: string
  status: string
  amount: number
}
const EXPENSES: Expense[] = [
  { id: 'e1', date: '2026-12-15', description: 'Generator diesel', category: 'Utilities', status: 'paid', amount: 125000 },
  { id: 'e2', date: '2026-12-14', description: 'Plumber: block B showers', category: 'Repairs', status: 'approved', amount: 48000 },
  { id: 'e3', date: '2026-12-12', description: 'Cleaning supplies', category: 'Housekeeping', status: 'draft', amount: 23550 },
  { id: 'e4', date: '2026-12-09', description: 'Internet (December)', category: 'Utilities', status: 'overdue', amount: 60000 },
  { id: 'e5', date: '2026-12-03', description: 'Security guard wages', category: 'Payroll', status: 'partial', amount: 180000 },
]
const TOTAL = EXPENSES.reduce((s, e) => s + e.amount, 0)

const GUESTS = [
  { value: 'o1', label: 'Ama Owusu', description: 'Room 12' },
  { value: 'o2', label: 'Kwabena Mensah', description: 'Room 4' },
  { value: 'o3', label: 'Efua Boateng', description: 'Room 18' },
  { value: 'o4', label: 'Yaw Darko', description: 'Room 7' },
  { value: 'o5', label: 'Akosua Asante', description: 'Room 21' },
]

const STATUS_GROUPS: [string, string[]][] = [
  ['Bookings', ['enquiry', 'pending_payment', 'confirmed', 'checked_in', 'checked_out', 'cancelled', 'no_show']],
  ['Payments and invoices', ['paid', 'partial', 'unpaid', 'overdue', 'refunded', 'draft', 'sent', 'approved', 'rejected', 'failed', 'void', 'filed', 'matched', 'unmatched']],
  ['Rooms', ['available', 'occupied', 'reserved', 'maintenance', 'blocked', 'out_of_order']],
  ['Housekeeping', ['dirty', 'cleaning', 'inspecting', 'clean']],
  ['Tickets and tasks', ['open', 'in_progress', 'on_hold', 'resolved', 'completed', 'closed']],
  ['Food orders', ['placed', 'preparing', 'ready', 'picked_up']],
  ['People and plans', ['active', 'invited', 'suspended', 'trial', 'past_due', 'paused', 'archived']],
  ['Severity', ['info', 'warning', 'critical']],
]

/* ── The kit ─────────────────────────────────────────────────────── */

export function DesignKit({ initialTheme = 'owner' }: { initialTheme?: 'owner' | 'public' }) {
  const [theme, setTheme] = React.useState<'owner' | 'public'>(initialTheme)
  return (
    <TooltipProvider>
      <div className="app-ui min-h-screen bg-background">
        <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-[90rem] items-center gap-4 px-4 sm:px-6 lg:px-8">
            <p className="font-display text-base font-semibold text-text-primary">Beddilo design kit</p>
            <span className="hidden text-[13px] text-text-tertiary sm:inline">Development only · not shipped</span>
            <div className="ml-auto">
              <SegmentedControl
                aria-label="Theme"
                size="sm"
                value={theme}
                onValueChange={(v) => {
                  setTheme(v as 'owner' | 'public')
                  window.history.replaceState(null, '', v === 'public' ? '?theme=public' : '?')
                }}
                options={[
                  { value: 'owner', label: 'Owner app' },
                  { value: 'public', label: 'Public' },
                ]}
              />
            </div>
          </div>
        </header>

        <div className="mx-auto grid max-w-[90rem] gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[200px_minmax(0,1fr)] lg:px-8">
          <nav aria-label="Kit sections" className="hidden lg:block">
            <ul className="sticky top-20 flex flex-col gap-px">
              {(theme === 'owner' ? SECTIONS.filter(([id]) => id !== 'public') : SECTIONS.filter(([id]) => id === 'public')).map(([id, label]) => (
                <li key={id}>
                  <a href={`#${id}`} className="flex h-8 items-center rounded-md px-3 text-sm text-text-secondary hover:bg-surface-sunken hover:text-text-primary">
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="min-w-0">
            {theme === 'owner' ? <OwnerKit /> : <PublicKit />}
          </div>
        </div>
      </div>
    </TooltipProvider>
  )
}

function OwnerKit() {
  return (
    <>
      <Foundations />
      <Buttons />
      <FormControls />
      <FormLayoutDemo />
      <DataDisplay />
      <StatusDemo />
      <Tables />
      <Navigation />
      <Feedback />
      <Overlays />
      <Mobile />
      <PropertyThemeDemo />
    </>
  )
}

/* ── Foundations ─────────────────────────────────────────────────── */

function Foundations() {
  return (
    <Section id="foundations" title="Foundations" description="Warm neutrals, Deep Teal (or the property's own colour, contrast-guarded), black sidebar. Contrast ratios are against white unless noted.">
      <Demo label="Neutrals">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-8">
          <Swatch name="Canvas" cssVar="--color-bg" hex="#F7F6F3" />
          <Swatch name="Surface" cssVar="--color-surface" hex="#FFFFFF" />
          <Swatch name="Sunken" cssVar="--color-surface-sunken" hex="#F1F0EC" />
          <Swatch name="Border" cssVar="--color-border" hex="#E6E4DE" />
          <Swatch name="Input border" cssVar="--color-border-input" hex="#8C877C" note="3.6:1" dark />
          <Swatch name="Text tertiary" cssVar="--color-text-tertiary" hex="#67645C" note="5.9:1" dark />
          <Swatch name="Text secondary" cssVar="--color-text-secondary" hex="#57544D" note="7.6:1" dark />
          <Swatch name="Text primary" cssVar="--color-text-primary" hex="#1C1B18" note="17:1" dark />
        </div>
      </Demo>
      <Demo label="Brand">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          <Swatch name="Brand" cssVar="--color-brand" hex="#173B42" note="12:1" dark />
          <Swatch name="Brand hover" cssVar="--color-brand-hover" hex="#102E34" dark />
          <Swatch name="Brand subtle" cssVar="--color-brand-subtle" hex="#EAF1F1" />
          <Swatch name="Brand text" cssVar="--color-brand-text" hex="#2F7A85" note="4.95:1" dark />
          <Swatch name="On dark" cssVar="--color-brand-on-dark" hex="#7FB8C0" note="9:1 on sidebar" />
          <Swatch name="Sidebar" cssVar="--color-sidebar-bg" hex="#0A0A09" dark />
        </div>
      </Demo>
      <Demo label="Status (text · tint · border · solid)">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {(['success', 'warning', 'danger', 'info', 'neutral'] as const).map((t) => (
            <div key={t} className="overflow-hidden rounded-md border border-border">
              <div className="px-3 py-2.5 text-sm font-medium" style={{ background: `hsl(var(--color-${t}-subtle))`, color: `hsl(var(--color-${t}))` }}>
                {t[0].toUpperCase() + t.slice(1)} text on tint
              </div>
              <div className="flex">
                <span className="h-2 flex-1" style={{ background: `hsl(var(--color-${t}-border))` }} />
                <span className="h-2 flex-1" style={{ background: `hsl(var(--color-${t}-solid))` }} />
              </div>
            </div>
          ))}
        </div>
      </Demo>
      <Demo label="Charts (no violet)">
        <div className="flex items-end gap-2">
          {[1, 2, 3, 4, 5].map((n, i) => (
            <div key={n} className="flex flex-col items-center gap-1.5">
              <div className="w-12 rounded-t-sm" style={{ height: 40 + i * 14, background: `hsl(var(--chart-${n}))` }} />
              <span className="text-xs text-text-tertiary">chart-{n}</span>
            </div>
          ))}
        </div>
      </Demo>
      <Demo label="Type" note="12 px floor · sentence case · h1 Lexend, everything else Inter">
        <div className="flex flex-col gap-3">
          <p className="font-display font-semibold tracking-[-0.02em]" style={{ fontSize: 32, lineHeight: '36px' }}>Hero 32/36 Lexend</p>
          <p className="font-display text-2xl font-semibold tracking-[-0.02em]">Page title 24/32 Lexend 600</p>
          <p className="num text-2xl font-semibold tracking-[-0.015em]">Stat GH₵12,450.00</p>
          <p className="text-base font-semibold">Section 16/24 semibold</p>
          <p className="text-sm font-semibold">Subsection 14/20 semibold</p>
          <p className="text-[15px] leading-6">Reading 15/24 — for digests, AI answers and long help text.</p>
          <p className="text-sm">Body 14/20 — the default for app UI.</p>
          <p className="text-[13px] text-text-secondary">Small 13/18 — descriptions and metadata.</p>
          <p className="text-xs font-medium text-text-tertiary">Caption 12/16 — the smallest text allowed.</p>
          <p>
            <span className="ref-number">BK-2026-001042</span> <span className="text-xs text-text-tertiary">— mono only for references</span>
          </p>
        </div>
      </Demo>
      <Demo label="Radius and elevation">
        <Row className="gap-6">
          {[
            ['8 · controls', 'rounded-md', ''],
            ['12 · cards', 'rounded-lg', ''],
            ['16 · dialogs', 'rounded-xl', 'shadow-xl'],
            ['menus · shadow-md', 'rounded-lg', 'shadow-md'],
            ['full · badges', 'rounded-full', ''],
          ].map(([l, r, s]) => (
            <div key={l} className="flex flex-col items-center gap-2">
              <div className={cn('size-16 border border-border bg-surface', r, s)} />
              <span className="text-xs text-text-tertiary">{l}</span>
            </div>
          ))}
        </Row>
      </Demo>
      <Demo label="Money and dates (decisions 7 and 8)">
        <DescriptionList
          items={[
            { label: 'formatMoney(123400)', value: <Money value={123400} /> },
            { label: 'Negative', value: <Money value={-2000} /> },
            { label: 'Signed', value: <Money value={2000} sign="always" /> },
            { label: 'Compact', value: <Money value={1245000000} compact /> },
            { label: 'Statement negative', value: formatMoney(-2000, { negative: 'parens' }) },
            { label: 'MoneyDelta', value: <MoneyDelta value={1250000} /> },
            { label: 'PercentDelta (cost, inverted)', value: <PercentDelta value={8.5} invert /> },
            { label: 'formatDate', value: formatDate('2026-12-17') },
            { label: 'weekday', value: formatDate('2026-12-17', 'weekday') },
            { label: 'formatDateTime', value: formatDateTime('2026-12-17T14:05:00Z') },
            { label: 'formatDateRange', value: formatDateRange('2026-12-01', '2026-12-31') },
            { label: 'formatRelative (feeds only)', value: formatRelative(new Date(Date.now() - 2 * 3600e3)) },
          ]}
        />
      </Demo>
    </Section>
  )
}

/* ── Buttons ─────────────────────────────────────────────────────── */

function Buttons() {
  return (
    <Section id="buttons" title="Buttons" description="sm 32 · md 36 · lg 44 on desktop; sm and md grow to 44 on phones (xs keeps a 44 px tap area). Loading keeps the width.">
      <Demo label="Variants">
        <Row>
          <Button>Save booking</Button>
          <Button variant="secondary">Cancel</Button>
          <Button variant="soft">Add note</Button>
          <Button variant="ghost">Edit</Button>
          <Button variant="danger">Delete</Button>
          <Button variant="danger-outline">Void invoice</Button>
          <Button variant="danger-ghost">Remove</Button>
          <Button variant="link">View all</Button>
        </Row>
      </Demo>
      <Demo label="Sizes and icons">
        <Row>
          <Button size="sm" leadingIcon={<Plus />}>New</Button>
          <Button size="md" leadingIcon={<Plus />}>New booking</Button>
          <Button size="lg" leadingIcon={<Plus />}>New booking</Button>
          <Button variant="secondary" trailingIcon={<Download />}>Export</Button>
          <IconButton label="Edit" icon={<Pencil />} />
          <IconButton label="Settings" icon={<Settings />} variant="secondary" />
          <IconButton label="Delete" icon={<Trash2 />} variant="danger-ghost" size="sm" />
        </Row>
      </Demo>
      <Demo label="States">
        <Row>
          <Button loading>Saving</Button>
          <Button variant="secondary" loading>Loading</Button>
          <Button disabled>Disabled</Button>
          <Button variant="secondary" disabled>Disabled</Button>
          <Button asChild variant="secondary">
            <Link href="#buttons">Link as button</Link>
          </Button>
        </Row>
      </Demo>
    </Section>
  )
}

/* ── Form controls ───────────────────────────────────────────────── */

function FormControls() {
  const [sw, setSw] = React.useState(true)
  const [cb, setCb] = React.useState<boolean | 'indeterminate'>('indeterminate')
  return (
    <Section id="forms" title="Form controls" description="Every control joins its Field: label, help and error are wired for screen readers. 36 px on desktop, 44 px and 16 px text on phones.">
      <Demo label="Text fields">
        <FormGrid>
          <Field label="Guest name" help="As written on their ID">
            <Input placeholder="e.g. Ama Owusu" />
          </Field>
          <Field label="Phone" optional>
            <Input type="tel" placeholder="024 123 4567" />
          </Field>
          <Field label="Email" error="Enter an email like name@example.com">
            <Input type="email" defaultValue="ama@" />
          </Field>
          <Field label="Booking reference" disabled>
            <Input defaultValue="BK-2026-001042" />
          </Field>
          <Field label="Password" labelAction={<a href="#forms" className="text-[13px] font-medium text-brand-text hover:underline">Forgot?</a>}>
            <PasswordInput placeholder="At least 8 characters" />
          </Field>
          <Field label="Search with icon">
            <InputGroup prefix={<Search />}>
              <Input placeholder="Search guests" />
            </InputGroup>
          </Field>
          <Field label="Amount" help="Cedis; saved as before">
            <MoneyInput defaultValue="1,250.00" />
          </Field>
          <Field label="Stay length">
            <InputGroup suffix="nights">
              <Input type="number" defaultValue={3} />
            </InputGroup>
          </Field>
          <Field label="Notes" className="sm:col-span-2">
            <Textarea placeholder="Anything the front desk should know" />
          </Field>
        </FormGrid>
      </Demo>
      <Demo label="Choosing">
        <FormGrid>
          <Field label="Room type (native, for server forms)">
            <NativeSelect defaultValue="double">
              <option value="single">Single</option>
              <option value="double">Double</option>
              <option value="dorm">Dormitory</option>
            </NativeSelect>
          </Field>
          <Field label="Status (Radix select)">
            <Select
              defaultValue="open"
              options={[
                { value: 'open', label: 'Open' },
                { value: 'in_progress', label: 'In progress' },
                { value: 'resolved', label: 'Resolved', description: 'Closes the ticket' },
              ]}
            />
          </Field>
          <Field label="Guest (searchable)">
            <Combobox options={GUESTS} placeholder="Choose a guest" searchPlaceholder="Search guests" />
          </Field>
          <Field label="Invalid select" error="Choose a room">
            <NativeSelect placeholder="Choose a room" defaultValue="">
              <option value="r1">Room 1</option>
            </NativeSelect>
          </Field>
          <Field label="Check-in date">
            <DatePicker defaultValue="2026-12-17" clearable />
          </Field>
          <Field label="Stay">
            <DateRangePicker
              defaultValue={{ from: '2026-12-17', to: '2026-12-20' }}
              presets={[
                { label: 'This week', from: '2026-12-14', to: '2026-12-20' },
                { label: 'This month', from: '2026-12-01', to: '2026-12-31' },
              ]}
            />
          </Field>
        </FormGrid>
      </Demo>
      <Demo label="Checkbox, radio, switch">
        <div className="grid gap-8 lg:grid-cols-3">
          <Fieldset legend="Send receipt">
            <CheckboxField label="By SMS" description="To the guest's phone" defaultChecked />
            <CheckboxField label="By email" />
            <CheckboxField label="Disabled" disabled />
            <div className="flex items-center gap-3">
              <Checkbox checked={cb} onCheckedChange={setCb} aria-label="Select all" />
              <span className="text-sm">Indeterminate (bulk header)</span>
            </div>
          </Fieldset>
          <RadioGroup name="method" legend="Payment method" defaultValue="momo">
            <Radio value="cash" label="Cash" />
            <Radio value="momo" label="Mobile money" description="MTN, Telecel, AirtelTigo" />
            <Radio value="bank" label="Bank transfer" disabled />
          </RadioGroup>
          <div className="flex flex-col gap-4">
            <SwitchField label="Online booking" description="Guests can book from your page" checked={sw} onCheckedChange={setSw} />
            <SwitchField label="Self check-in" />
            <div className="flex items-center gap-3">
              <Switch disabled aria-label="Disabled switch" />
              <span className="text-sm text-text-tertiary">Disabled</span>
            </div>
          </div>
        </div>
      </Demo>
      <Demo label="Radio cards">
        <RadioGroup name="plan" legend="Billing period" layout="cards" columns={3} defaultValue="semester">
          <RadioCard value="night" label="Per night" description="Short stays" meta={formatMoney(15000)} />
          <RadioCard value="semester" label="Per semester" description="Most students" meta={formatMoney(450000)} />
          <RadioCard value="year" label="Per year" description="Two semesters" meta={formatMoney(850000)} />
        </RadioGroup>
      </Demo>
    </Section>
  )
}

function FormLayoutDemo() {
  return (
    <Section id="form-layout" title="Form layout" description="Forms max 720 px. Split sections put the explanation on the left from 1024 px. The footer sticks so Save is always reachable.">
      <div className="max-w-form">
        <FormSection title="Guest" description="Who is staying" actions={<Button variant="ghost" size="sm">Find existing</Button>}>
          <FormGrid>
            <Field label="First name"><Input /></Field>
            <Field label="Last name"><Input /></Field>
          </FormGrid>
          <Field label="Phone"><Input type="tel" /></Field>
        </FormSection>
        <FormFooter sticky={false} start="Unsaved changes">
          <Button variant="secondary">Cancel</Button>
          <Button>Save booking</Button>
        </FormFooter>
      </div>
      <Demo label="Split layout">
        <FormSection layout="split" title="Profile" description="Shown on your public page and receipts.">
          <Field label="Property name"><Input defaultValue="Acacia Court Hostel" /></Field>
          <Field label="Description" optional><Textarea /></Field>
        </FormSection>
        <FormSection layout="split" title="Contact" description="How guests reach the front desk.">
          <FormGrid>
            <Field label="Phone"><Input /></Field>
            <Field label="WhatsApp" optional><Input /></Field>
          </FormGrid>
        </FormSection>
      </Demo>
    </Section>
  )
}

/* ── Data display ────────────────────────────────────────────────── */

function DataDisplay() {
  return (
    <Section id="data" title="Data display" description="Numbers lead; no icon tiles, no colour blocks. Colour only where it means something.">
      <Demo label="StatStrip" className="bg-transparent p-0 border-0 sm:p-0">
        <StatStrip>
          <Stat label="Occupancy" value="84%" hint="21 of 25 beds" />
          <Stat label="Collected this month" value={<Money value={3840000} />} delta={<PercentDelta value={12} />} hint="vs November" />
          <Stat label="Outstanding" value={<Money value={560000} />} hint="7 guests" href="#data" />
          <Stat label="Overdue" value={<Money value={124000} />} tone="danger" hint="3 invoices" />
        </StatStrip>
      </Demo>
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Arrivals today" value="3" hint="1 already checked in" />
        <StatCard label="Departures today" value="2" />
        <StatCard label="Open repairs" value="5" tone="warning" hint="2 urgent" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader actions={<Button variant="link" size="sm">View all</Button>}>
            <CardTitle>Arriving today</CardTitle>
            <CardDescription>3 guests</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col divide-y divide-border-muted">
              {GUESTS.slice(0, 3).map((g) => (
                <li key={g.value} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                  <Avatar name={g.label} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{g.label}</p>
                    <p className="text-[13px] text-text-tertiary">{g.description}</p>
                  </div>
                  <StatusBadge status="confirmed" />
                </li>
              ))}
            </ul>
          </CardContent>
          <CardFooter>
            <Button variant="link" size="sm">Open arrivals</Button>
          </CardFooter>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Booking details</CardTitle>
          </CardHeader>
          <CardContent>
            <DescriptionList
              items={[
                { label: 'Guest', value: 'Ama Owusu' },
                { label: 'Room', value: 'Room 12 · Double' },
                { label: 'Stay', value: formatDateRange('2026-12-17', '2026-12-20') },
                { label: 'Total', value: <Money value={45000} /> },
                { label: 'Balance', value: <Money value={15000} /> },
              ]}
            />
          </CardContent>
        </Card>
      </div>
      <Demo label="Progress and avatars">
        <div className="grid gap-6 sm:grid-cols-2">
          <div className="flex flex-col gap-4">
            <Progress value={84} label="Occupancy" showValue />
            <Progress value={36} label="Rent collected" showValue tone="success" size="sm" />
            <Progress value={92} label="Storage used" showValue tone="warning" size="sm" />
          </div>
          <Row>
            <Avatar name="Ama Owusu" size="xl" />
            <Avatar name="Kwabena Mensah" size="lg" />
            <Avatar name="Efua Boateng" size="md" />
            <Avatar name="Yaw Darko" size="sm" />
            <CountBadge count={3} />
            <CountBadge count={12} tone="brand" />
            <CountBadge count={120} tone="danger" />
          </Row>
        </div>
      </Demo>
    </Section>
  )
}

function StatusDemo() {
  return (
    <Section
      id="status"
      title="Status"
      description="One mapping for every status in the app (lib/status.ts). Dot + words, so colour is never the only signal. Unknown statuses fall back to neutral with a readable label."
    >
      <Demo label="StatusBadge by domain">
        <div className="flex flex-col gap-4">
          {STATUS_GROUPS.map(([label, keys]) => (
            <div key={label} className="flex flex-col gap-2 sm:flex-row sm:items-start">
              <p className="w-44 shrink-0 pt-0.5 text-[13px] font-medium text-text-secondary">{label}</p>
              <Row className="gap-2">
                {keys.filter((k) => STATUS_MAP[k]).map((k) => (
                  <StatusBadge key={k} status={k} />
                ))}
              </Row>
            </div>
          ))}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
            <p className="w-44 shrink-0 pt-0.5 text-[13px] font-medium text-text-secondary">Unknown value</p>
            <StatusBadge status="awaiting_docs" />
          </div>
        </div>
      </Demo>
      <Demo label="Priority, badges">
        <Row className="gap-6">
          <PriorityIndicator level="urgent" />
          <PriorityIndicator level="high" />
          <PriorityIndicator level="medium" />
          <PriorityIndicator level="low" />
          <Badge>Neutral</Badge>
          <Badge tone="brand">Hotel</Badge>
          <Badge tone="info" dot>Synced</Badge>
          <Badge variant="outline">Outline</Badge>
          <StatusBadge status="checked_in" size="md" />
        </Row>
      </Demo>
    </Section>
  )
}

/* ── Tables ──────────────────────────────────────────────────────── */

function Tables() {
  const confirm = useConfirm()
  const [state, setState] = React.useState<'data' | 'loading' | 'empty' | 'error'>('data')
  return (
    <Section id="tables" title="Tables" description="Header 36 px, rows 48 px, numbers right-aligned with even-width digits, totals row, row actions. On phones a table becomes a list of rows.">
      <Demo label="DataTable (client): sort, select, bulk actions, totals, phone list" className="p-0 sm:p-0 border-0 bg-transparent">
        <div className="mb-3">
          <SegmentedControl
            aria-label="Table state"
            size="sm"
            value={state}
            onValueChange={(v) => setState(v as typeof state)}
            options={[
              { value: 'data', label: 'Data' },
              { value: 'loading', label: 'Loading' },
              { value: 'empty', label: 'Empty' },
              { value: 'error', label: 'Error' },
            ]}
          />
        </div>
        <DataTable
          rows={state === 'empty' ? [] : EXPENSES}
          loading={state === 'loading'}
          error={state === 'error' ? 'The server didn’t answer.' : undefined}
          onRetry={() => setState('data')}
          getRowId={(r) => r.id}
          caption="Expenses"
          columns={[
            { id: 'date', header: 'Date', cell: (r) => formatDate(r.date), sortValue: (r) => r.date, className: 'w-32' },
            { id: 'description', header: 'Description', cell: (r) => r.description, sortValue: (r) => r.description, footer: 'Total' },
            { id: 'category', header: 'Category', cell: (r) => <span className="text-text-secondary">{r.category}</span>, hideBelowLg: true },
            { id: 'status', header: 'Status', cell: (r) => <StatusBadge status={r.status} /> },
            { id: 'amount', header: 'Amount', align: 'right', cell: (r) => <Money value={r.amount} />, sortValue: (r) => r.amount, footer: <Money value={TOTAL} /> },
          ]}
          rowHref={() => '#tables'}
          rowActions={(r) => <RowMenu name={r.description} />}
          selectable
          bulkActions={(ids, clear) => (
            <Button
              size="sm"
              variant="danger"
              leadingIcon={<Trash2 />}
              onClick={async () => {
                if (await confirm({ title: `Delete ${ids.length} expenses?`, description: 'This can’t be undone.', confirmLabel: 'Delete', tone: 'danger' })) {
                  clear()
                  toast.success(`${ids.length} expenses deleted`)
                }
              }}
            >
              Delete
            </Button>
          )}
          mobile={{
            title: (r) => r.description,
            subtitle: (r) => `${formatDate(r.date)} · ${r.category}`,
            trailing: (r) => <Money value={r.amount} />,
            meta: (r) => <StatusBadge status={r.status} />,
          }}
          empty={{ title: 'No expenses yet', description: 'Log what you spend to see profit per month.', action: <Button leadingIcon={<Plus />}>Log expense</Button>, icon: <Wallet /> }}
          toolbar={
            <FilterBar
              className="mb-0"
              search={<SearchInput placeholder="Search expenses" />}
              filters={
                <>
                  <FilterChip active count={5}>All</FilterChip>
                  <FilterChip count={1}>Overdue</FilterChip>
                  <FilterChip>Draft</FilterChip>
                </>
              }
              more={
                <>
                  <Field label="Category"><NativeSelect><option>All</option></NativeSelect></Field>
                  <Field label="Dates"><DateRangePicker /></Field>
                </>
              }
              actions={<Button variant="secondary" size="sm" leadingIcon={<Download />}>Export</Button>}
            />
          }
          footer={<ListPagination pathname="/design-kit" page={1} pageSize={5} total={42} bare />}
        />
      </Demo>
      <Demo label="Table primitives (server pages)" className="p-0 sm:p-0 border-0 bg-transparent">
        <TableCard>
          <Table caption="Invoices">
            <THead>
              <TR>
                <TH sort={{ href: '#tables', dir: 'desc' }}>Invoice</TH>
                <TH>Guest</TH>
                <TH>Due</TH>
                <TH>Status</TH>
                <TH align="right" sort={{ href: '#tables' }}>Amount</TH>
                <TH><span className="sr-only">Actions</span></TH>
              </TR>
            </THead>
            <TBody>
              {EXPENSES.slice(0, 3).map((e, i) => (
                <TR key={e.id} href="#tables" selected={i === 1}>
                  <TD><RowLink href="#tables"><span className="ref-number">INV-00{i + 41}</span></RowLink></TD>
                  <TD label="Guest">{GUESTS[i].label}</TD>
                  <TD label="Due" muted>{formatDate(e.date)}</TD>
                  <TD label="Status"><StatusBadge status={e.status} /></TD>
                  <TD label="Amount" align="right"><Money value={e.amount} /></TD>
                  <TD actions><RowMenu name={`INV-00${i + 41}`} /></TD>
                </TR>
              ))}
            </TBody>
            <TFoot>
              <TR>
                <TD colSpan={4} className="max-sm:hidden">Total</TD>
                <TD label="Total" align="right"><Money value={EXPENSES.slice(0, 3).reduce((s, e) => s + e.amount, 0)} /></TD>
                <TD />
              </TR>
            </TFoot>
          </Table>
        </TableCard>
      </Demo>
    </Section>
  )
}

function RowMenu({ name }: { name: string }) {
  const confirm = useConfirm()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton label={`Actions for ${name}`} icon={<MoreHorizontal />} size="sm" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem icon={<Pencil />}>Edit</DropdownMenuItem>
        <DropdownMenuItem icon={<Download />}>Download PDF</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          tone="danger"
          icon={<Trash2 />}
          onSelect={async () => {
            if (await confirm({ title: `Delete ${name}?`, description: 'This can’t be undone.', confirmLabel: 'Delete', tone: 'danger' })) toast.success(`${name} deleted`)
          }}
        >
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/* ── Navigation ──────────────────────────────────────────────────── */

function Navigation() {
  const [seg, setSeg] = React.useState('week')
  return (
    <Section id="navigation" title="Navigation" description="Page header with breadcrumbs (a back link on phones), tabs for sections, segmented control for modes, filter bar above lists, section nav for Settings and Accounting.">
      <Demo label="PageHeader">
        <PageHeader
          className="mb-0"
          breadcrumbs={[{ label: 'Bookings', href: '#navigation' }, { label: 'BK-2026-001042' }]}
          title="Ama Owusu"
          description="Room 12 · 17–20 Dec 2026 · 3 nights"
          meta={<StatusBadge status="confirmed" />}
          actions={
            <>
              <Button variant="secondary" leadingIcon={<Pencil />}>Edit</Button>
              <Button>Check in</Button>
            </>
          }
          mobileActions={<Button block>Check in</Button>}
          toolbar={
            <LinkTabs
              active="#details"
              items={[
                { href: '#details', label: 'Details' },
                { href: '#payments', label: 'Payments', count: 2 },
                { href: '#messages', label: 'Messages' },
                { href: '#history', label: 'History' },
              ]}
            />
          }
        />
      </Demo>
      <Demo label="Tabs (in-page) and segmented control">
        <div className="flex flex-col gap-6">
          <Tabs defaultValue="overview">
            <TabsList>
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="rooms" count={24}>Rooms</TabsTrigger>
              <TabsTrigger value="rates">Rates</TabsTrigger>
            </TabsList>
            <TabsContent value="overview"><p className="text-sm text-text-secondary">Overview panel.</p></TabsContent>
            <TabsContent value="rooms"><p className="text-sm text-text-secondary">Rooms panel.</p></TabsContent>
            <TabsContent value="rates"><p className="text-sm text-text-secondary">Rates panel.</p></TabsContent>
          </Tabs>
          <SegmentedControl
            aria-label="Calendar range"
            value={seg}
            onValueChange={setSeg}
            options={[
              { value: 'day', label: 'Day' },
              { value: 'week', label: 'Week' },
              { value: 'month', label: 'Month' },
            ]}
          />
          <SectionHeader title="Section header" description="With a short description" actions={<Button size="sm" variant="secondary">Action</Button>} />
        </div>
      </Demo>
      <Demo label="SectionNav (Settings, Accounting)">
        <div className="max-w-xs">
          <SectionNav
            aria-label="Settings"
            groups={[
              { label: 'Property', items: [{ href: '/design-kit', label: 'Profile' }, { href: '/x/branding', label: 'Branding' }, { href: '/x/listing', label: 'Public listing' }] },
              { label: 'Money', items: [{ href: '/x/payouts', label: 'Payouts' }, { href: '/x/billing', label: 'Billing' }] },
            ]}
          />
        </div>
      </Demo>
    </Section>
  )
}

/* ── Feedback ────────────────────────────────────────────────────── */

function Feedback() {
  return (
    <Section id="feedback" title="Feedback" description="Alerts sit in the content; banners span the page top. Empty states say what will appear and how to start. Toasts confirm actions.">
      <div className="flex flex-col gap-3">
        <Alert tone="info" title="Calendar sync runs every 15 minutes">Bookings from other sites can take a moment to appear.</Alert>
        <Alert tone="success" title="Payout sent">GH₵4,200.00 is on its way to your MTN number.</Alert>
        <Alert tone="warning" title="Trial ends in 3 days" action={<Button size="sm">Choose a plan</Button>}>Pick a plan to keep the full tools.</Alert>
        <Alert tone="danger" title="Payment failed">The card was declined. Ask the guest to try another card.</Alert>
        <Alert tone="neutral" variant="banner">Banner variant: full width at the top of a page.</Alert>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <EmptyState
            icon={<CalendarCheck />}
            title="No bookings yet"
            description="Bookings from your page, walk-ins and other sites show up here."
            action={<Button leadingIcon={<Plus />}>New booking</Button>}
            secondaryAction={<Button variant="secondary">Share your page</Button>}
          />
        </Card>
        <Card>
          <ErrorState reference="e3f9a1c2" retry={<Button variant="secondary">Try again</Button>} />
        </Card>
      </div>
      <Demo label="Skeleton">
        <div className="flex flex-col gap-3">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-80 max-w-full" />
          <SkeletonRows rows={3} />
        </div>
      </Demo>
      <Demo label="Toasts">
        <Row>
          <Button variant="secondary" onClick={() => toast.success('Payment recorded', 'GH₵450.00 from Ama Owusu')}>Success toast</Button>
          <Button variant="secondary" onClick={() => toast.error('Couldn’t save', 'Check your connection and try again')}>Error toast</Button>
          <Button variant="secondary" onClick={() => toast.warning('Room 12 is still dirty')}>Warning toast</Button>
          <Button variant="secondary" onClick={() => toast({ type: 'info', title: 'Link copied', action: { label: 'Undo', onClick: () => {} } })}>With action</Button>
        </Row>
      </Demo>
    </Section>
  )
}

function Overlays() {
  const [confirmOpen, setConfirmOpen] = React.useState(false)
  return (
    <Section id="overlays" title="Overlays" description="Dialogs become bottom sheets on phones. ConfirmDialog replaces confirm(). Focus is trapped and returns to the trigger.">
      <Demo label="Dialog, confirm, sheets, menus, tooltip, popover">
        <Row>
          <Dialog>
            <DialogTrigger asChild>
              <Button>Record payment</Button>
            </DialogTrigger>
            <DialogContent title="Record payment" description="Ama Owusu · BK-2026-001042">
              <div className="flex flex-col gap-4">
                <Field label="Amount"><MoneyInput /></Field>
                <RadioGroup name="m" legend="Method" layout="inline" defaultValue="cash">
                  <Radio value="cash" label="Cash" />
                  <Radio value="momo" label="Mobile money" />
                </RadioGroup>
              </div>
              <DialogFooter>
                <DialogClose asChild><Button variant="secondary">Cancel</Button></DialogClose>
                <Button onClick={() => toast.success('Payment recorded')}>Save payment</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Button variant="danger-outline" onClick={() => setConfirmOpen(true)}>Cancel booking</Button>
          <ConfirmDialog
            open={confirmOpen}
            onOpenChange={setConfirmOpen}
            tone="danger"
            title="Cancel this booking?"
            description="The room becomes free again. The guest gets an SMS."
            confirmLabel="Cancel booking"
            cancelLabel="Keep booking"
            onConfirm={() => new Promise((r) => setTimeout(r, 600)).then(() => toast.success('Booking cancelled'))}
          />
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="secondary">Right sheet</Button>
            </SheetTrigger>
            <SheetContent title="Edit room" description="Room 12">
              <div className="flex flex-col gap-4">
                <Field label="Name"><Input defaultValue="Room 12" /></Field>
                <Field label="Beds"><Input type="number" defaultValue={2} /></Field>
              </div>
            </SheetContent>
          </Sheet>
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="secondary">Responsive sheet</Button>
            </SheetTrigger>
            <SheetContent side="responsive" title="Filters" bare>
              <div className="flex-1 overflow-y-auto px-5 py-4">
                <Field label="Status"><NativeSelect><option>All</option></NativeSelect></Field>
              </div>
              <SheetFooter>
                <Button variant="secondary">Reset</Button>
                <Button>Show 12 results</Button>
              </SheetFooter>
            </SheetContent>
          </Sheet>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary" trailingIcon={<MoreHorizontal />}>Menu</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuLabel>Booking</DropdownMenuLabel>
              <DropdownMenuItem icon={<Pencil />}>Edit</DropdownMenuItem>
              <DropdownMenuItem icon={<Download />} shortcut="⌘D">Download</DropdownMenuItem>
              <DropdownMenuItem disabled>Disabled item</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem tone="danger" icon={<Trash2 />}>Delete</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Tooltip content="Export as CSV">
            <IconButton label="Export" icon={<Download />} variant="secondary" />
          </Tooltip>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="secondary">Popover</Button>
            </PopoverTrigger>
            <PopoverContent align="start">
              <p className="text-sm font-semibold">Quick note</p>
              <p className="mt-1 text-[13px] text-text-secondary">Anchored panel for filters and pickers.</p>
            </PopoverContent>
          </Popover>
        </Row>
      </Demo>
    </Section>
  )
}

/* ── Phone patterns ──────────────────────────────────────────────── */

function PhoneFrame({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('relative mx-auto h-[600px] w-full max-w-[390px] overflow-hidden rounded-xl border border-border bg-background shadow-md', className)}>
      {children}
    </div>
  )
}

function Mobile() {
  return (
    <Section id="mobile" title="Phone patterns" description="Bottom tab bar (a rail on desktop for the guest portal), 56 px header, inset-grouped lists with 56–64 px rows, a sticky primary action.">
      <div className="grid gap-6 lg:grid-cols-2">
        <PhoneFrame>
          <MobileHeader title="Today" actions={<IconButton label="Search" icon={<Search />} />} className="!static" />
          <div className="flex flex-col gap-5 p-4">
            <ListGroup title="Arriving" action={<a className="font-medium text-brand-text" href="#mobile">See all</a>}>
              <ListRow href="#mobile" leading={<Avatar name="Ama Owusu" />} title="Ama Owusu" subtitle="Room 12 · 3 nights" trailing={<Money value={45000} />} meta={<StatusBadge status="confirmed" />} />
              <ListRow href="#mobile" leading={<Avatar name="Yaw Darko" />} title="Yaw Darko" subtitle="Room 7 · 1 night" trailing={<Money value={15000} />} meta={<StatusBadge status="pending_payment" />} />
            </ListGroup>
            <ListGroup title="Settings">
              <ListRow leading={<BedDouble />} title="Online booking" control={<Switch defaultChecked aria-label="Online booking" />} />
              <ListRow leading={<Users />} title="Staff" href="#mobile" />
              <ListRow title="Log out" tone="danger" onClick={() => {}} />
            </ListGroup>
          </div>
          <BottomTabBar
            className="!absolute lg:!block"
            items={[
              { href: '/design-kit', label: 'Home', icon: <LayoutDashboard />, exact: true },
              { href: '/bookings', label: 'Bookings', icon: <CalendarCheck /> },
              { href: '/rooms', label: 'Rooms', icon: <BedDouble /> },
              { href: '/messages', label: 'Messages', icon: <MessageCircle />, badge: 2 },
              { label: 'More', icon: <Menu />, onClick: () => {} },
            ]}
          />
        </PhoneFrame>
        <PhoneFrame>
          <MobileHeader title="Room 12" back={{ href: '#mobile', label: 'Rooms' }} className="!static" />
          <div className="flex flex-col gap-4 p-4">
            <DescriptionList
              items={[
                { label: 'Status', value: <StatusBadge status="dirty" /> },
                { label: 'Beds', value: '2' },
                { label: 'Rate', value: <Money value={450000} /> },
              ]}
            />
            <ListGroup title="Open tasks">
              <ListRow leading={<Wrench />} title="Fix shower head" subtitle="Reported today" meta={<PriorityIndicator level="high" />} href="#mobile" />
            </ListGroup>
          </div>
          <StickyActionBar className="!absolute" inlineOnDesktop={false}>
            <Button variant="secondary">Assign</Button>
            <Button>Mark clean</Button>
          </StickyActionBar>
        </PhoneFrame>
      </div>
      <Demo label="Guest portal tab bar as a desktop rail (≥1024 px)">
        <div className="relative h-[26rem] overflow-hidden rounded-md border border-border-muted bg-background">
          <BottomTabBar
            rail
            className="!absolute"
            items={[
              { href: '/design-kit', label: 'Home', icon: <Home />, exact: true },
              { href: '/portal/payments', label: 'Payments', icon: <Wallet /> },
              { href: '/portal/requests', label: 'Requests', icon: <Wrench /> },
              { href: '/portal/messages', label: 'Messages', icon: <MessageCircle /> },
              { label: 'More', icon: <Menu />, onClick: () => {} },
            ]}
          />
        </div>
      </Demo>
    </Section>
  )
}

/* ── Property theme ──────────────────────────────────────────────── */

function PropertyThemeDemo() {
  const colours: [string, string | null][] = [
    ['No colour set (violet fallback)', null],
    ['Deep teal', '#173B42'],
    ['Pale yellow (guarded: ink label)', '#FFD400'],
    ['Mint (guarded: darker text shade)', '#A7F3D0'],
    ['Bright red', '#E11D48'],
  ]
  return (
    <Section
      id="property"
      title="Property theme"
      description="A property's guest pages lead with its own colour (decision 16). The guard picks a readable label colour and a darker text shade, so any colour an owner picks stays AA."
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {colours.map(([label, c]) => (
          <PropertyTheme key={label} color={c}>
            <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
              <p className="text-[13px] font-medium text-text-secondary">{label}</p>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" className="prop-btn prop-ring prop-btn-sm">Book now</button>
                <span className="prop-chip-on inline-flex h-8 items-center rounded-full px-3 text-[13px] font-semibold">Selected</span>
              </div>
              <a href="#property" className="prop-text prop-ring w-fit text-sm font-semibold underline-offset-4 hover:underline">Get directions</a>
              <div className="rounded-md bg-prop-soft px-3 py-2 text-[13px] text-prop-text">Soft tint with text shade</div>
              <Row className="gap-2">
                <Button size="sm">Owner Button</Button>
                <Switch defaultChecked aria-label="Example" />
              </Row>
            </div>
          </PropertyTheme>
        ))}
      </div>
    </Section>
  )
}

/* ── Public kit ──────────────────────────────────────────────────── */

function PublicKit({ embedded = false }: { embedded?: boolean }) {
  const [seg, setSeg] = React.useState('month')
  const [qty, setQty] = React.useState(2)
  return (
    <section id="public" aria-labelledby="public-h" className={cn('scroll-mt-20', embedded && 'border-t border-border pt-10')}>
      <div className="font-sans text-bd-ink">
        <h2 id="public-h" className="font-display text-xl font-semibold tracking-[-0.015em]">Public kit</h2>
        <p className="mt-1 max-w-[70ch] text-sm text-bd-slate">
          Beddilo-branded pages: violet actions, Plum text, peach accents (Plum text only), Lexend headings, pill controls, 24 px cards. The slanted band keeps the homepage look (decision 15) with a cleaner blend; height follows its content.
        </p>

        <div className="mt-6 overflow-hidden rounded-[24px] ring-1 ring-bd-ink/10">
          <div className="bd-band px-6 pb-4 pt-10 sm:px-10 sm:pt-14" style={{ ['--bd-band-slant' as string]: '64px' }}>
            <h1 className="bd-h1 max-w-2xl">Find a room near campus</h1>
            <p className="mt-3 max-w-xl text-[16px] text-white/90">Headings on the band are white. The band grows with its content and never covers the next section.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button type="button" className="bd-btn-peach bd-focus-on-dark">Search rooms</button>
              <button type="button" className="bd-btn-on-dark bd-focus-on-dark">List your property</button>
            </div>
          </div>
          <div className="bg-white px-6 py-8 sm:px-10">
            <h2 className="bd-h2">First section starts here</h2>
          </div>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <div className="bd-card flex flex-col gap-4 p-6">
            <h3 className="bd-h3">Buttons</h3>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" className="bd-btn-primary bd-focus">Book now</button>
              <button type="button" className="bd-btn-secondary bd-focus">Save</button>
              <button type="button" className="bd-btn-soft bd-focus">Compare</button>
              <button type="button" className="bd-btn-peach bd-focus">Get started</button>
              <button type="button" className="bd-btn-primary bd-btn-sm bd-focus">Small 44</button>
              <button type="button" className="bd-btn-secondary bd-btn-xs bd-focus hidden md:inline-flex">Desktop 40</button>
              <button type="button" className="bd-btn-primary bd-focus" disabled>Disabled</button>
            </div>
            <h3 className="bd-h3 mt-2">Chips and badges</h3>
            <div className="flex flex-wrap items-center gap-2">
              <span className="bd-chip bd-chip-on">Kumasi</span>
              <span className="bd-chip">Accra</span>
              <span className="bd-chip">Under GH₵3,000</span>
              <span className="bd-badge">Student hostel</span>
              <span className="bd-badge bd-badge-violet">New</span>
              <span className="bd-badge bd-badge-peach">Popular</span>
              <span className="bd-badge bd-badge-success bd-badge-md">Verified</span>
            </div>
          </div>

          <div className="bd-card flex flex-col gap-4 p-6">
            <h3 className="bd-h3">Fields</h3>
            <label className="flex flex-col gap-1.5 text-[14px] font-semibold">
              Email
              <input className="bd-input bd-focus" placeholder="you@example.com" />
            </label>
            <label className="flex flex-col gap-1.5 text-[14px] font-semibold">
              City
              <select className="bd-select bd-focus" defaultValue="kumasi">
                <option value="kumasi">Kumasi</option>
                <option value="accra">Accra</option>
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-[14px] font-semibold">
              Invalid
              <input className="bd-input bd-focus" aria-invalid="true" defaultValue="0244" />
            </label>
          </div>

          <div className="bd-card flex flex-col gap-5 p-6">
            <h3 className="bd-h3">Segmented, stepper, quantity</h3>
            <div className="bd-segmented" role="tablist" aria-label="Billing">
              {['night', 'month', 'semester'].map((s) => (
                <button key={s} type="button" role="tab" aria-selected={seg === s} className="bd-segment bd-focus" onClick={() => setSeg(s)}>
                  Per {s}
                </button>
              ))}
            </div>
            <ol className="bd-stepper">
              <li className="bd-step" data-state="done"><span className="bd-step-dot">1</span><span>Room</span></li>
              <li className="bd-step" data-state="current" aria-current="step"><span className="bd-step-dot">2</span><span>Details</span></li>
              <li className="bd-step" data-state="upcoming"><span className="bd-step-dot">3</span><span>Pay</span></li>
            </ol>
            <div className="bd-qty">
              <button type="button" aria-label="Fewer guests" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1}>−</button>
              <output aria-live="polite">{qty}</output>
              <button type="button" aria-label="More guests" onClick={() => setQty((q) => q + 1)}>+</button>
            </div>
            <p className="text-[15px]">Price: <span className="bd-num font-semibold">{formatMoney(450000)}</span> / semester</p>
          </div>

          <div className="bd-card flex flex-col gap-3 p-6">
            <h3 className="bd-h3">Accordion and skeleton</h3>
            <details className="bd-accordion" open>
              <summary>Can I pay in instalments?</summary>
              <div className="bd-accordion-body">Many properties accept part payments. Check the listing for the deposit amount.</div>
            </details>
            <details className="bd-accordion">
              <summary>Is the deposit refundable?</summary>
              <div className="bd-accordion-body">Each property sets its own policy, shown before you pay.</div>
            </details>
            <div className="mt-2 flex flex-col gap-2">
              <div className="bd-skeleton h-32" />
              <div className="bd-skeleton h-4 w-2/3" />
            </div>
          </div>
        </div>

        <div className="mt-6 overflow-hidden rounded-[24px] ring-1 ring-bd-ink/10">
          <div className="relative h-28 bg-bd-lilac">
            <div className="bd-mobile-bar !absolute">
              <div className="min-w-0 flex-1">
                <p className="bd-num text-[16px] font-bold">{formatMoney(450000, { trimZeros: true })}</p>
                <p className="text-[13px] text-bd-slate">per semester</p>
              </div>
              <button type="button" className="bd-btn-primary bd-focus">Book now</button>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
