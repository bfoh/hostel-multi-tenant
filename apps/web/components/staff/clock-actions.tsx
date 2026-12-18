'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { LogIn, LogOut } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { NativeSelect } from '@/components/ui/input'
import { Alert } from '@/components/ui/feedback'
import { toast } from '@/components/ui/toaster'
import { formatTime } from '@/lib/format'

interface StaffOption {
  id: string
  first_name: string
  last_name: string
  job_title?: string | null
}

export function ClockActions({ staff }: { staff: StaffOption[] }) {
  const router = useRouter()
  const [modal, setModal] = useState<'in' | 'out' | null>(null)
  const [staffId, setStaffId] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError]   = useState<string | null>(null)

  const today = new Date().toISOString().slice(0, 10)

  function open(kind: 'in' | 'out') {
    setModal(kind)
    setError(null)
  }

  async function submit() {
    if (!staffId) { setError('Choose a staff member.'); return }
    setSaving(true)
    setError(null)
    try {
      const method = modal === 'in' ? 'POST' : 'PATCH'
      const res = await fetch(`/api/staff/${staffId}/attendance`, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: today }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(typeof data.error === 'string' ? data.error : JSON.stringify(data.error))
      const person = staff.find(s => s.id === staffId)
      toast.success(modal === 'in' ? 'Clocked in' : 'Clocked out', person ? `${person.first_name} ${person.last_name} at ${formatTime(new Date())}` : undefined)
      setModal(null)
      setStaffId('')
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <Button variant="secondary" leadingIcon={<LogOut />} onClick={() => open('out')}>Clock out</Button>
      <Button leadingIcon={<LogIn />} onClick={() => open('in')}>Clock in</Button>

      <Dialog open={modal !== null} onOpenChange={(o) => { if (!o) setModal(null) }}>
        <DialogContent
          size="sm"
          title={modal === 'in' ? 'Clock in' : 'Clock out'}
          description={`Records today at ${formatTime(new Date())}.`}
        >
          <div className="flex flex-col gap-4">
            <Field label="Staff member" required>
              <NativeSelect value={staffId} onChange={e => setStaffId(e.target.value)} required>
                <option value="">Choose a person</option>
                {staff.map(s => (
                  <option key={s.id} value={s.id}>{s.first_name} {s.last_name}{s.job_title ? ` · ${s.job_title}` : ''}</option>
                ))}
              </NativeSelect>
            </Field>
            {error && <Alert tone="danger">{error}</Alert>}
            <DialogFooter>
              <Button variant="secondary" onClick={() => setModal(null)}>Cancel</Button>
              <Button onClick={submit} loading={saving}>
                {modal === 'in' ? 'Clock in' : 'Clock out'}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
