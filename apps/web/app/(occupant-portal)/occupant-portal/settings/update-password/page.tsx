'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Loader2, CheckCircle2 } from 'lucide-react'
import { Field } from '@/components/ui/field'
import { PasswordInput } from '@/components/ui/password-input'
import { controlVariants } from '@/components/ui/input'
import { PortalPageHeader } from '@/components/occupant-portal/page-header'

export default function UpdatePasswordPage() {
  const router = useRouter()

  const [password,  setPassword]  = useState('')
  const [confirm,   setConfirm]   = useState('')
  const [loading,   setLoading]   = useState(false)
  const [error,     setError]     = useState('')
  const [done,      setDone]      = useState(false)
  const [linkState, setLinkState] = useState<'idle' | 'loading' | 'sent' | 'error'>('idle')
  const [linkError, setLinkError] = useState('')

  // Same request as "Email me a reset link" on Profile.
  async function emailResetLink() {
    setLinkState('loading')
    setLinkError('')
    try {
      const res = await fetch('/api/occupant/settings/reset-password', { method: 'POST' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed to send reset email')
      setLinkState('sent')
    } catch (e: any) {
      setLinkError(e.message)
      setLinkState('error')
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')

    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }

    setLoading(true)
    try {
      const supabase = createClient()
      const { error: updateErr } = await supabase.auth.updateUser({ password })
      if (updateErr) throw new Error(updateErr.message)
      setDone(true)
      setTimeout(() => router.push('/occupant-portal'), 2500)
    } catch (e: any) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  if (done) {
    return (
      <div role="status" className="flex min-h-[50vh] flex-col items-center justify-center gap-3 px-4 text-center">
        <CheckCircle2 className="size-10 text-success" aria-hidden="true" />
        <div>
          <p className="text-lg font-semibold text-text-primary">Password changed</p>
          <p className="mt-1 text-sm text-text-secondary">Taking you back to the home screen…</p>
        </div>
      </div>
    )
  }

  const longEnough = password.length >= 8
  const matches    = confirm.length > 0 && password === confirm
  const ready      = longEnough && matches
  const hint = !longEnough
    ? `Use at least 8 characters${password.length > 0 ? ` (${8 - password.length} more)` : ''}.`
    : !confirm
      ? 'Now type it again to confirm.'
      : !matches
        ? 'The two passwords don’t match yet.'
        : 'Looks good.'

  const inputCls  = controlVariants({ size: 'lg' })
  const toggleCls = 'absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md text-text-secondary transition-colors hover:text-text-primary'

  return (
    <div className="max-w-md">
      <PortalPageHeader
        back={{ href: '/occupant-portal/profile', label: 'Profile' }}
        title="Change password"
        description="Choose a new password for signing in. A short phrase is easier to remember than random letters."
      />

      <form onSubmit={submit} noValidate className="space-y-4 rounded-xl border border-border bg-surface p-4">
        <Field label="New password" required>
          <PasswordInput
            autoComplete="new-password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
            minLength={8}
            className={inputCls}
            buttonClassName={toggleCls}
          />
        </Field>

        <Field label="Type it again" required>
          <PasswordInput
            autoComplete="new-password"
            value={confirm}
            onChange={e => setConfirm(e.target.value)}
            required
            className={inputCls}
            buttonClassName={toggleCls}
          />
        </Field>

        <p id="pw-hint" aria-live="polite" className={ready ? 'text-[13px] text-success' : 'text-[13px] text-text-secondary'}>
          {hint}
        </p>

        {error && <p role="alert" className="text-[13px] font-medium text-danger">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          aria-describedby="pw-hint"
          aria-busy={loading || undefined}
          className="prop-btn prop-ring w-full"
        >
          {loading && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          {loading ? 'Saving…' : 'Save new password'}
        </button>
      </form>

      <div className="mt-4 text-[13px] text-text-secondary" aria-live="polite">
        {linkState === 'sent' ? (
          <p className="flex min-h-11 items-center gap-2 text-text-primary">
            <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden="true" />
            Check your email for a link to set a new password.
          </p>
        ) : (
          <p>
            Rather get a link by email?{' '}
            <button
              type="button"
              onClick={emailResetLink}
              disabled={linkState === 'loading'}
              className="prop-ring inline-flex min-h-11 items-center gap-1.5 rounded font-medium text-prop-text underline-offset-4 hover:underline disabled:opacity-60"
            >
              {linkState === 'loading' && <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />}
              Email me a reset link
            </button>
          </p>
        )}
        {linkState === 'error' && <p role="alert" className="text-danger">{linkError}</p>}
      </div>
    </div>
  )
}
