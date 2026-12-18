'use client'

import { useState } from 'react'
import { DELETE_CONFIRMATION } from '@/lib/account/deletion'

export function DeleteAccountForm() {
  const [confirm, setConfirm] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const ready = confirm.trim().toUpperCase() === DELETE_CONFIRMATION

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!ready || busy) return
    setBusy(true)
    setError(null)
    try {
      const res = await fetch('/api/account/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm: DELETE_CONFIRMATION, reason }),
      })
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null
        throw new Error(body?.error ?? 'Something went wrong. Please try again.')
      }
      // Full page load: the session is gone, so nothing cached may show.
      window.location.replace('/account/delete?done=1')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="mt-2 space-y-5">
      <div>
        <label htmlFor="delete-reason" className="text-[15px] font-semibold text-bd-ink">
          Anything we should know? <span className="font-normal text-bd-slate">(optional)</span>
        </label>
        <textarea
          id="delete-reason"
          rows={3}
          maxLength={1000}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="bd-input mt-2 w-full py-3"
        />
      </div>
      <div>
        <label htmlFor="delete-confirm" className="text-[15px] font-semibold text-bd-ink">
          Type {DELETE_CONFIRMATION} to confirm
        </label>
        <input
          id="delete-confirm"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          className="bd-input mt-2 w-full"
        />
      </div>
      {error && <p role="alert" className="text-[15px] font-medium text-danger">{error}</p>}
      <button
        type="submit"
        disabled={!ready || busy}
        className="bd-btn bd-focus bg-danger text-danger-fg hover:bg-danger-hover disabled:cursor-not-allowed disabled:opacity-50"
      >
        {busy ? 'Deleting…' : 'Delete my account'}
      </button>
    </form>
  )
}
