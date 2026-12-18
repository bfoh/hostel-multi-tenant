'use client'

import { useState } from 'react'
import { X, Plus, Globe } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Field } from '@/components/ui/field'
import { Alert } from '@/components/ui/feedback'
import { toast } from '@/components/ui/toaster'

interface Props {
  tenantId: string
  initialDomains: string[]
}

export function WidgetSettingsForm({ initialDomains }: Props) {
  const [domains, setDomains] = useState<string[]>(initialDomains)
  const [newDomain, setNewDomain] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  function addDomain() {
    const d = newDomain.trim().toLowerCase().replace(/^https?:\/\//, '')
    if (!d) return
    if (domains.includes(d)) { setNewDomain(''); return }
    setDomains([...domains, d])
    setNewDomain('')
  }

  function removeDomain(d: string) {
    setDomains(domains.filter((x) => x !== d))
  }

  async function save() {
    setSaving(true)
    setError('')
    try {
      const res = await fetch('/api/settings/widget', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ widget_domains: domains }),
      })
      if (!res.ok) {
        const e = await res.json()
        throw new Error(e.error ?? 'Failed to save')
      }
      toast.success('Allowed websites saved')
    } catch (e: any) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {domains.length > 0 ? (
        <ul className="divide-y divide-border-muted rounded-md border border-border bg-surface">
          {domains.map((d) => (
            <li key={d} className="flex min-h-11 items-center gap-3 pl-3 pr-1">
              <Globe className="size-4 shrink-0 text-text-tertiary" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate text-sm text-text-primary">{d}</span>
              <Button size="sm" variant="ghost" onClick={() => removeDomain(d)} aria-label={`Remove ${d}`} leadingIcon={<X />}>
                Remove
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-md border border-dashed border-border px-3 py-3 text-[13px] text-text-secondary">
          No websites added, so any website can show your widget.
        </p>
      )}

      <div className="flex items-end gap-2">
        <Field label="Add a website" className="flex-1">
          <Input
            value={newDomain}
            onChange={(e) => setNewDomain(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addDomain() } }}
            placeholder="yourhostel.com"
          />
        </Field>
        <Button variant="secondary" leadingIcon={<Plus />} onClick={addDomain}>Add</Button>
      </div>

      {error && <Alert tone="danger">{error}</Alert>}

      <div>
        <Button onClick={save} loading={saving}>Save websites</Button>
      </div>
    </div>
  )
}
