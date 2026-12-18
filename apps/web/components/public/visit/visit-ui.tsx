'use client'

import type { ReactNode } from 'react'
import { AlertTriangle, Check } from 'lucide-react'

/* Shared pieces of the walk-in payment pages (gym, laundry, courts), in
   the property's colour through the --prop tokens of <PropertyShell>. */

export const visitInputCls = 'bd-input focus:ring-prop'

/** The price at the top: what you're paying for, in one calm white card. */
export function VisitPriceCard({
  label,
  price,
  unit,
  facts = [],
  children,
}: {
  /** Kept for callers; no longer drawn (a tinted icon tile was decoration). */
  icon?: ReactNode
  label: string
  price: string
  unit?: string
  facts?: string[]
  children?: ReactNode
}) {
  return (
    <section className="rounded-[20px] bg-white p-5 ring-1 ring-bd-ink/[0.08] sm:p-6">
      <div className="min-w-0">
        <p className="text-[15px] font-medium text-bd-slate">{label}</p>
        <p className="mt-1 text-bd-ink">
          <span className="bd-num font-display text-[30px] font-bold leading-none tracking-[-0.02em]">{price}</span>
          {unit && <span className="text-[15px] text-bd-slate"> / {unit}</span>}
        </p>
      </div>
      {facts.length > 0 && (
        <ul className="mt-5 grid gap-x-8 gap-y-2 border-t border-bd-ink/[0.07] pt-4 text-[14px] leading-snug text-bd-ink sm:grid-cols-2">
          {facts.map((f) => (
            <li key={f} className="flex items-start gap-2">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-prop-text" aria-hidden="true" />
              {f}
            </li>
          ))}
        </ul>
      )}
      {children}
    </section>
  )
}

export function VisitSection({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-[20px] bg-white p-5 ring-1 ring-bd-ink/[0.08] sm:p-6">
      <h2 className="font-display text-[18px] font-bold tracking-[-0.015em] text-bd-ink">{title}</h2>
      {description && <p className="mt-0.5 text-[14px] leading-snug text-bd-slate">{description}</p>}
      <div className="mt-4">{children}</div>
    </section>
  )
}

export function VisitField({ label, optional = false, required = false, hint, children }: {
  label: string
  optional?: boolean
  /** Red star after the label; the input keeps its own required attribute. */
  required?: boolean
  hint?: string
  children: ReactNode
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[14px] font-medium text-bd-ink">
        {label}
        {required && <span className="text-bd-danger" aria-hidden="true"> *</span>}
        {optional && <span className="font-normal text-bd-slate"> (optional)</span>}
      </span>
      {children}
      {hint && <span className="mt-1.5 block text-[13px] text-bd-slate">{hint}</span>}
    </label>
  )
}

/** First name, last name, phone, email — the same on every walk-in page. */
export function VisitorFields({
  firstName, setFirstName, lastName, setLastName, phone, setPhone, email, setEmail, phoneHint,
}: {
  firstName: string; setFirstName: (v: string) => void
  lastName: string;  setLastName: (v: string) => void
  phone: string;     setPhone: (v: string) => void
  email: string;     setEmail: (v: string) => void
  phoneHint?: string
}) {
  return (
    <VisitSection title="Your details" description={<RequiredNote />}>
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <VisitField label="First name" required>
            <input type="text" value={firstName} maxLength={80} autoComplete="given-name"
              onChange={(e) => setFirstName(e.target.value)} className={visitInputCls} required />
          </VisitField>
          <VisitField label="Last name" required>
            <input type="text" value={lastName} maxLength={80} autoComplete="family-name"
              onChange={(e) => setLastName(e.target.value)} className={visitInputCls} required />
          </VisitField>
        </div>
        <VisitField label="Phone number" required hint={phoneHint}>
          <input type="tel" inputMode="tel" value={phone} maxLength={20} autoComplete="tel"
            onChange={(e) => setPhone(e.target.value)} placeholder="e.g. 024 400 0000" className={visitInputCls} required />
        </VisitField>
        <VisitField label="Email" optional>
          <input type="email" value={email} autoComplete="email"
            onChange={(e) => setEmail(e.target.value)} className={visitInputCls} />
        </VisitField>
      </div>
    </VisitSection>
  )
}

/** A choice as a whole tappable card; selected in the property's colour. */
export function OptionCard({
  selected, onSelect, title, detail, disabled, role = 'radio',
}: {
  selected: boolean
  onSelect: () => void
  title: ReactNode
  detail?: ReactNode
  disabled?: boolean
  role?: 'radio' | 'button'
}) {
  return (
    <button
      type="button"
      role={role}
      aria-checked={role === 'radio' ? selected : undefined}
      onClick={onSelect}
      disabled={disabled}
      className={`prop-ring flex min-h-[56px] w-full flex-col justify-center rounded-2xl px-4 py-3 text-left transition-colors disabled:opacity-50 ${
        selected ? 'bg-prop-soft ring-2 ring-prop' : 'bg-white ring-1 ring-bd-ink/15 hover:ring-bd-ink/30'
      }`}
    >
      <span className="text-[15px] font-semibold text-bd-ink">{title}</span>
      {detail && <span className="bd-num mt-0.5 text-[14px] text-bd-slate">{detail}</span>}
    </button>
  )
}

export function VisitError({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="flex items-start gap-2.5 rounded-2xl bg-[#FDECEC] p-4 text-[15px] text-bd-danger">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      {children}
    </p>
  )
}

/** "1 h", "1 h 30 min", "2 h" */
export function durationLabel(minutes: number) {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m} min`
  return m === 0 ? `${h} h` : `${h} h ${m} min`
}

/** "Fields marked * are required", the same line on every guest form. */
export function RequiredNote() {
  return (
    <>
      Fields marked <span className="font-semibold text-bd-danger" aria-hidden="true">*</span>
      <span className="sr-only">with a star</span> are required.
    </>
  )
}

/** Why the Pay button is off, from the visitor fields; null when they're done. */
export function visitorReason(firstName: string, lastName: string, phone: string): string | null {
  const missing = [
    !firstName.trim() && 'first name',
    !lastName.trim() && 'last name',
    phone.trim().length < 9 && 'phone number',
  ].filter(Boolean) as string[]
  if (missing.length === 0) return null
  const list = missing.length === 1 ? missing[0] : `${missing.slice(0, -1).join(', ')} and ${missing[missing.length - 1]}`
  return `Add your ${list} to continue.`
}
