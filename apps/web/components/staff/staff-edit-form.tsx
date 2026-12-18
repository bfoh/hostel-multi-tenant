'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FormSection, FormFooter } from '@/components/ui/form-layout'
import { Alert } from '@/components/ui/feedback'
import { STAFF_STEPS, StaffStepper, StaffStepFields, type StaffStep, type StaffFormState } from './staff-form-fields'


interface StaffData {
  first_name: string | null
  last_name: string | null
  other_names?: string | null
  email?: string | null
  phone?: string | null
  gender?: string | null
  date_of_birth?: string | null
  job_title?: string | null
  department?: string | null
  employment_type?: string | null
  start_date?: string | null
  employee_id?: string | null
  basic_salary?: number | null
  is_ssnit_exempt?: boolean | null
  ghana_card_number?: string | null
  tin_number?: string | null
  ssnit_number?: string | null
  bank_name?: string | null
  bank_account_number?: string | null
  bank_account_name?: string | null
  momo_number?: string | null
  momo_network?: string | null
  emergency_name?: string | null
  emergency_phone?: string | null
  emergency_relation?: string | null
  address?: string | null
  city?: string | null
  region?: string | null
  is_active?: boolean | null
}

interface Props {
  staffId: string
  initial: StaffData
}

export function StaffEditForm({ staffId, initial }: Props) {
  const router = useRouter()
  const [section, setSection] = useState<StaffStep>('personal')
  const [saving, setSaving]   = useState(false)
  const [error, setError]     = useState<string | null>(null)

  const [form, setForm] = useState({
    first_name:          initial.first_name ?? '',
    last_name:           initial.last_name ?? '',
    other_names:         initial.other_names ?? '',
    email:               initial.email ?? '',
    phone:               initial.phone ?? '',
    gender:              initial.gender ?? '',
    date_of_birth:       initial.date_of_birth ?? '',
    job_title:           initial.job_title ?? '',
    department:          initial.department ?? '',
    employment_type:     initial.employment_type ?? 'full_time',
    start_date:          initial.start_date ?? '',
    employee_id:         initial.employee_id ?? '',
    basic_salary:        initial.basic_salary ? String(initial.basic_salary / 100) : '',
    is_ssnit_exempt:     initial.is_ssnit_exempt ?? false,
    ghana_card_number:   initial.ghana_card_number ?? '',
    tin_number:          initial.tin_number ?? '',
    ssnit_number:        initial.ssnit_number ?? '',
    bank_name:           initial.bank_name ?? '',
    bank_account_number: initial.bank_account_number ?? '',
    bank_account_name:   initial.bank_account_name ?? '',
    momo_number:         initial.momo_number ?? '',
    momo_network:        initial.momo_network ?? '',
    emergency_name:      initial.emergency_name ?? '',
    emergency_phone:     initial.emergency_phone ?? '',
    emergency_relation:  initial.emergency_relation ?? '',
    address:             initial.address ?? '',
    city:                initial.city ?? '',
    region:              initial.region ?? '',
    is_active:           initial.is_active ?? true,
  })

  const set = (key: string, value: string | boolean) =>
    setForm(f => ({ ...f, [key]: value }))

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      const res = await fetch(`/api/staff/${staffId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          gender:       form.gender || null,
          basic_salary: form.basic_salary ? Math.round(parseFloat(form.basic_salary) * 100) : 0,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(JSON.stringify(data.error))
      router.push(`/staff/${staffId}`)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save')
      setSaving(false)
    }
  }

  const index = STAFF_STEPS.findIndex(s => s.id === section)
  const step = STAFF_STEPS[index]
  const prev = STAFF_STEPS[index - 1]
  const next = STAFF_STEPS[index + 1]

  return (
    <form onSubmit={save} className="flex flex-col">
      <StaffStepper current={section} onSelect={setSection} />

      <FormSection title={step.label} description={step.description}>
        <StaffStepFields step={section} form={form as StaffFormState} set={set} mode="edit" />
      </FormSection>

      {error && <Alert tone="danger" className="mt-4" title="Couldn’t save">{error}</Alert>}

      <FormFooter
        start={<span>Step {index + 1} of {STAFF_STEPS.length}</span>}
      >
        {prev ? (
          <Button variant="secondary" leadingIcon={<ArrowLeft />} onClick={() => setSection(prev.id)}>Back</Button>
        ) : (
          <Button asChild variant="secondary"><Link href={`/staff/${staffId}`}>Cancel</Link></Button>
        )}
        {next && <Button key="save-early" type="submit" variant="secondary" loading={saving}>Save changes</Button>}
        {next ? (
          <Button key="next" onClick={() => setSection(next.id)} trailingIcon={<ArrowRight />}>Next: {next.label.toLowerCase()}</Button>
        ) : (
          <Button key="submit" type="submit" loading={saving}>Save changes</Button>
        )}
      </FormFooter>
    </form>
  )
}
