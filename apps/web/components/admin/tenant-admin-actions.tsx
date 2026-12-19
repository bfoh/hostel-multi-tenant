'use client'

import { useId, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Eye, Mail, RefreshCw, Store, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Alert } from '@/components/ui/alert'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/field'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useConfirm } from '@/components/ui/confirm-dialog'

interface Props {
  tenantId: string
  tenantSlug: string
  currentStatus: string
  listedPublicly: boolean
  businessType: 'hostel' | 'hotel'
  accommodationType: 'hotel' | 'apartment'
}

export function TenantAdminActions({ tenantId, tenantSlug, currentStatus, listedPublicly, businessType, accommodationType }: Props) {
  const router = useRouter()
  const confirm = useConfirm()
  const deleteId = useId()
  const [loading, setLoading] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [confirmText, setConfirmText] = useState('')
  const [deleting, setDeleting] = useState(false)

  async function changeStatus(newStatus: string) {
    setLoading(newStatus)
    setError(null)
    try {
      const res = await fetch(`/api/admin/tenants/${tenantId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      })
      if (!res.ok) {
        const j = await res.json()
        setError(j.error ?? 'Failed to update status')
      } else {
        router.refresh()
      }
    } catch {
      setError('Network error')
    } finally {
      setLoading(null)
    }
  }

  async function toggleListedPublicly() {
    setLoading('listed_publicly')
    setError(null)
    try {
      const res = await fetch(`/api/admin/tenants/${tenantId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listed_publicly: !listedPublicly }),
      })
      if (!res.ok) {
        const j = await res.json()
        setError(j.error ?? 'Failed to update listing visibility')
      } else {
        router.refresh()
      }
    } catch {
      setError('Network error')
    } finally {
      setLoading(null)
    }
  }

  async function switchBusinessType() {
    const next = businessType === 'hotel' ? 'hostel' : 'hotel'
    if (!(await confirm({
      title: `Switch this property from ${businessType} to ${next}?`,
      description:
        `This changes which marketplace they're listed on and can leave an ` +
        `existing subscription plan mismatched with the new vertical. Check ` +
        `Billing after switching.`,
      confirmLabel: `Switch to ${next}`,
    }))) return

    setLoading('business_type')
    setError(null)
    try {
      const res = await fetch(`/api/admin/tenants/${tenantId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ business_type: next }),
      })
      if (!res.ok) {
        const j = await res.json()
        setError(j.error ?? 'Failed to switch business type')
      } else {
        router.refresh()
      }
    } catch {
      setError('Network error')
    } finally {
      setLoading(null)
    }
  }

  async function switchAccommodationType() {
    const next = accommodationType === 'hotel' ? 'apartment' : 'hotel'
    if (!(await confirm({
      title: `Switch the marketplace category from ${accommodationType} to ${next}?`,
      confirmLabel: `Switch to ${next}`,
    }))) return

    setLoading('accommodation_type')
    setError(null)
    try {
      const res = await fetch(`/api/admin/tenants/${tenantId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accommodation_type: next }),
      })
      if (!res.ok) {
        const j = await res.json()
        setError(j.error ?? 'Failed to switch accommodation type')
      } else {
        router.refresh()
      }
    } catch {
      setError('Network error')
    } finally {
      setLoading(null)
    }
  }

  async function impersonate() {
    setLoading('impersonate')
    setError(null)
    try {
      const res = await fetch(`/api/admin/impersonate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenantId, tenantSlug }),
      })
      if (!res.ok) {
        const j = await res.json()
        setError(j.error ?? 'Failed to impersonate')
      } else {
        // Redirect to dashboard as this tenant
        window.location.href = '/dashboard'
      }
    } catch {
      setError('Network error')
    } finally {
      setLoading(null)
    }
  }

  async function deleteTenant() {
    if (confirmText !== tenantSlug) return
    setDeleting(true)
    setError(null)
    try {
      const res = await fetch(`/api/admin/tenants/${tenantId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmSlug: confirmText }),
      })
      if (!res.ok) {
        const j = await res.json()
        setError(j.error ?? 'Failed to delete tenant')
        setDeleting(false)
        return
      }
      router.push('/admin/tenants')
    } catch {
      setError('Network error')
      setDeleting(false)
    }
  }

  async function resendTrialEmail() {
    if (!(await confirm({
      title: 'Send the trial-ended email again?',
      description: 'The owner gets the same “Your trial has ended” email the nightly job sends, with a link to choose a plan.',
      confirmLabel: 'Send email',
    }))) return
    setLoading('trial_email')
    setError(null)
    setNotice(null)
    try {
      const res = await fetch(`/api/admin/tenants/${tenantId}/trial-email`, { method: 'POST' })
      const j = await res.json().catch(() => ({}))
      if (!res.ok) setError(j.error ?? 'Couldn’t send the email')
      else setNotice(`Sent to ${j.sentTo}.`)
    } catch {
      setError('Network error')
    } finally {
      setLoading(null)
    }
  }

  const busy = loading !== null

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle as="h2">Actions</CardTitle>
          <CardDescription>Changes apply immediately.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          {error && <Alert tone="danger">{error}</Alert>}
          {notice && <Alert tone="success">{notice}</Alert>}

          <div className="flex flex-col gap-2">
            <p className="text-[13px] font-medium text-text-secondary">Account status</p>
            <div className="flex flex-wrap gap-2">
              {currentStatus !== 'active' && (
                <Button onClick={() => changeStatus('active')} disabled={busy} loading={loading === 'active'}>
                  Activate
                </Button>
              )}
              {currentStatus !== 'trial' && (
                <Button variant="secondary" onClick={() => changeStatus('trial')} disabled={busy} loading={loading === 'trial'}>
                  Revert to trial
                </Button>
              )}
              {currentStatus !== 'suspended' && (
                <Button variant="danger-outline" onClick={() => changeStatus('suspended')} disabled={busy} loading={loading === 'suspended'}>
                  Suspend
                </Button>
              )}
              {currentStatus !== 'cancelled' && (
                <Button variant="danger-outline" onClick={() => changeStatus('cancelled')} disabled={busy} loading={loading === 'cancelled'}>
                  Cancel account
                </Button>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <p className="text-[13px] font-medium text-text-secondary">Marketplace</p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                leadingIcon={<Store />}
                onClick={toggleListedPublicly}
                disabled={busy}
                loading={loading === 'listed_publicly'}
              >
                {listedPublicly ? 'Unlist from marketplace' : 'List on marketplace'}
              </Button>
              <Button
                variant="secondary"
                leadingIcon={<RefreshCw />}
                onClick={switchBusinessType}
                disabled={busy}
                loading={loading === 'business_type'}
              >
                {`Switch to ${businessType === 'hotel' ? 'hostel' : 'hotel'}`}
              </Button>
              {businessType === 'hotel' && (
                <Button
                  variant="secondary"
                  leadingIcon={<RefreshCw />}
                  onClick={switchAccommodationType}
                  disabled={busy}
                  loading={loading === 'accommodation_type'}
                >
                  {`Switch to ${accommodationType === 'hotel' ? 'apartment' : 'hotel'} listing`}
                </Button>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <p className="text-[13px] font-medium text-text-secondary">Support</p>
            <div>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" leadingIcon={<Eye />} onClick={impersonate} disabled={busy} loading={loading === 'impersonate'}>
                  View as this property
                </Button>
                {currentStatus === 'trial_expired' && (
                  <Button variant="secondary" leadingIcon={<Mail />} onClick={resendTrialEmail} disabled={busy} loading={loading === 'trial_email'}>
                    Resend trial-ended email
                  </Button>
                )}
              </div>
            </div>
            <p className="text-[13px] text-text-tertiary">
              Opens the owner app with this property&apos;s data in your session. Leave with Exit in the bar at the top, or by logging out.
            </p>
          </div>
        </CardContent>
      </Card>

      <section aria-labelledby={`${deleteId}-h`} className="rounded-lg border border-danger-border bg-surface">
        <div className="border-b border-danger-border px-4 py-3.5 sm:px-5">
          <h2 id={`${deleteId}-h`} className="text-[15px] font-semibold text-danger">Danger zone</h2>
          <p className="mt-1 text-[13px] leading-[18px] text-text-secondary">
            Permanently deletes this property and everything tied to it: rooms, bookings, occupants, messages,
            staff, uploaded photos and documents. This can&apos;t be undone. Any live subscription is cancelled on
            Paystack first.
          </p>
        </div>
        <div className="flex flex-col gap-2 p-4 sm:p-5">
          <Label htmlFor={deleteId}>
            Type <span className="ref-number rounded bg-surface-sunken px-1 py-0.5">{tenantSlug}</span> to confirm
          </Label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              id={deleteId}
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder={`e.g. ${tenantSlug}`}
              aria-describedby={`${deleteId}-why`}
              autoComplete="off"
              spellCheck={false}
              className="sm:max-w-xs"
            />
            <Button
              variant="danger"
              leadingIcon={<Trash2 />}
              onClick={deleteTenant}
              disabled={confirmText !== tenantSlug}
              loading={deleting}
            >
              Delete permanently
            </Button>
          </div>
          <p id={`${deleteId}-why`} className="text-[13px] leading-[18px] text-text-secondary" aria-live="polite">
            {confirmText === tenantSlug
              ? 'Ready. Pressing the button deletes everything straight away.'
              : 'The button turns on when the web address above is typed exactly.'}
          </p>
        </div>
      </section>
    </div>
  )
}
