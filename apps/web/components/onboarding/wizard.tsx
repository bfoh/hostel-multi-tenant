'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import {
  Building2, Palette, BedDouble, CheckCircle2, Check,
  Loader2, ChevronRight, ChevronLeft, ArrowRight,
  Globe, Upload, X, ImageIcon, AlertCircle, Copy,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { brandShades, hslToRgb } from '@/lib/color/brand-tokens'
import { AppLogo } from '@/components/auth/auth-ui'
import { Button } from '@/components/ui/button'
import { Field, useField } from '@/components/ui/field'
import { Input, NativeSelect } from '@/components/ui/input'
import { MoneyInput } from '@/components/ui/money-input'
import { FormSection, FormGrid, FormFooter } from '@/components/ui/form-layout'
import { Alert } from '@/components/ui/feedback'
import { StatusBadge } from '@/components/ui/badge'
import { ColorPickerField } from './color-picker'
import { RoomPhotosField } from './room-photos-field'
import { extractDominantColor } from '@/lib/color/extract-dominant-color'
import { classifyHost } from '@/lib/tenant/host-classification'

/* ── Types ─────────────────────────────────────────────────────────── */

interface FormData {
  // Step 1: Identity
  name:           string
  slug:           string
  custom_domain:  string
  tagline:        string
  contact_phone:  string
  contact_email:  string
  address_city:   string
  address_region: string
  currency:       string
  timezone:       string
  // Step 2: Branding
  primary_color:  string
  logo_url:       string
  hero_image_url: string
  // Step 3: Rooms
  category_name:  string
  category_type:  'single' | 'double' | 'triple' | 'quad' | 'dormitory' | 'suite' | 'studio' | 'shared'
  base_rate_ghs:  string
  rate_unit:      'night' | 'week' | 'month' | 'semester'
  capacity:       string
  room_number:    string
  block:          string
  floor:          string
  room_image_urls: string[]
}

type StepKey = 'identity' | 'branding' | 'rooms' | 'done'

const STEPS: { key: StepKey; label: string; icon: React.ElementType }[] = [
  { key: 'identity', label: 'Your property', icon: Building2    },
  { key: 'branding', label: 'Branding',     icon: Palette      },
  { key: 'rooms',    label: 'First room',   icon: BedDouble    },
  { key: 'done',     label: 'All set',      icon: CheckCircle2 },
]

const ROOM_TYPES_HOSTEL = [
  { value: 'single',    label: 'Single'    },
  { value: 'double',    label: 'Double'    },
  { value: 'triple',    label: 'Triple'    },
  { value: 'quad',      label: 'Quad'      },
  { value: 'dormitory', label: 'Dormitory' },
  { value: 'suite',     label: 'Suite'     },
  { value: 'studio',    label: 'Studio'    },
  { value: 'shared',    label: 'Shared'    },
]

const ROOM_TYPES_HOTEL = [
  { value: 'single',    label: 'Single'    },
  { value: 'double',    label: 'Double'    },
  { value: 'suite',     label: 'Suite'     },
  { value: 'studio',    label: 'Studio'    },
  { value: 'triple',    label: 'Triple'    },
  { value: 'quad',      label: 'Quad'      },
  { value: 'shared',    label: 'Shared'    },
  { value: 'dormitory', label: 'Dormitory' },
]

const RATE_UNITS_HOSTEL = [
  { value: 'night',    label: 'Per night'    },
  { value: 'week',     label: 'Per week'     },
  { value: 'month',    label: 'Per month'    },
  { value: 'semester', label: 'Per semester' },
]

const RATE_UNITS_HOTEL = [
  { value: 'night',    label: 'Per night'    },
  { value: 'week',     label: 'Per week'     },
  { value: 'month',    label: 'Per month'    },
  { value: 'semester', label: 'Per semester' },
]

const CURRENCIES = [
  { value: 'GHS', label: 'GHS — Ghana Cedi' },
  { value: 'USD', label: 'USD — US Dollar'  },
  { value: 'NGN', label: 'NGN — Naira'      },
  { value: 'KES', label: 'KES — Kenyan Shilling' },
]

const TIMEZONES = [
  { value: 'Africa/Accra',    label: 'Africa/Accra (GMT+0)'    },
  { value: 'Africa/Lagos',    label: 'Africa/Lagos (GMT+1)'    },
  { value: 'Africa/Nairobi',  label: 'Africa/Nairobi (GMT+3)'  },
  { value: 'Africa/Johannesburg', label: 'Africa/Johannesburg (GMT+2)' },
  { value: 'Europe/London',   label: 'Europe/London'           },
]

const GHANA_REGIONS = [
  'Ahafo',
  'Ashanti',
  'Bono',
  'Bono East',
  'Central',
  'Eastern',
  'Greater Accra',
  'North East',
  'Northern',
  'Oti',
  'Savannah',
  'Upper East',
  'Upper West',
  'Volta',
  'Western',
  'Western North',
]


/* ── Helpers ───────────────────────────────────────────────────────── */

function toSlug(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40)
}

/* ── Main component ─────────────────────────────────────────────────── */

interface InitialIdentity {
  name:           string
  slug:           string
  custom_domain:  string
  tagline:        string
  contact_phone:  string
  contact_email:  string
  address_city:   string
  address_region: string
  currency:       string
  timezone:       string
  primary_color:  string
  logo_url:       string
}

interface OnboardingWizardProps {
  tenantId:     string
  businessType: 'hostel' | 'hotel'
  initial:      InitialIdentity
  /** Design preview only (app/zz-preview): open on a given step. */
  previewStep?: number
}

export function OnboardingWizard({ tenantId, businessType, initial, previewStep }: OnboardingWizardProps) {
  const router = useRouter()
  const isHotel = businessType === 'hotel'
  const nounSingular    = isHotel ? 'hotel'  : 'hostel'
  const nounCapitalized = isHotel ? 'Hotel'  : 'Hostel'
  const ROOM_TYPES = isHotel ? ROOM_TYPES_HOTEL : ROOM_TYPES_HOSTEL
  const RATE_UNITS = isHotel ? RATE_UNITS_HOTEL : RATE_UNITS_HOSTEL
  const namePlaceholder = isHotel ? 'e.g. Grand Plaza Hotel' : 'e.g. Acacia Hostel'
  const slugPlaceholder = isHotel ? 'e.g. grand-plaza-hotel' : 'e.g. acacia-hostel'
  const appDomain = (process.env.NEXT_PUBLIC_APP_DOMAIN ?? 'gh-hostels.com')
    .replace(/^https?:\/\//, '')
    .replace(/\/+$/, '')

  const [stepIdx,        setStepIdx]        = useState(previewStep ?? 0)
  const [submitting,     setSubmitting]     = useState(false)
  const [savingIdentity, setSavingIdentity] = useState(false)
  const [error,          setError]          = useState('')
  const [finalSlug,      setFinalSlug]      = useState(initial.slug)
  const [finalPlan,      setFinalPlan]      = useState<'starter' | 'growth' | 'hotel_starter' | 'hotel_growth' | 'trial' | null>(null)
  const [finalInterval,  setFinalInterval]  = useState<string | null>(null)
  // Buttons stay enabled; tapping with something missing shows why, inline.
  const [tried1, setTried1] = useState(false)
  const [tried3, setTried3] = useState(false)

  // Slug check state
  const [slugStatus, setSlugStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle')
  const slugTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Logo upload state
  const [logoUploading, setLogoUploading] = useState(false)
  const [logoFileName,  setLogoFileName]  = useState('')
  const [logoError,     setLogoError]     = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  // Property photo upload state
  const [heroUploading, setHeroUploading] = useState(false)
  const [heroError,     setHeroError]     = useState('')
  const heroFileRef = useRef<HTMLInputElement>(null)

  const [form, setForm] = useState<FormData>({
    name:           initial.name,
    slug:           initial.slug,
    custom_domain:  initial.custom_domain,
    tagline:        initial.tagline,
    contact_phone:  initial.contact_phone,
    contact_email:  initial.contact_email,
    address_city:   initial.address_city,
    address_region: initial.address_region,
    currency:       initial.currency,
    timezone:       initial.timezone,
    primary_color:  initial.primary_color,
    logo_url:       initial.logo_url,
    hero_image_url: '',
    category_name:  'Standard Room',
    category_type:  'single',
    base_rate_ghs:  '',
    rate_unit:      isHotel ? 'night' : 'semester',
    capacity:       '1',
    room_number:    '101',
    block:          '',
    floor:          '',
    room_image_urls: [],
  })

  const currentStep = STEPS[stepIdx]

  function set<K extends keyof FormData>(key: K, value: FormData[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  function next() { setStepIdx((i) => Math.min(i + 1, STEPS.length - 1)) }
  function back() { setStepIdx((i) => Math.max(i - 1, 0)) }

  async function saveIdentityAndContinue() {
    setError('')
    setSavingIdentity(true)
    try {
      const res = await fetch('/api/onboarding/identity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId,
          name:           form.name.trim(),
          slug:           form.slug,
          custom_domain:  form.custom_domain.trim() || null,
          tagline:        form.tagline.trim() || null,
          contact_phone:  form.contact_phone.trim() || null,
          contact_email:  form.contact_email.trim() || null,
          address_city:   form.address_city.trim() || null,
          address_region: form.address_region.trim() || null,
          currency:       form.currency,
          timezone:       form.timezone,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        if (data.error === 'slug_taken') {
          // Show it on the address field itself (with a suggestion); everything typed stays as it is
          setTried1(true)
          setSlugStatus('taken')
          setError('That web address was just taken. Pick another below.')
          requestAnimationFrame(() => document.querySelector<HTMLInputElement>('input[aria-invalid="true"]')?.focus())
          return
        }
        if (data.error === 'domain_taken') { setError('That custom domain is already used by another property.'); return }
        throw new Error(typeof data.error === 'string' ? data.error : 'Could not save. Try again.')
      }
      next()
    } catch (e: any) {
      setError(e?.message ?? 'Network error — try again.')
    } finally {
      setSavingIdentity(false)
    }
  }

  // Auto-generate slug when hostel name changes (identity step only)
  function handleNameChange(name: string) {
    set('name', name)
    const slug = toSlug(name)
    set('slug', slug)
    checkSlug(slug)
  }

  function handleSlugChange(raw: string) {
    const slug = raw.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 40)
    set('slug', slug)
    checkSlug(slug)
  }

  function checkSlug(slug: string) {
    if (slugTimer.current) clearTimeout(slugTimer.current)
    if (slug.length < 2) { setSlugStatus('idle'); return }
    setSlugStatus('checking')
    slugTimer.current = setTimeout(async () => {
      try {
        const res  = await fetch(`/api/onboarding/check-slug?slug=${encodeURIComponent(slug)}&excludeId=${tenantId}`)
        const data = await res.json()
        setSlugStatus(data.available ? 'available' : 'taken')
      } catch {
        setSlugStatus('idle')
      }
    }, 500)
  }

  // Check initial slug on mount
  useEffect(() => {
    if (initial.slug) checkSlug(initial.slug)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function handleLogoUpload(file: File) {
    if (!file || !tenantId) return
    setLogoUploading(true)
    setLogoFileName('')
    setLogoError('')
    try {
      // Uploaded server-side (see app/api/onboarding/logo/route.ts's header
      // comment) with the admin client, bypassing Storage RLS — the route's
      // own tenant-membership check is the real authorization gate.
      const body = new FormData()
      body.append('logo', file)
      body.append('tenantId', tenantId)

      // Auto-fill the brand color from the logo while it uploads — both
      // just read the same in-memory File, no reason to serialize them.
      const [res, dominantColor] = await Promise.all([
        fetch('/api/onboarding/logo', { method: 'POST', body }),
        extractDominantColor(file).catch(() => null),
      ])
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(typeof json.error === 'string' ? json.error : 'Upload failed')

      set('logo_url', json.logo_url)
      if (dominantColor) set('primary_color', dominantColor)
      setLogoFileName(file.name)
    } catch (e: any) {
      setLogoError(e?.message ?? 'Upload failed. You can add your logo later in Settings → Branding.')
    } finally {
      setLogoUploading(false)
    }
  }

  async function handleHeroImageUpload(file: File) {
    if (!file || !tenantId) return
    setHeroUploading(true)
    setHeroError('')
    try {
      const body = new FormData()
      body.append('photo', file)
      body.append('tenantId', tenantId)

      const res = await fetch('/api/onboarding/hero-image', { method: 'POST', body })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(typeof json.error === 'string' ? json.error : 'Upload failed')

      set('hero_image_url', json.hero_image_url)
    } catch (e: any) {
      setHeroError(e?.message ?? 'Upload failed. You can add a property photo later in Settings.')
    } finally {
      setHeroUploading(false)
    }
  }

  async function submit() {
    setError('')
    setSubmitting(true)
    try {
      const res = await fetch('/api/onboarding/complete', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId,
          name:           form.name.trim(),
          slug:           form.slug,
          custom_domain:  form.custom_domain.trim() || null,
          tagline:        form.tagline.trim() || null,
          contact_phone:  form.contact_phone.trim() || null,
          contact_email:  form.contact_email.trim() || null,
          address_city:   form.address_city.trim() || null,
          address_region: form.address_region.trim() || null,
          currency:       form.currency,
          timezone:       form.timezone,
          primary_color:  form.primary_color,
          logo_url:       form.logo_url || null,
          hero_image_url: form.hero_image_url || null,
          category_name:  form.category_name.trim(),
          category_type:  form.category_type,
          base_rate:      Math.round(parseFloat(form.base_rate_ghs || '0') * 100),
          rate_unit:      form.rate_unit,
          capacity:       parseInt(form.capacity) || 1,
          room_number:    form.room_number.trim(),
          block:          form.block.trim() || null,
          floor:          form.floor ? parseInt(form.floor) : null,
          room_image_urls: form.room_image_urls,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        if (data.error === 'slug_taken') {
          setSlugStatus('taken')
          setError('That web address was just taken. Go back to step 1 and pick another; nothing you entered is lost.')
          return
        }
        throw new Error(typeof data.error === 'string' ? data.error : 'Setup failed')
      }
      setFinalSlug(data.slug ?? form.slug)
      setFinalPlan(data.selected_plan ?? null)
      setFinalInterval(data.selected_interval ?? null)
      next() // → done
    } catch (e: any) {
      setError(e.message)
    } finally {
      setSubmitting(false)
    }
  }

  const isLocalhost = appDomain === 'localhost' || appDomain === '127.0.0.1'
  // The web address is <slug>.<platform domain>. In local development the
  // env domain is "localhost", so show the platform's own default instead
  // of a dev address an owner would never use.
  const displayDomain = isLocalhost ? 'gh-hostels.com' : appDomain

  // If the availability check hasn't answered after ~3 s, say so instead of
  // spinning forever. The save itself still rejects a taken address.
  const [slowCheck, setSlowCheck] = useState(false)
  useEffect(() => {
    setSlowCheck(false)
    if (slugStatus !== 'checking') return
    const t = setTimeout(() => setSlowCheck(true), 3000)
    return () => clearTimeout(t)
  }, [slugStatus, form.slug])
  const citySlug = toSlug(form.address_city)
  const slugSuggestion = citySlug && !form.slug.endsWith(`-${citySlug}`) ? `${form.slug}-${citySlug}`.slice(0, 40) : `${form.slug}-2`

  // Inline problems, shown after the owner taps Continue / Finish setup.
  const nameError = !form.name.trim() ? `Enter your ${nounSingular}’s name.` : undefined
  const slugError =
    form.slug.length < 2
      ? 'Enter a web address of at least 2 characters.'
      : slugStatus === 'taken'
        ? 'This address is already taken. Try a different one.'
        : undefined
  const categoryError = !form.category_name.trim() ? 'Enter a name for this kind of room, e.g. Standard single.' : undefined
  const priceError =
    !form.base_rate_ghs || !(parseFloat(form.base_rate_ghs) > 0) ? 'Enter the price, e.g. 1,200.00.' : undefined
  const roomError = !form.room_number.trim() ? 'Enter the room number, e.g. 101.' : undefined

  function tryIdentity() {
    setTried1(true)
    if (nameError || slugError) return
    if (slugStatus === 'checking' && !slowCheck) {
      setError('We’re still checking your web address. Try again in a moment.')
      return
    }
    void saveIdentityAndContinue()
  }

  function tryFinish() {
    setTried3(true)
    if (categoryError || priceError || roomError) return
    void submit()
  }
  // The Capacitor mobile shell is locked to this single fixed host (no
  // subdomain-resolution capability — see lib/auth/mobile-context.ts) and
  // its WKWebView treats a redirect to a different origin as an external
  // navigation, handing off to the system browser — which has no session
  // on the tenant subdomain (cookies are scoped to app.<domain>) and
  // bounces to that subdomain's own /login. The "Go to dashboard" button
  // (the actual in-app navigation) must stay on this host; the informational
  // "your working URLs" display below is a deliberate external-open link and
  // keeps showing the real subdomain regardless.
  // Also true for the fixed host on an old platform domain during a move.
  const isFixedAppHost = typeof window !== 'undefined' && classifyHost(window.location.hostname, appDomain).isFixedAppHost

  const isPaidPlan = finalPlan === 'starter' || finalPlan === 'growth' || finalPlan === 'hotel_starter' || finalPlan === 'hotel_growth'

  function getDashboardUrl() {
    const billingQs = finalInterval ? `&billing=${finalInterval}` : ''
    const path = isPaidPlan ? `/settings/billing?autosubscribe=${finalPlan}${billingQs}` : '/dashboard'
    if (isLocalhost) return path
    return `https://${finalSlug}.${appDomain}${path}`
  }

  function getBookingUrl() {
    if (isLocalhost) return '/book'
    return `https://${finalSlug}.${appDomain}/book`
  }

  // Navigation target for the primary CTA — same as getDashboardUrl() but
  // also stays relative on the fixed app host (see isFixedAppHost above).
  function getDashboardNavTarget() {
    const billingQs = finalInterval ? `&billing=${finalInterval}` : ''
    const path = isPaidPlan ? `/settings/billing?autosubscribe=${finalPlan}${billingQs}` : '/dashboard'
    if (isLocalhost || isFixedAppHost) return path
    return `https://${finalSlug}.${appDomain}${path}`
  }

  // The address shown and copied on the done screen is always the one the
  // owner chose in step 1 (<slug>.<platform domain>). In production that's
  // exactly what getBookingUrl()/getDashboardUrl() return; only in local
  // development do they fall back to relative paths, which stay as the href.
  function publicAddress(path: string) {
    return `https://${finalSlug}.${displayDomain}${path}`
  }
  /** In-app link for the next steps, on the same host the dashboard button uses. */
  function appLink(path: string) {
    if (isLocalhost || isFixedAppHost) return path
    return `https://${finalSlug}.${appDomain}${path}`
  }

  const steps = STEPS.filter((s) => s.key !== 'done')
  const isDone = currentStep.key === 'done'
  const currencySymbol = CURRENCY_SYMBOLS[form.currency] ?? form.currency
  const brandPreview = brandShades(form.primary_color)
  const previewFill = `rgb(${hslToRgb(brandPreview.fill).join(' ')})`
  const previewInk = `rgb(${brandPreview.fg.join(' ')})`
  const previewText = `rgb(${hslToRgb(brandPreview.text).join(' ')})`

  return (
    <div className="app-ui min-h-[100dvh] bg-background">
      {/* Top bar */}
      {/* The document scrolls; keep keyboard focus clear of the sticky
          header (top) and the sticky footer (bottom). */}
      <style>{`html{scroll-padding-top:calc(env(safe-area-inset-top) + 64px);scroll-padding-bottom:calc(var(--wizard-footer-h,80px) + env(safe-area-inset-bottom) + 8px)}`}</style>
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 pt-[env(safe-area-inset-top)] backdrop-blur supports-[backdrop-filter]:bg-surface/85">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <AppLogo />
          {!isDone && (
            <p className="text-[13px] text-text-secondary">
              <span className="font-medium text-text-primary">Step <span className="num">{stepIdx + 1}</span> of <span className="num">{steps.length}</span></span>
              <span className="hidden sm:inline"> · About 3 minutes</span>
            </p>
          )}
        </div>
        {!isDone && (
          <div className="h-0.5 bg-border-muted lg:hidden" aria-hidden="true">
            <div className="h-full bg-brand transition-[width] duration-slow ease-out" style={{ width: `${((stepIdx + 1) / steps.length) * 100}%` }} />
          </div>
        )}
      </header>

      <div className="mx-auto w-full max-w-5xl px-4 pb-16 pt-6 sm:px-6 sm:pt-10 lg:grid lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-14">
        {/* Step list (desktop); on the done screen every step shows as done */}
        {(
          <nav aria-label="Setup steps" className="hidden lg:block">
            <ol className="sticky top-24 flex flex-col">
              {steps.map((s, i) => {
                const state = i < stepIdx ? 'done' : i === stepIdx ? 'current' : 'upcoming'
                return (
                  <li key={s.key} aria-current={state === 'current' ? 'step' : undefined} className="relative flex gap-3 pb-7 last:pb-0">
                    {i < steps.length - 1 && (
                      <span className={cn('absolute left-[13px] top-8 h-[calc(100%-2.25rem)] w-px', i < stepIdx ? 'bg-brand' : 'bg-border')} aria-hidden="true" />
                    )}
                    <span
                      className={cn(
                        'flex size-7 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold',
                        state === 'done' && 'bg-brand text-brand-fg',
                        state === 'current' && 'bg-surface text-brand ring-2 ring-brand',
                        state === 'upcoming' && 'bg-surface text-text-tertiary ring-1 ring-border-strong',
                      )}
                      aria-hidden="true"
                    >
                      {state === 'done' ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
                    </span>
                    <span className="pt-1">
                      <span className={cn('block text-sm', state === 'current' ? 'font-semibold text-text-primary' : state === 'done' ? 'font-medium text-text-primary' : 'text-text-tertiary')}>
                        {s.label}
                      </span>
                      <span className="sr-only">{state === 'done' ? ' (done)' : state === 'upcoming' ? ' (next)' : ''}</span>
                    </span>
                  </li>
                )
              })}
            </ol>
          </nav>
        )}

        <main className="min-w-0 max-w-form">
          {/* ── Step 1: Identity ─────────────────────────────────────── */}
          {currentStep.key === 'identity' && (
            <>
              <StepHeader title={`Tell us about your ${nounSingular}`} sub="This appears on invoices, receipts and your public booking page." />

              <div className="flex flex-col gap-5">
                <FormSection title="Name and web address">
                  <Field label={`${nounCapitalized} name`} error={tried1 ? nameError : undefined}>
                    <Input
                      value={form.name}
                      onChange={(e) => handleNameChange(e.target.value)}
                      placeholder={namePlaceholder}
                      maxLength={120}
                      autoComplete="organization"
                    />
                  </Field>

                  <Field
                    label="Your web address"
                    error={
                      slugStatus === 'taken' ? (
                        <>
                          Taken: try{' '}
                          <button
                            type="button"
                            onClick={() => handleSlugChange(slugSuggestion)}
                            className="relative font-semibold underline underline-offset-2 after:absolute after:-inset-x-1 after:-inset-y-3"
                          >
                            {slugSuggestion}
                          </button>
                        </>
                      ) : tried1 ? slugError : undefined
                    }
                    help={
                      slugStatus === 'available' ? (
                        <span className="inline-flex items-center gap-1 font-medium text-success">
                          <Check className="size-3.5" aria-hidden="true" /> Available
                        </span>
                      ) : slugStatus === 'checking' && slowCheck ? (
                        'Couldn’t check right now; we’ll confirm when you save.'
                      ) : slugStatus === 'checking' ? (
                        <span className="inline-flex items-center gap-1">
                          <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> Checking it’s free…
                        </span>
                      ) : (
                        'Lowercase letters, numbers and hyphens only.'
                      )
                    }
                  >
                    <SlugInput
                      suffix={`.${displayDomain}`}
                      value={form.slug}
                      onChange={handleSlugChange}
                      placeholder={slugPlaceholder}
                      status={slugStatus}
                    />
                  </Field>

                  <Field label="Tagline" optional help="One sentence for invoices and your booking page.">
                    <Input value={form.tagline} onChange={(e) => set('tagline', e.target.value)} placeholder="e.g. Fast Wi‑Fi, 24/7 security" maxLength={200} />
                  </Field>
                </FormSection>

                <FormSection title="Contact and location" description="Guests see these on your booking page.">
                  <FormGrid>
                    <Field label="Contact phone" optional>
                      <Input type="tel" value={form.contact_phone} onChange={(e) => set('contact_phone', e.target.value)} placeholder="e.g. 0244 000 000" maxLength={30} autoComplete="tel" />
                    </Field>
                    <Field label="Contact email" optional>
                      <Input type="email" value={form.contact_email} onChange={(e) => set('contact_email', e.target.value)} placeholder={`e.g. info@your${isHotel ? 'hotel' : 'hostel'}.com`} maxLength={120} autoComplete="email" />
                    </Field>
                    <Field label="City or town" optional>
                      <Input value={form.address_city} onChange={(e) => set('address_city', e.target.value)} placeholder="e.g. Kumasi" maxLength={100} />
                    </Field>
                    <Field label="Region" optional>
                      <NativeSelect value={form.address_region} onChange={(e) => set('address_region', e.target.value)}>
                        <option value="">Select a region…</option>
                        {GHANA_REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
                      </NativeSelect>
                    </Field>
                    <Field label="Currency">
                      <NativeSelect value={form.currency} onChange={(e) => set('currency', e.target.value)}>
                        {CURRENCIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                      </NativeSelect>
                    </Field>
                    <Field label="Time zone">
                      <NativeSelect value={form.timezone} onChange={(e) => set('timezone', e.target.value)}>
                        {TIMEZONES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                      </NativeSelect>
                    </Field>
                  </FormGrid>
                </FormSection>

                <FormSection title="Your own domain" description="Optional. You can do this any time later in Settings.">
                  <Field label="Custom domain" optional help="An address you already own, with no platform name in it. When setup is done we’ll show you the one setting to change where you bought it.">
                    <Input
                      className="font-mono"
                      value={form.custom_domain}
                      onChange={(e) => set('custom_domain', e.target.value.toLowerCase().replace(/\s/g, ''))}
                      placeholder="e.g. book.yourhostel.com"
                      maxLength={253}
                      autoCapitalize="none"
                      spellCheck={false}
                    />
                  </Field>
                </FormSection>
              </div>

              {error && <Alert tone="danger" className="mt-5">{error}</Alert>}

              <WizardFooter
                onNext={tryIdentity}
                nextLabel={savingIdentity ? 'Saving…' : 'Continue'}
                loading={savingIdentity}
                problem={tried1 && (nameError || slugError) ? 'Fix the highlighted fields to continue.' : undefined}
              />
            </>
          )}

          {/* ── Step 2: Branding ─────────────────────────────────────── */}
          {currentStep.key === 'branding' && (
            <>
              <StepHeader title={`Brand your ${nounSingular}`} sub="Your logo and colour appear on your booking page, invoices and sign-in screen." />

              <div className="flex flex-col gap-5">
                <FormSection title="Logo and photo">
                  <UploadRow
                    label="Logo"
                    hint="PNG or JPG, at least 200 × 200 px. We’ll pick your brand colour from it."
                    preview={
                      form.logo_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={form.logo_url} alt="Your logo" className="size-16 rounded-lg object-contain ring-1 ring-inset ring-black/10" />
                      ) : (
                        <div className="flex size-16 items-center justify-center rounded-lg text-2xl font-semibold" style={{ backgroundColor: previewFill, color: previewInk }} aria-hidden="true">
                          {form.name?.[0]?.toUpperCase() ?? 'H'}
                        </div>
                      )
                    }
                    onRemove={form.logo_url ? () => { set('logo_url', ''); setLogoFileName('') } : undefined}
                    removeLabel="Remove logo"
                    buttonLabel={logoUploading ? 'Uploading…' : form.logo_url ? 'Replace logo' : 'Upload logo'}
                    loading={logoUploading}
                    onPick={() => fileRef.current?.click()}
                    status={
                      logoFileName ? (
                        <span className="inline-flex items-center gap-1 font-medium text-success"><CheckCircle2 className="size-3.5" aria-hidden="true" />{logoFileName}</span>
                      ) : logoError ? (
                        <span role="alert" className="text-danger">{logoError}</span>
                      ) : (
                        'Or add it later in Settings › Branding.'
                      )
                    }
                  />
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="hidden"
                    aria-label="Logo file"
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) handleLogoUpload(f) }}
                  />

                  <div className="border-t border-border-muted" />

                  <UploadRow
                    label="Property photo"
                    hint="Your listing’s main photo on the marketplace."
                    preview={
                      form.hero_image_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={form.hero_image_url} alt="Property" className="h-16 w-24 rounded-lg object-cover ring-1 ring-inset ring-black/10" />
                      ) : (
                        <div className="flex h-16 w-24 items-center justify-center rounded-lg border border-dashed border-border-strong bg-surface-raised text-text-tertiary" aria-hidden="true">
                          <ImageIcon className="size-5" />
                        </div>
                      )
                    }
                    onRemove={form.hero_image_url ? () => set('hero_image_url', '') : undefined}
                    removeLabel="Remove property photo"
                    buttonLabel={heroUploading ? 'Uploading…' : form.hero_image_url ? 'Replace photo' : 'Upload photo'}
                    loading={heroUploading}
                    onPick={() => heroFileRef.current?.click()}
                    status={heroError ? <span role="alert" className="text-danger">{heroError}</span> : 'Or add it later in Settings.'}
                  />
                  <input
                    ref={heroFileRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    aria-label="Property photo file"
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) handleHeroImageUpload(f) }}
                  />
                </FormSection>

                <FormSection title="Brand colour" description="Used for buttons and highlights. We adjust text on it so it always stays readable.">
                  <ColorPickerField value={form.primary_color} onChange={(c) => set('primary_color', c)} />
                </FormSection>

                {/* Live preview */}
                <section aria-label="Preview of your booking page" className="overflow-hidden rounded-lg border border-border bg-surface">
                  <p className="border-b border-border-muted px-4 py-2.5 text-xs font-medium text-text-tertiary">Preview</p>
                  <div className="flex items-center gap-3 p-4">
                    {form.logo_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={form.logo_url} alt="" className="size-11 rounded-lg object-contain ring-1 ring-inset ring-black/10" />
                    ) : (
                      <div className="flex size-11 shrink-0 items-center justify-center rounded-lg text-base font-semibold" style={{ backgroundColor: previewFill, color: previewInk }} aria-hidden="true">
                        {form.name?.[0]?.toUpperCase() ?? 'H'}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-base font-semibold text-text-primary">{form.name || `Your ${nounCapitalized}`}</p>
                      <p className="truncate text-[13px] text-text-secondary">{form.tagline || 'Your booking page'}</p>
                    </div>
                    <span className="hidden text-[13px] font-medium sm:inline" style={{ color: previewText }}>View rooms</span>
                  </div>
                  <div className="px-4 pb-4">
                    <div className="flex h-11 items-center justify-center rounded-md text-sm font-semibold" style={{ backgroundColor: previewFill, color: previewInk }}>
                      Book a room
                    </div>
                  </div>
                </section>
              </div>

              <WizardFooter onBack={back} onNext={next} />
            </>
          )}

          {/* ── Step 3: Room Setup ───────────────────────────────────── */}
          {currentStep.key === 'rooms' && (
            <>
              <StepHeader title="Set up your first room" sub="One room is enough to take your first booking. You can add more after setup." />

              <div className="flex flex-col gap-5">
                <FormSection title="What kind of room is it?" description="Rooms of the same kind share a name and a price. You can add other kinds later.">
                  <FormGrid>
                    <Field label="Kind of room">
                      <NativeSelect value={form.category_type} onChange={(e) => set('category_type', e.target.value as FormData['category_type'])}>
                        {ROOM_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                      </NativeSelect>
                    </Field>
                    <Field label="Sleeps" help="Number of people per room">
                      <Input type="number" inputMode="numeric" min={1} max={20} value={form.capacity} onChange={(e) => set('capacity', e.target.value)} />
                    </Field>
                  </FormGrid>
                  <Field label="Name guests see" error={tried3 ? categoryError : undefined}>
                    <Input value={form.category_name} onChange={(e) => set('category_name', e.target.value)} placeholder="e.g. Standard single" maxLength={80} />
                  </Field>
                  {/* Price and how it's charged sit together, so no field is left alone in a row */}
                  <FormGrid>
                    <Field label="Price" help="For example 1,200.00" error={tried3 ? priceError : undefined}>
                      <MoneyInput
                        type="number"
                        min={0}
                        step={0.01}
                        currencySymbol={currencySymbol}
                        value={form.base_rate_ghs}
                        onChange={(e) => set('base_rate_ghs', e.target.value)}
                      />
                    </Field>
                    <Field label="Charged">
                      <NativeSelect value={form.rate_unit} onChange={(e) => set('rate_unit', e.target.value as FormData['rate_unit'])}>
                        {RATE_UNITS.map((u) => <option key={u.value} value={u.value}>{u.label}</option>)}
                      </NativeSelect>
                    </Field>
                  </FormGrid>
                  <RoomPhotosField
                    tenantId={tenantId}
                    value={form.room_image_urls}
                    onChange={(urls) => set('room_image_urls', urls)}
                  />
                </FormSection>

                <FormSection title="First room">
                  <Field label="Room number" help="For example 101, A1 or G-01" error={tried3 ? roomError : undefined}>
                    <Input value={form.room_number} onChange={(e) => set('room_number', e.target.value)} placeholder="e.g. 101" maxLength={20} />
                  </Field>
                  <FormGrid>
                    <Field label="Block or wing" optional>
                      <Input value={form.block} onChange={(e) => set('block', e.target.value)} placeholder="e.g. Block A" maxLength={50} />
                    </Field>
                    <Field label="Floor" optional help="0 is the ground floor">
                      <Input type="number" inputMode="numeric" min={0} max={100} value={form.floor} onChange={(e) => set('floor', e.target.value)} placeholder="e.g. 1" />
                    </Field>
                  </FormGrid>
                </FormSection>
              </div>

              {error && <Alert tone="danger" className="mt-5">{error}</Alert>}

              <WizardFooter
                onBack={back}
                nextLabel={submitting ? 'Setting up…' : 'Finish setup'}
                loading={submitting}
                onNext={tryFinish}
                problem={tried3 && (categoryError || priceError || roomError) ? 'Fix the highlighted fields to finish.' : undefined}
              />
            </>
          )}

          {/* ── Step 4: Done ─────────────────────────────────────────── */}
          {currentStep.key === 'done' && (
            <div className="flex flex-col gap-5">
              <div className="flex items-start gap-4">
                <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-success-subtle text-success" aria-hidden="true">
                  <CheckCircle2 className="size-6" />
                </div>
                <div>
                  <h1 className="font-display text-xl font-semibold leading-7 tracking-[-0.015em] text-text-primary sm:text-2xl sm:leading-8">You’re all set</h1>
                  <p className="mt-1 text-sm text-text-secondary">
                    <span className="font-medium text-text-primary">{form.name}</span> is ready to take bookings. Here are your links.
                  </p>
                </div>
              </div>

              <ul className="divide-y divide-border-muted rounded-lg border border-border bg-surface">
                <LinkRow
                  label="Your booking page (share this with guests)"
                  href={getBookingUrl()}
                  display={publicAddress('/book')}
                />
                <LinkRow
                  label={isPaidPlan ? 'Your dashboard (finish your plan here)' : 'Your dashboard'}
                  href={getDashboardUrl()}
                  display={publicAddress('/dashboard')}
                />
              </ul>

              <section className="rounded-lg border border-border bg-surface">
                <h2 className="border-b border-border-muted px-4 py-3 text-sm font-semibold text-text-primary">Suggested next steps</h2>
                <ol className="divide-y divide-border-muted">
                  {[
                    ['Add more rooms', '/rooms'],
                    ['Add your first occupant', '/occupants'],
                    ['Take your first booking', '/bookings/new'],
                    ['Upload your logo', '/settings/branding'],
                    ['Invite your staff', '/staff'],
                  ].map(([what, path], i) => (
                    <li key={what}>
                      <a
                        href={appLink(path)}
                        className="flex min-h-12 items-center gap-3 px-4 py-2.5 text-sm text-text-primary transition-colors hover:bg-surface-raised"
                      >
                        <span className="num flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-sunken text-xs font-medium text-text-secondary" aria-hidden="true">{i + 1}</span>
                        <span className="flex-1 font-medium">{what}</span>
                        <ChevronRight className="size-4 text-text-tertiary" aria-hidden="true" />
                      </a>
                    </li>
                  ))}
                </ol>
              </section>

              {form.custom_domain ? (
                <section className="rounded-lg border border-border bg-surface">
                  <div className="flex items-center justify-between gap-3 border-b border-border-muted px-4 py-3">
                    <h2 className="flex min-w-0 items-center gap-2 text-sm font-semibold text-text-primary">
                      <Globe className="size-4 shrink-0 text-text-secondary" aria-hidden="true" />
                      <span className="truncate">Connect <span className="font-mono">{form.custom_domain}</span></span>
                    </h2>
                    <StatusBadge status="pending" label="Not connected yet" />
                  </div>
                  <div className="flex flex-col gap-3 p-4">
                    <p className="text-[13px] text-text-secondary">
                      Sign in where you bought your domain (for example GoDaddy, Namecheap or Cloudflare) and add this one
                      setting. If someone else manages your domain, send them this:
                    </p>
                    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 rounded-md border border-border bg-surface-raised p-3 text-[13px]">
                      <dt className="text-text-secondary">Type</dt>
                      <dd className="font-mono text-text-primary">CNAME</dd>
                      <dt className="text-text-secondary">Name</dt>
                      <dd className="font-mono text-text-primary">{form.custom_domain.split('.').length > 2 ? form.custom_domain.split('.')[0] : '@'}</dd>
                      <dt className="text-text-secondary">Points to</dt>
                      <dd className="break-all font-mono text-text-primary">cname.vercel-dns.com</dd>
                    </dl>
                    <p className="text-[13px] text-text-tertiary">It can take up to 2 days to start working. Your links above work in the meantime.</p>
                  </div>
                </section>
              ) : (
                <Alert tone="neutral" icon={<Globe />} title="Want your own web address?">
                  You can use an address you already own, with no platform name in it, any time from{' '}
                  <a href={appLink('/settings/domain')} className="font-medium text-brand-text underline-offset-4 hover:underline">Settings › Custom domain</a>.
                </Alert>
              )}

              {/* Same sticky footer as the steps, so the next action is always in view on a phone */}
              <WizardFooter
                hint="You can find these links again in Settings."
                nextLabel={isPaidPlan ? `Subscribe to ${finalPlan}` : 'Go to dashboard'}
                nextIcon={<ArrowRight />}
                onNext={() => {
                  const url = getDashboardNavTarget()
                  if (isLocalhost || isFixedAppHost) router.push(url)
                  else window.location.href = url
                }}
              />
            </div>
          )}
        </main>
      </div>
    </div>
  )
}

/* ── Sub-components ─────────────────────────────────────────────────── */

const CURRENCY_SYMBOLS: Record<string, string> = { GHS: 'GH₵', USD: '$', NGN: '₦', KES: 'KSh' }

function StepHeader({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="mb-6">
      <h1 className="font-display text-xl font-semibold leading-7 tracking-[-0.015em] text-text-primary sm:text-2xl sm:leading-8">{title}</h1>
      <p className="mt-1.5 text-sm text-text-secondary">{sub}</p>
    </div>
  )
}

function SlugInput({
  suffix,
  value,
  onChange,
  placeholder,
  status,
}: {
  suffix: string
  value: string
  onChange: (v: string) => void
  placeholder: string
  status: 'idle' | 'checking' | 'available' | 'taken'
}) {
  const field = useField()
  return (
    <div
      className={cn(
        'flex h-11 w-full items-stretch overflow-hidden rounded-md border bg-surface transition-[border-color,box-shadow] duration-fast md:h-9',
        'focus-within:border-brand-text focus-within:ring-[3px] focus-within:ring-brand-text/20',
        status === 'taken' ? 'border-danger focus-within:ring-danger/20' : 'border-border-input hover:border-text-tertiary',
      )}
    >
      <input
        id={field?.id}
        aria-describedby={field?.describedBy}
        aria-invalid={status === 'taken' || undefined}
        className="min-w-0 flex-1 bg-transparent px-3 text-base text-text-primary outline-none placeholder:text-text-placeholder md:text-sm"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        maxLength={40}
        autoCapitalize="none"
        spellCheck={false}
      />
      <span className="flex max-w-[50%] shrink-0 items-center truncate border-l border-border bg-surface-sunken px-3 text-[13px] text-text-secondary" aria-hidden="true">
        {suffix}
      </span>
    </div>
  )
}

/** A full address with Copy and Open. */
function LinkRow({ label, href, display }: { label: string; href: string; display: string }) {
  const [copied, setCopied] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(display)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* clipboard blocked: the address is still selectable */
    }
  }
  return (
    <li className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-3">
      <div className="min-w-0 flex-1">
        <p className="text-[13px] text-text-secondary">{label}</p>
        <a href={href} target="_blank" rel="noopener noreferrer" className="mt-0.5 block text-sm font-medium text-brand-text underline-offset-4 [overflow-wrap:anywhere] hover:underline">
          {display}
        </a>
      </div>
      <Button variant="secondary" size="sm" leadingIcon={copied ? <Check /> : <Copy />} onClick={copy} className="self-start sm:self-auto">
        <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
      </Button>
    </li>
  )
}

function UploadRow({
  label,
  hint,
  preview,
  onRemove,
  removeLabel,
  buttonLabel,
  loading,
  onPick,
  status,
}: {
  label: string
  hint: string
  preview: React.ReactNode
  onRemove?: () => void
  removeLabel: string
  buttonLabel: string
  loading: boolean
  onPick: () => void
  status: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
      {/* Phones: image above the text. Wider: a fixed media column so every row's text starts at the same x */}
      <div className="shrink-0 sm:w-24">
        <div className="relative inline-block align-top">
        {preview}
        {onRemove && (
          <button
            type="button"
            onClick={onRemove}
            aria-label={removeLabel}
            className="absolute -top-2 -right-2 flex size-7 items-center after:absolute after:-inset-2 after:content-[''] justify-center rounded-full border border-border bg-surface text-text-secondary shadow-sm transition-colors hover:text-danger"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        )}
        </div>
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-text-primary">
          {label} <span className="font-normal text-text-tertiary">(optional)</span>
        </p>
        <p className="mt-0.5 text-[13px] text-text-tertiary">{hint}</p>
        {/* Hint always under the button, so every row has the same layout */}
        <div className="mt-3 flex flex-col items-start gap-2">
          <Button variant="secondary" size="sm" leadingIcon={<Upload />} loading={loading} onClick={onPick}>
            {buttonLabel}
          </Button>
          <span className="text-[13px] text-text-tertiary">{status}</span>
        </div>
      </div>
    </div>
  )
}

function WizardFooter({
  onBack,
  onNext,
  nextLabel = 'Continue',
  loading = false,
  problem,
  hint,
  nextIcon,
}: {
  onBack?: () => void
  onNext?: () => void
  nextLabel?: string
  loading?: boolean
  /** Why the step can't go on yet (shown after a tap, never by disabling) */
  problem?: string
  /** Quiet line beside the buttons (desktop) when there's no problem to show */
  hint?: string
  nextIcon?: React.ReactNode
}) {
  // Keep focused fields out from under the sticky footer (WCAG 2.4.11):
  // publish the footer's height so the page's scroll padding can match it.
  const nextRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const footer = nextRef.current?.parentElement?.parentElement
    if (!footer || typeof ResizeObserver === 'undefined') return
    const root = document.documentElement
    const ro = new ResizeObserver(() => root.style.setProperty('--wizard-footer-h', `${footer.offsetHeight}px`))
    ro.observe(footer)
    return () => { ro.disconnect(); root.style.removeProperty('--wizard-footer-h') }
  }, [])
  return (
    <FormFooter
      start={
        problem ? (
          <span role="alert" className="flex items-center gap-1.5 font-medium text-danger">
            <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
            {problem}
          </span>
        ) : onBack ? undefined : (
          <span className="hidden sm:inline">{hint ?? 'You can change all of this later in Settings.'}</span>
        )
      }
    >
      {/* DOM order = visual order: Back first (left, ⅓ on phones via FormFooter), main action last */}
      {onBack && (
        <Button variant="secondary" leadingIcon={<ChevronLeft />} onClick={onBack}>
          Back
        </Button>
      )}
      {onNext && (
        <Button ref={nextRef} onClick={onNext} loading={loading} trailingIcon={nextIcon ?? <ChevronRight />} className="sm:min-w-[9rem]">
          {nextLabel}
        </Button>
      )}
    </FormFooter>
  )
}
