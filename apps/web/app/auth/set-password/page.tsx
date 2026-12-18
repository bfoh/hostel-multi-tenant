'use client'

/**
 * /auth/set-password
 *
 * Lands here after a magic-link sign-in (staff or owner who was invited but
 * hasn't picked a password yet). The user already has an active Supabase
 * session at this point — we just need to attach a password and forward them
 * to their actual portal.
 *
 * The `?next=` query param controls the post-set destination so the same
 * page works for /dashboard, /staff-portal, /occupant-portal, etc.
 */

import { useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { AuthLoading } from '@/components/auth/auth-ui'
import { SetPasswordView } from '@/components/auth/set-password-view'

export default function SetPasswordPage() {
  const router       = useRouter()
  const searchParams = useSearchParams()
  const next         = searchParams.get('next') || '/dashboard'

  const [email,    setEmail]    = useState<string>('')
  const [password, setPassword] = useState('')
  const [confirm,  setConfirm]  = useState('')
  const [error,    setError]    = useState('')
  const [busy,     setBusy]     = useState(false)
  const [ready,    setReady]    = useState(false)

  // Make sure the user actually has a session before showing the form.
  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) {
        // No session — bounce back to login. Preserve next so they can come
        // back here after they get a fresh invite.
        window.location.href = `/login?next=${encodeURIComponent(`/auth/set-password?next=${encodeURIComponent(next)}`)}`
        return
      }
      setEmail(user.email ?? '')
      setReady(true)
    })
  }, [next])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (password.length < 8) { setError('Password must be at least 8 characters.'); return }
    if (!/[A-Z]/.test(password)) { setError('Include at least one uppercase letter.'); return }
    if (!/[0-9]/.test(password)) { setError('Include at least one number.'); return }
    if (password !== confirm) { setError('Passwords do not match.'); return }

    setBusy(true)
    try {
      const supabase = createClient()
      const { error: updateErr } = await supabase.auth.updateUser({ 
        password,
        data: { must_change_password: false }
      })
      if (updateErr) throw updateErr
      // Hard navigation so middleware re-reads the session cookies fresh.
      window.location.href = next
    } catch (err: any) {
      setError(err?.message ?? 'Could not set password. Try again.')
    } finally {
      setBusy(false)
    }
  }

  if (!ready) return <AuthLoading />

  return (
    <SetPasswordView
      email={email}
      password={password}
      confirm={confirm}
      error={error}
      busy={busy}
      onPassword={setPassword}
      onConfirm={setConfirm}
      onSubmit={submit}
    />
  )
}
