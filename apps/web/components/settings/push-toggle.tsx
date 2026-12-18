'use client'

import { useState, useEffect } from 'react'
import { SwitchField } from '@/components/ui/switch'
import { FormSection } from '@/components/ui/form-layout'

/**
 * Browser push notification toggle.
 * Registers/unregisters a push subscription via /api/push/subscribe.
 * Shows a disabled pill with a hint when the browser or VAPID key isn't
 * available, so the row stays visually consistent with the other channel
 * toggles (SMS / Email / Mobile Money).
 */
export function PushToggle() {
  const [supported,  setSupported]  = useState(false)
  const [subscribed, setSubscribed] = useState(false)
  const [loading,    setLoading]    = useState(true)
  const [error,      setError]      = useState<string | null>(null)

  const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY

  useEffect(() => {
    if (typeof window === 'undefined') return
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !vapidKey) {
      setLoading(false)
      return
    }
    setSupported(true)

    navigator.serviceWorker.register('/sw.js')
      .then(async (reg) => {
        const sub = await reg.pushManager.getSubscription()
        setSubscribed(!!sub)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [vapidKey])

  async function toggle() {
    if (!supported || loading) return
    setLoading(true)
    setError(null)

    try {
      const reg = await navigator.serviceWorker.ready

      if (subscribed) {
        const sub = await reg.pushManager.getSubscription()
        if (sub) {
          await sub.unsubscribe()
          await fetch('/api/push/subscribe', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ endpoint: sub.endpoint }),
          })
        }
        setSubscribed(false)
      } else {
        const permission = await Notification.requestPermission()
        if (permission !== 'granted') {
          setError('Notification permission denied. Enable notifications in your browser settings.')
          return
        }
        const sub = await reg.pushManager.subscribe({
          userVisibleOnly:      true,
          applicationServerKey: urlBase64ToUint8Array(vapidKey!) as unknown as BufferSource,
        })
        await fetch('/api/push/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(sub.toJSON()),
        })
        setSubscribed(true)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update push notification settings')
    } finally {
      setLoading(false)
    }
  }

  const checked  = subscribed
  const disabled = !supported || loading

  return (
    <div className="rounded-lg border border-border bg-surface">
      <div className="px-4 sm:px-6">
        <FormSection layout="split" title="This device" description="Push alerts go to the browser you’re using now." className="py-6 first:pt-6">
          <SwitchField
            label="Push notifications"
            description="Browser alerts for urgent problems, new bookings and payments, even when this tab is closed."
            checked={checked}
            disabled={disabled}
            onCheckedChange={() => toggle()}
            aria-busy={loading || undefined}
          />
          {!supported && !loading && (
            <p className="text-[13px] text-text-secondary">
              Not available in this browser, or push isn&apos;t set up for this property.
            </p>
          )}
          {error && <p role="alert" className="text-[13px] text-danger">{error}</p>}
        </FormSection>
      </div>
    </div>
  )
}
// Converts base64url VAPID public key to Uint8Array for PushManager.subscribe
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64  = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw     = atob(base64)
  return Uint8Array.from([...raw].map(c => c.charCodeAt(0)))
}
