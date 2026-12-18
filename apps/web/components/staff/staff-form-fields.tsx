'use client'

import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect } from '@/components/ui/input'
import { MoneyInput } from '@/components/ui/money-input'
import { DatePicker } from '@/components/ui/date-picker'
import { CheckboxField } from '@/components/ui/checkbox'
import { FormGrid } from '@/components/ui/form-layout'

/**
 * Shared fields and stepper for "Add staff" and "Edit staff". The two forms
 * keep their own state and submit logic; this file only draws the fields,
 * so both forms look and read the same.
 */

export type StaffStep = 'personal' | 'employment' | 'financial' | 'emergency'

export const STAFF_STEPS: { id: StaffStep; label: string; description: string }[] = [
  { id: 'personal',   label: 'Personal',   description: 'Name and contact details' },
  { id: 'employment', label: 'Job',        description: 'Role, type and start date' },
  { id: 'financial',  label: 'Pay',        description: 'Salary, tax IDs and how they’re paid' },
  { id: 'emergency',  label: 'Emergency',  description: 'Emergency contact and home address' },
]

const GHANA_REGIONS = [
  'Ahafo', 'Ashanti', 'Bono', 'Bono East', 'Central', 'Eastern',
  'Greater Accra', 'North East', 'Northern', 'Oti', 'Savannah',
  'Upper East', 'Upper West', 'Volta', 'Western', 'Western North',
]

export function StaffStepper({ current, onSelect }: { current: StaffStep; onSelect: (s: StaffStep) => void }) {
  const currentIndex = STAFF_STEPS.findIndex((s) => s.id === current)
  return (
    <nav aria-label="Form steps" className="mb-6">
      <ol className="grid grid-cols-4 gap-2">
        {STAFF_STEPS.map((s, i) => {
          const state = i < currentIndex ? 'done' : i === currentIndex ? 'current' : 'upcoming'
          return (
            <li key={s.id} className="min-w-0">
              <button
                type="button"
                onClick={() => onSelect(s.id)}
                aria-current={state === 'current' ? 'step' : undefined}
                className="group flex w-full min-h-11 flex-col gap-2 rounded-md text-left"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'h-1 w-full rounded-full transition-colors duration-fast',
                    state === 'upcoming' ? 'bg-border' : 'bg-brand',
                  )}
                />
                <span className="flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className={cn(
                      'flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                      state === 'done' && 'bg-brand text-brand-fg',
                      state === 'current' && 'border-2 border-brand text-brand',
                      state === 'upcoming' && 'border border-border-strong text-text-tertiary',
                    )}
                  >
                    {state === 'done' ? <Check className="size-3" strokeWidth={3} /> : i + 1}
                  </span>
                  <span
                    className={cn(
                      'truncate text-[13px] font-medium',
                      state === 'upcoming' ? 'text-text-tertiary group-hover:text-text-secondary' : 'text-text-primary',
                    )}
                  >
                    {s.label}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

export interface StaffFormState {
  first_name: string; last_name: string; other_names: string; email: string
  phone: string; gender: string; date_of_birth: string
  role?: string; employment_type: string
  job_title: string; department: string; start_date: string; employee_id: string
  basic_salary: string; ghana_card_number: string; tin_number: string; ssnit_number: string
  is_ssnit_exempt: boolean
  bank_name: string; bank_account_number: string; bank_account_name: string
  momo_number: string; momo_network: string
  emergency_name: string; emergency_phone: string; emergency_relation: string
  address: string; city: string; region: string
  is_active?: boolean
}

export function StaffStepFields({
  step,
  form,
  set,
  mode,
}: {
  step: StaffStep
  form: StaffFormState
  set: (key: string, value: string | boolean) => void
  mode: 'add' | 'edit'
}) {
  if (step === 'personal') {
    return (
      <FormGrid>
        <Field label="First name" required>
          <Input value={form.first_name} onChange={e => set('first_name', e.target.value)} autoComplete="given-name" required />
        </Field>
        <Field label="Last name" required>
          <Input value={form.last_name} onChange={e => set('last_name', e.target.value)} autoComplete="family-name" required />
        </Field>
        <Field label="Other names">
          <Input value={form.other_names} onChange={e => set('other_names', e.target.value)} />
        </Field>
        <Field
          label="Email"
          required={mode === 'add'}
          help={mode === 'add' ? 'Used to send them access to the staff app.' : undefined}
        >
          <Input type="email" value={form.email} onChange={e => set('email', e.target.value)} autoComplete="email" required={mode === 'add'} />
        </Field>
        <Field label="Phone">
          <Input type="tel" value={form.phone} onChange={e => set('phone', e.target.value)} placeholder="024 000 0000" />
        </Field>
        <Field label="Gender">
          <NativeSelect value={form.gender} onChange={e => set('gender', e.target.value)}>
            <option value="">Not given</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
            <option value="prefer_not_to_say">Prefer not to say</option>
          </NativeSelect>
        </Field>
        <Field label="Date of birth">
          <DatePicker value={form.date_of_birth} onValueChange={v => set('date_of_birth', v)} clearable />
        </Field>
        {mode === 'edit' && (
          <div className="flex items-end pb-2">
            <CheckboxField
              checked={!!form.is_active}
              onCheckedChange={v => set('is_active', v === true)}
              label="Active employee"
              description="Inactive staff are left out of payroll and rotas."
            />
          </div>
        )}
      </FormGrid>
    )
  }

  if (step === 'employment') {
    return (
      <FormGrid>
        {mode === 'add' && (
          <Field label="App role" required help="Decides what they can see and do in the app.">
            <NativeSelect value={form.role} onChange={e => set('role', e.target.value)} required>
              <option value="manager">Manager</option>
              <option value="receptionist">Receptionist</option>
              <option value="housekeeper">Housekeeper</option>
              <option value="accountant">Accountant</option>
              <option value="security">Security</option>
            </NativeSelect>
          </Field>
        )}
        <Field label="Employment type">
          <NativeSelect value={form.employment_type} onChange={e => set('employment_type', e.target.value)}>
            <option value="full_time">Full time</option>
            <option value="part_time">Part time</option>
            <option value="contract">Contract</option>
            <option value="casual">Casual</option>
          </NativeSelect>
        </Field>
        <Field label="Job title">
          <Input value={form.job_title} onChange={e => set('job_title', e.target.value)} placeholder="Front desk officer" />
        </Field>
        <Field label="Department">
          <Input value={form.department} onChange={e => set('department', e.target.value)} placeholder="Front desk" />
        </Field>
        <Field label="Start date">
          <DatePicker value={form.start_date} onValueChange={v => set('start_date', v)} clearable />
        </Field>
        <Field label="Employee ID">
          <Input value={form.employee_id} onChange={e => set('employee_id', e.target.value)} placeholder="EMP-001" />
        </Field>
      </FormGrid>
    )
  }

  if (step === 'financial') {
    return (
      <div className="flex flex-col gap-6">
        <FormGrid>
          <Field label="Basic salary" help="Per month, before tax and SSNIT.">
            <MoneyInput value={form.basic_salary} onChange={e => set('basic_salary', e.target.value)} />
          </Field>
          <div className="flex items-end pb-2">
            <CheckboxField
              checked={form.is_ssnit_exempt}
              onCheckedChange={v => set('is_ssnit_exempt', v === true)}
              label="SSNIT exempt"
              description="No SSNIT is deducted from their pay."
            />
          </div>
          <Field label="Ghana Card number">
            <Input value={form.ghana_card_number} onChange={e => set('ghana_card_number', e.target.value)} placeholder="GHA-000000000-0" />
          </Field>
          <Field label="TIN">
            <Input value={form.tin_number} onChange={e => set('tin_number', e.target.value)} />
          </Field>
          <Field label="SSNIT number">
            <Input value={form.ssnit_number} onChange={e => set('ssnit_number', e.target.value)} />
          </Field>
        </FormGrid>

        <div>
          <h3 className="mb-3 text-sm font-semibold text-text-primary">Bank account</h3>
          <FormGrid>
            <Field label="Bank">
              <Input value={form.bank_name} onChange={e => set('bank_name', e.target.value)} placeholder="GCB Bank" />
            </Field>
            <Field label="Account number">
              <Input value={form.bank_account_number} onChange={e => set('bank_account_number', e.target.value)} inputMode="numeric" />
            </Field>
            <Field label="Account name">
              <Input value={form.bank_account_name} onChange={e => set('bank_account_name', e.target.value)} />
            </Field>
          </FormGrid>
        </div>

        <div>
          <h3 className="mb-3 text-sm font-semibold text-text-primary">Mobile Money</h3>
          <FormGrid>
            <Field label="MoMo number">
              <Input type="tel" value={form.momo_number} onChange={e => set('momo_number', e.target.value)} placeholder="024 000 0000" />
            </Field>
            <Field label="Network">
              <NativeSelect value={form.momo_network} onChange={e => set('momo_network', e.target.value)}>
                <option value="">Choose a network</option>
                <option value="mtn">MTN MoMo</option>
                <option value="vodafone">Telecel Cash</option>
                <option value="airteltigomoney">AirtelTigo Money</option>
              </NativeSelect>
            </Field>
          </FormGrid>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <FormGrid>
        <Field label="Contact name">
          <Input value={form.emergency_name} onChange={e => set('emergency_name', e.target.value)} />
        </Field>
        <Field label="Contact phone">
          <Input type="tel" value={form.emergency_phone} onChange={e => set('emergency_phone', e.target.value)} placeholder="024 000 0000" />
        </Field>
        <Field label="Relationship">
          <Input value={form.emergency_relation} onChange={e => set('emergency_relation', e.target.value)} placeholder="Spouse, parent…" />
        </Field>
      </FormGrid>
      <div>
        <h3 className="mb-3 text-sm font-semibold text-text-primary">Home address</h3>
        <FormGrid>
          <Field label="Street or house">
            <Input value={form.address} onChange={e => set('address', e.target.value)} autoComplete="street-address" />
          </Field>
          <Field label="Town or city">
            <Input value={form.city} onChange={e => set('city', e.target.value)} />
          </Field>
          <Field label="Region">
            <NativeSelect value={form.region} onChange={e => set('region', e.target.value)}>
              <option value="">Choose a region</option>
              {GHANA_REGIONS.map(r => <option key={r} value={r}>{r}</option>)}
            </NativeSelect>
          </Field>
        </FormGrid>
      </div>
    </div>
  )
}
