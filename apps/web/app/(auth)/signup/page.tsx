'use client'

import { useState, useEffect, useMemo } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { CheckCircle2, XCircle, Loader2 } from 'lucide-react'

import { PasswordInput } from '@/components/ui/password-input'
import {
  AuthAlert,
  AuthHeading,
  AuthStatusIcon,
  FieldError,
  authInputClass,
  authLabelClass,
  authPasswordToggleClass,
  authLinkClass,
  authPrimaryButtonClass,
  fieldA11y,
} from '@/components/auth/auth-ui'

const VALID_PLANS = ['starter', 'growth', 'hotel_starter', 'hotel_growth', 'trial'] as const
type SelectedPlan = typeof VALID_PLANS[number]
const VALID_INTERVALS = ['monthly', 'quarterly', 'biannual', 'annual'] as const
type SelectedInterval = typeof VALID_INTERVALS[number]
const VALID_BUSINESS_TYPES = ['hostel', 'hotel'] as const
type BusinessType = typeof VALID_BUSINESS_TYPES[number]
// Prices here are duplicated from lib/platform-plans.ts (pre-existing drift,
// not introduced by the hotel additions — see that file's own note on the
// three-copies-of-pricing-numbers issue). Hotel prices are placeholders,
// approved 2026-09-25 pending real market data.
const PLAN_LABEL: Record<SelectedPlan, string> = {
  starter:       'Starter — GH₵ 800 / month',
  growth:        'Growth — GH₵ 1,000 / month',
  hotel_starter: 'Hotel Starter — GH₵ 1,200 / month',
  hotel_growth:  'Hotel Growth — GH₵ 1,600 / month',
  trial:         'Free trial',
}

const schema = z
  .object({
    hostelName: z.string().min(2, 'Enter your property’s name (at least 2 characters)'),
    email: z.string().email('Enter a valid email address'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Include at least one uppercase letter')
      .regex(/[0-9]/, 'Include at least one number'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })

type FormValues = z.infer<typeof schema>

function toSlug(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40)
}

export default function SignupPage() {
  const router = useRouter()
  const search = useSearchParams()
  const selectedPlan = useMemo<SelectedPlan | null>(() => {
    const p = search.get('plan') as SelectedPlan | null
    return p && (VALID_PLANS as readonly string[]).includes(p) ? p : null
  }, [search])
  const selectedInterval = useMemo<SelectedInterval | null>(() => {
    const i = search.get('billing') as SelectedInterval | null
    return i && (VALID_INTERVALS as readonly string[]).includes(i) ? i : null
  }, [search])
  const businessType = useMemo<BusinessType>(() => {
    const t = search.get('type') as BusinessType | null
    return t && (VALID_BUSINESS_TYPES as readonly string[]).includes(t) ? t : 'hostel'
  }, [search])
  const isHotel = businessType === 'hotel'
  const nounSingular    = isHotel ? 'hotel'  : 'hostel'
  const nounCapitalized = isHotel ? 'Hotel'  : 'Hostel'

  const [serverError, setServerError] = useState<string | null>(null)
  const [success, setSuccess]         = useState(false)
  const [sentTo, setSentTo]           = useState('')
  const [resend, setResend]           = useState<'idle' | 'sending' | 'sent'>('idle')
  const [website, setWebsite]         = useState('') // honeypot, people never see it
  const [slugPreview, setSlugPreview] = useState('')
  const [slugStatus, setSlugStatus]   = useState<'idle' | 'checking' | 'available' | 'taken'>('idle')

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  const hostelName = watch('hostelName', '')

  useEffect(() => {
    const slug = toSlug(hostelName)
    setSlugPreview(slug)
    if (slug.length < 2) { setSlugStatus('idle'); return }

    setSlugStatus('checking')
    const timer = setTimeout(async () => {
      try {
        const res  = await fetch(`/api/onboarding/check-slug?slug=${encodeURIComponent(slug)}`)
        const data = await res.json()
        setSlugStatus(data.available ? 'available' : 'taken')
      } catch {
        setSlugStatus('idle')
      }
    }, 500)
    return () => clearTimeout(timer)
  }, [hostelName])

  async function onSubmit(values: FormValues) {
    setServerError(null)

    const res = await fetch('/api/auth/signup', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email:        values.email,
        password:     values.password,
        hostelName:   values.hostelName,
        selectedPlan: selectedPlan ?? null,
        selectedInterval: selectedInterval ?? null,
        businessType,
        website,
      }),
    })

    const data = await res.json().catch(() => ({}))

    if (!res.ok) {
      setServerError(data.error ?? 'Something went wrong. Please try again.')
      return
    }

    setSentTo(values.email.trim())
    setSuccess(true)
  }

  async function resendEmail() {
    setResend('sending')
    await fetch('/api/auth/resend-confirmation', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ email: sentTo }),
    }).catch(() => {})
    setResend('sent')
  }

  /* ── Success state ────────────────────────────────────────────── */
  if (success) {
    return (
      <div className="space-y-5" role="status">
        <AuthStatusIcon>
          <svg className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </AuthStatusIcon>
        <AuthHeading
          title="Check your email"
          subtitle={<>We’ve sent a confirmation link to <strong className="break-all text-bd-ink">{sentTo}</strong>. Click it to activate your account and start setting up your {nounSingular}.</>}
        />
        <div className="space-y-2 rounded-2xl bg-bd-lilac p-4 text-[15px] leading-relaxed text-bd-ink">
          <p className="font-semibold">Can’t see it?</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>It comes from <strong>Beddilo</strong> with the subject “Confirm your … account”.</li>
            <li>Look in <strong>Spam</strong> and, in Gmail, the <strong>Promotions</strong> or <strong>Updates</strong> tab.</li>
            <li>It can take a minute or two to arrive.</li>
          </ul>
          <button
            type="button"
            onClick={resendEmail}
            disabled={resend !== 'idle'}
            className={`${authLinkClass} inline-flex min-h-[44px] items-center text-[15px] disabled:opacity-70`}
          >
            {resend === 'sending' ? 'Sending…' : resend === 'sent' ? 'Sent again. Give it a minute.' : 'Send it again'}
          </button>
        </div>
        <Link href="/login" className={`${authLinkClass} inline-flex min-h-[44px] items-center text-[15px]`}>
          ← Back to sign in
        </Link>
      </div>
    )
  }

  const appDomain = (process.env.NEXT_PUBLIC_APP_DOMAIN ?? 'beddilo.com').replace(/^https?:\/\//, '')

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-4">
        <AuthHeading
          title={selectedPlan === 'trial' || !selectedPlan ? 'Start your free trial' : 'Create your account'}
          subtitle={<>Set up your {nounSingular} in minutes. {selectedPlan === 'trial' || !selectedPlan ? 'No credit card required.' : 'You\u2019ll subscribe after email confirmation.'}</>}
        />
        {selectedPlan && (
          <p className="inline-flex min-h-[36px] items-center gap-2 rounded-full bg-bd-lilac px-3.5 text-[14px] font-semibold text-bd-ink">
            {/* The peach "pillow": Beddilo's mark for the chosen option */}
            <span className="h-2 w-4 shrink-0 rounded-full bg-bd-peach" aria-hidden="true" />
            {PLAN_LABEL[selectedPlan]}
          </p>
        )}
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        {/* Honeypot: hidden from people and screen readers; bots fill it. */}
        <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
          <label htmlFor="website">Website</label>
          <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
        </div>
        {/* Hostel name */}
        <div>
          <label htmlFor="hostelName" className={`${authLabelClass} mb-2`}>
            {nounCapitalized} name
          </label>
          <input
            id="hostelName"
            type="text"
            autoComplete="organization"
            autoFocus
            {...register('hostelName')}
            {...fieldA11y('hostelName', !!errors.hostelName)}
            className={authInputClass}
            placeholder={isHotel ? 'e.g. Grand Plaza Hotel' : 'e.g. Acacia Hostel'}
          />
          <FieldError id="hostelName" message={errors.hostelName?.message} />

          {/* Slug preview */}
          {slugPreview.length >= 2 && (
            <div
              className="mt-2.5 flex items-center gap-1.5 rounded-2xl bg-bd-lilac px-4 py-3 text-[14px]"
              aria-live="polite"
            >
              <span className="shrink-0 text-bd-slate">Your URL:</span>
              <span className="min-w-0 truncate font-mono font-medium text-bd-ink">
                {slugPreview}.{appDomain}
              </span>
              {slugStatus === 'checking' && (
                <Loader2 className="ml-auto h-3.5 w-3.5 shrink-0 animate-spin text-bd-slate motion-reduce:animate-none" aria-label="Checking availability" />
              )}
              {slugStatus === 'available' && (
                <span className="ml-auto inline-flex shrink-0 items-center gap-1 font-medium text-bd-success">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  available
                </span>
              )}
              {slugStatus === 'taken' && (
                <span className="ml-auto inline-flex shrink-0 items-center gap-1 font-medium text-bd-danger">
                  <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  taken
                </span>
              )}
            </div>
          )}
        </div>

        {/* Email */}
        <div>
          <label htmlFor="email" className={`${authLabelClass} mb-2`}>
            Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            {...register('email')}
            {...fieldA11y('email', !!errors.email)}
            className={authInputClass}
            placeholder={isHotel ? 'e.g. kwame@grandplazahotel.com' : 'e.g. kwame@acaciahostel.com'}
          />
          <FieldError id="email" message={errors.email?.message} />
        </div>

        {/* Password */}
        <div>
          <label htmlFor="password" className={`${authLabelClass} mb-2`}>
            Password
          </label>
          <PasswordInput
            buttonClassName={authPasswordToggleClass}
            id="password"
            autoComplete="new-password"
            {...register('password')}
            aria-invalid={!!errors.password || undefined}
            aria-describedby={errors.password ? 'password-error' : 'password-hint'}
            className={authInputClass}
          />
          {errors.password ? (
            <FieldError id="password" message={errors.password.message} />
          ) : (
            <p id="password-hint" className="mt-2 text-[14px] leading-snug text-bd-slate">
              At least 8 characters, with one uppercase letter and one number.
            </p>
          )}
        </div>

        {/* Confirm password */}
        <div>
          <label htmlFor="confirmPassword" className={`${authLabelClass} mb-2`}>
            Confirm password
          </label>
          <PasswordInput
            buttonClassName={authPasswordToggleClass}
            id="confirmPassword"
            autoComplete="new-password"
            {...register('confirmPassword')}
            {...fieldA11y('confirmPassword', !!errors.confirmPassword)}
            className={authInputClass}
          />
          <FieldError id="confirmPassword" message={errors.confirmPassword?.message} />
        </div>

        {serverError && <AuthAlert>{serverError}</AuthAlert>}

        <button
          type="submit"
          disabled={isSubmitting || slugStatus === 'taken'}
          className={authPrimaryButtonClass}
        >
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
          {isSubmitting ? 'Creating account\u2026' : 'Create account'}
        </button>
        {slugStatus === 'taken' && (
          <p className="-mt-2 text-[14px] leading-snug text-bd-danger" role="status">
            That web address is taken. Change the property name above to pick another.
          </p>
        )}

        <p className="text-center text-[13px] leading-relaxed text-bd-slate">
          By signing up you agree to our{' '}
          <Link href="/terms" className="bd-focus relative rounded font-medium text-bd-violet underline decoration-bd-violet/30 underline-offset-4 after:absolute after:-inset-x-1 after:-inset-y-3 after:content-[''] hover:decoration-current">Terms</Link>
          {' '}and{' '}
          <Link href="/privacy" className="bd-focus relative rounded font-medium text-bd-violet underline decoration-bd-violet/30 underline-offset-4 after:absolute after:-inset-x-1 after:-inset-y-3 after:content-[''] hover:decoration-current">Privacy Policy</Link>.
        </p>
      </form>

      <p className="text-center text-[15px] text-bd-slate">
        Already have an account?{' '}
        <Link href="/login" className={authLinkClass}>
          Sign in
        </Link>
      </p>
    </div>
  )
}
