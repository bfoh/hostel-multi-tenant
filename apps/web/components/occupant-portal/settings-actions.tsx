'use client'

import { useState } from 'react'
import { KeyRound, Loader2, CheckCircle2, Mail, Phone, Send } from 'lucide-react'
import { ListRow } from '@/components/ui/list-row'
import { PortalSection, portalListCls } from './page-header'

interface Props {
  /** Kept for callers; the colour now comes from <PropertyTheme>. */
  color?:       string
  supportPhone: string | null
  supportEmail: string | null
  hostelName:   string
}

export function SettingsActions({ supportPhone, supportEmail, hostelName }: Props) {
  const [pwState, setPwState] = useState<'idle' | 'loading' | 'sent' | 'error'>('idle')
  const [pwError, setPwError] = useState('')

  async function requestPasswordReset() {
    setPwState('loading')
    setPwError('')
    try {
      const res = await fetch('/api/occupant/settings/reset-password', { method: 'POST' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed to send reset email')
      setPwState('sent')
    } catch (e: any) {
      setPwError(e.message)
      setPwState('error')
    }
  }

  return (
    <div className="space-y-6">
      <PortalSection id="sign-in" title="Sign-in">
        <ul role="list" className={portalListCls}>
        <ListRow href="/occupant-portal/settings/update-password" leading={<KeyRound />} title="Change password" subtitle="Set a new one now" />
        {pwState === 'sent' ? (
          <li role="status" className="flex min-h-16 items-center gap-3 px-4 py-2.5">
            <CheckCircle2 className="size-5 shrink-0 text-success" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-medium text-text-primary">Check your email</span>
              <span className="mt-0.5 block text-[13px] text-text-tertiary">We sent you a link to set a new password.</span>
            </span>
          </li>
        ) : (
          <li>
            <button
              type="button"
              onClick={requestPasswordReset}
              disabled={pwState === 'loading'}
              aria-busy={pwState === 'loading' || undefined}
              className="flex min-h-16 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors duration-fast hover:bg-surface-raised active:bg-surface-sunken disabled:opacity-60"
            >
              {pwState === 'loading'
                ? <Loader2 className="size-5 shrink-0 animate-spin text-text-secondary" aria-hidden="true" />
                : <Send className="size-5 shrink-0 text-text-secondary" aria-hidden="true" />}
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-medium text-text-primary">Email me a reset link</span>
                <span className={pwState === 'error' ? 'mt-0.5 block text-[13px] text-danger' : 'mt-0.5 block text-[13px] text-text-tertiary'} role={pwState === 'error' ? 'alert' : undefined}>
                  {pwState === 'error' ? pwError : 'If you’d rather set it from your inbox'}
                </span>
              </span>
            </button>
          </li>
        )}
        </ul>
      </PortalSection>

      {(supportPhone || supportEmail) && (
        <PortalSection title="Help">
          <ul role="list" className={portalListCls}>
            {supportPhone && <ListRow href={`tel:${supportPhone}`} leading={<Phone />} title="Call reception" subtitle={supportPhone} />}
            {supportEmail && <ListRow href={`mailto:${supportEmail}`} leading={<Mail />} title="Email the property" subtitle={supportEmail} />}
          </ul>
          <p className="text-[13px] text-text-tertiary">For changes to your email or ID, contact {hostelName} directly.</p>
        </PortalSection>
      )}
    </div>
  )
}
