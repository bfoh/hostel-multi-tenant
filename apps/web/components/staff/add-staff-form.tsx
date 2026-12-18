'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FormSection, FormFooter } from '@/components/ui/form-layout'
import { Alert } from '@/components/ui/feedback'
import { STAFF_STEPS, StaffStepper, StaffStepFields, type StaffStep, type StaffFormState } from './staff-form-fields'


export function AddStaffForm() {
  const router = useRouter()
  const [section, setSection] = useState<StaffStep>('personal')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [form, setForm] = useState({
    // personal
    first_name: '', last_name: '', other_names: '', email: '',
    phone: '', gender: '', date_of_birth: '',
    // employment
    role: 'receptionist', employment_type: 'full_time',
    job_title: '', department: '', start_date: '', employee_id: '',
    // financial
    basic_salary: '', ghana_card_number: '', tin_number: '', ssnit_number: '',
    is_ssnit_exempt: false,
    bank_name: '', bank_account_number: '', bank_account_name: '',
    momo_number: '', momo_network: '',
    // emergency / address
    emergency_name: '', emergency_phone: '', emergency_relation: '',
    address: '', city: '', region: '',
  })

  const set = (key: string, value: string | boolean) =>
    setForm(f => ({ ...f, [key]: value }))

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      const res = await fetch('/api/staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          basic_salary: form.basic_salary ? Math.round(parseFloat(form.basic_salary) * 100) : 0,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(JSON.stringify(data.error))
      router.push(`/staff/${data.id}`)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add staff member')
      setSaving(false)
    }
  }

  const index = STAFF_STEPS.findIndex(s => s.id === section)
  const step = STAFF_STEPS[index]
  const prev = STAFF_STEPS[index - 1]
  const next = STAFF_STEPS[index + 1]

  return (
    <form onSubmit={submit} className="flex flex-col">
      <StaffStepper current={section} onSelect={setSection} />

      <FormSection title={step.label} description={step.description}>
        <StaffStepFields step={section} form={form as StaffFormState} set={set} mode="add" />
      </FormSection>

      {error && <Alert tone="danger" className="mt-4" title="Couldn’t save">{error}</Alert>}

      <FormFooter
        start={<span>Step {index + 1} of {STAFF_STEPS.length}</span>}
      >
        {prev ? (
          <Button variant="secondary" leadingIcon={<ArrowLeft />} onClick={() => setSection(prev.id)}>Back</Button>
        ) : (
          <Button asChild variant="secondary"><Link href={'/staff'}>Cancel</Link></Button>
        )}
        {next ? (
          <Button key="next" onClick={() => setSection(next.id)} trailingIcon={<ArrowRight />}>Next: {next.label.toLowerCase()}</Button>
        ) : (
          <Button key="submit" type="submit" loading={saving}>Add staff member</Button>
        )}
      </FormFooter>
    </form>
  )
}
