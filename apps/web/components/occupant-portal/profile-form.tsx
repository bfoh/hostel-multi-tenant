'use client'

import { useState } from 'react'
import { Loader2, Pencil } from 'lucide-react'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { toast } from '@/components/ui/toaster'

interface ProfileData {
  first_name:  string
  last_name:   string
  phone:       string
  institution: string | null
  programme:   string | null
  student_id:  string | null
}

export function ProfileForm({ initial, isHotel }: { initial: ProfileData; color?: string; isHotel?: boolean }) {
  const [editing, setEditing] = useState(false)
  const [data,    setData]    = useState(initial)
  const [draft,   setDraft]   = useState(initial)
  const [saving,  setSaving]  = useState(false)
  const [error,   setError]   = useState('')
  const [saved,   setSaved]   = useState(false)

  function startEdit() {
    setDraft(data)
    setEditing(true)
    setError('')
    setSaved(false)
  }

  function cancel() {
    setEditing(false)
    setError('')
  }

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const res = await fetch('/api/occupant/profile', {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({
          first_name:  draft.first_name.trim(),
          last_name:   draft.last_name.trim(),
          phone:       draft.phone.trim(),
          institution: draft.institution?.trim() || null,
          programme:   draft.programme?.trim() || null,
          student_id:  draft.student_id?.trim() || null,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(typeof json.error === 'string' ? json.error : 'Failed to save')
      setData(draft)
      setEditing(false)
      setSaved(true)
      toast({ type: 'success', title: 'Profile saved' })
      setTimeout(() => setSaved(false), 3000)
    } catch (e: any) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  const fields: { key: keyof ProfileData; label: string; type?: string; required?: boolean }[] = [
    { key: 'first_name',  label: 'First name',  required: true },
    { key: 'last_name',   label: 'Last name',   required: true },
    { key: 'phone',       label: 'Phone',       type: 'tel', required: true },
    ...(isHotel ? [] : [
      { key: 'institution' as const, label: 'School' },
      { key: 'programme'   as const, label: 'Programme' },
      { key: 'student_id'  as const, label: 'Student ID' },
    ]),
  ]

  void saved

  return (
    <section aria-labelledby="personal-h" className="overflow-hidden rounded-xl border border-border bg-surface">
      <div className="flex min-h-14 items-center justify-between gap-3 border-b border-border-muted pl-4 pr-2">
        <h2 id="personal-h" className="font-sans text-[15px] font-semibold text-text-primary">Your details</h2>
        {!editing && (
          <button
            type="button"
            onClick={startEdit}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-3 text-sm font-medium text-prop-text transition-colors hover:bg-surface-sunken"
          >
            <Pencil className="size-4" aria-hidden="true" /> Edit
          </button>
        )}
      </div>

      {editing ? (
        <form onSubmit={save} className="space-y-4 px-4 py-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {fields.map(f => (
              <Field key={f.key} label={f.label} required={f.required} optional={!f.required}>
                <Input
                  size="lg"
                  type={f.type ?? 'text'}
                  autoComplete={f.key === 'first_name' ? 'given-name' : f.key === 'last_name' ? 'family-name' : f.key === 'phone' ? 'tel' : undefined}
                  value={(draft[f.key] as string) ?? ''}
                  onChange={e => setDraft(prev => ({ ...prev, [f.key]: e.target.value }))}
                  required={f.required}
                />
              </Field>
            ))}
          </div>

          {error && <p role="alert" className="text-[13px] text-danger">{error}</p>}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={cancel}
              className="inline-flex min-h-12 items-center justify-center rounded-full border border-border-strong bg-surface px-6 text-[15px] font-medium text-text-primary transition-colors hover:bg-surface-raised"
            >
              Cancel
            </button>
            <button type="submit" disabled={saving} aria-busy={saving || undefined} className="prop-btn prop-ring">
              {saving && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </form>
      ) : (
        <dl className="divide-y divide-border-muted">
          {fields.map(f => (
            <div key={f.key} className="flex min-h-12 items-center justify-between gap-4 px-4 py-2.5">
              <dt className="shrink-0 text-[13px] text-text-tertiary">{f.label}</dt>
              <dd className="min-w-0 break-words text-right text-[15px] font-medium text-text-primary">
                {(data[f.key] as string) || <span className="font-normal text-text-tertiary">Not added</span>}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  )
}
