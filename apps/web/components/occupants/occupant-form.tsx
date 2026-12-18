'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'

import { FormFooter, FormGrid, FormSection } from '@/components/ui/form-layout'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { DatePicker } from '@/components/ui/date-picker'
import { Button } from '@/components/ui/button'
import { Alert } from '@/components/ui/alert'

const GHANA_REGIONS = [
  'Greater Accra', 'Ashanti', 'Eastern', 'Western', 'Central',
  'Volta', 'Northern', 'Upper East', 'Upper West', 'Brong-Ahafo',
  'Savannah', 'North East', 'Bono', 'Bono East', 'Oti', 'Western North', 'Ahafo',
]

const schema = z.object({
  first_name:         z.string().min(1, 'First name is required').max(100),
  last_name:          z.string().min(1, 'Last name is required').max(100),
  other_names:        z.string().max(100).optional(),
  phone:              z.string().min(10, 'Enter a valid phone number').max(15),
  alternate_phone:    z.string().max(15).optional(),
  email:              z.string().email('Enter a valid email').optional().or(z.literal('')),
  gender:             z.enum(['male', 'female', 'prefer_not_to_say']).optional(),
  date_of_birth:      z.string().optional(),
  type:               z.enum(['student', 'professional', 'guest', 'staff']),
  national_id_type:   z.enum(['ghana_card', 'passport', 'voters_id', 'nhis']).optional(),
  national_id_number: z.string().max(50).optional(),
  // Academic
  institution:        z.string().max(200).optional(),
  student_id:         z.string().max(50).optional(),
  programme:          z.string().max(200).optional(),
  year_of_study:      z.coerce.number().int().min(1).max(10).optional().or(z.literal('')),
  semester:           z.enum(['first', 'second', 'summer']).optional(),
  // Address
  home_address:       z.string().max(300).optional(),
  region_of_origin:   z.string().optional(),
  // Emergency contact
  ec_name:            z.string().max(200).optional(),
  ec_relationship:    z.string().max(100).optional(),
  ec_phone:           z.string().max(15).optional(),
  // Notes
  notes:              z.string().max(500).optional(),
})

type FormValues = z.infer<typeof schema>

interface Props {
  defaultValues?: Partial<FormValues>
  occupantId?: string
  /** If set, redirect here (with ?occupant_id=<id>) after saving instead of the occupant detail page */
  returnTo?: string
  /** Hides the "Student" occupant type + academic fields — hotel guests aren't students. */
  isHotel?: boolean
}

export function OccupantForm({ defaultValues, occupantId, returnTo, isHotel }: Props) {
  const router = useRouter()
  const [serverError, setServerError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    watch,
    control,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { type: isHotel ? 'guest' : 'student', ...defaultValues },
  })

  const occupantType = watch('type')

  async function onSubmit(values: FormValues) {
    setServerError(null)

    const emergencyContact =
      values.ec_name || values.ec_phone
        ? { name: values.ec_name, relationship: values.ec_relationship, phone: values.ec_phone }
        : null

    const payload = {
      first_name:         values.first_name,
      last_name:          values.last_name,
      other_names:        values.other_names || null,
      phone:              values.phone,
      alternate_phone:    values.alternate_phone || null,
      email:              values.email || null,
      gender:             values.gender || null,
      date_of_birth:      values.date_of_birth || null,
      type:               values.type,
      national_id_type:   values.national_id_type || null,
      national_id_number: values.national_id_number || null,
      institution:        values.institution || null,
      student_id:         values.student_id || null,
      programme:          values.programme || null,
      year_of_study:      values.year_of_study === '' ? null : values.year_of_study,
      semester:           values.semester || null,
      home_address:       values.home_address || null,
      region_of_origin:   values.region_of_origin || null,
      emergency_contact:  emergencyContact,
      notes:              values.notes || null,
    }

    const url = occupantId ? `/api/occupants/${occupantId}` : '/api/occupants'
    const method = occupantId ? 'PUT' : 'POST'

    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })

    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      setServerError(data.error ?? 'Something went wrong.')
      return
    }

    const data = await res.json()
    if (returnTo && data.id) {
      // Return to booking flow with new occupant pre-selected
      const url = new URL(returnTo, window.location.origin)
      url.searchParams.set('occupant_id', data.id)
      router.push(url.pathname + url.search)
    } else {
      router.push(`/occupants/${data.id}`)
    }
    router.refresh()
  }

  const today = new Date().toISOString().slice(0, 10)

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6" noValidate>
      <FormSection title="Personal details">
        <FormGrid>
          <Field label="First name" required error={errors.first_name?.message}>
            <Input autoComplete="off" {...register('first_name')} />
          </Field>
          <Field label="Last name" required error={errors.last_name?.message}>
            <Input autoComplete="off" {...register('last_name')} />
          </Field>
        </FormGrid>
        <Field label="Other names" optional error={errors.other_names?.message}>
          <Input autoComplete="off" {...register('other_names')} />
        </Field>
        <FormGrid>
          <Field label="Gender" optional>
            <NativeSelect placeholder="Choose" {...register('gender')}>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="prefer_not_to_say">Prefer not to say</option>
            </NativeSelect>
          </Field>
          <Field label="Date of birth" optional>
            <Controller
              control={control}
              name="date_of_birth"
              render={({ field }) => (
                <DatePicker value={field.value ?? ''} onValueChange={field.onChange} max={today} placeholder="Choose a date" clearable />
              )}
            />
          </Field>
        </FormGrid>
        <FormGrid>
          <Field label="ID type" optional>
            <NativeSelect placeholder="Choose" {...register('national_id_type')}>
              <option value="ghana_card">Ghana Card</option>
              <option value="passport">Passport</option>
              <option value="voters_id">Voter’s ID</option>
              <option value="nhis">NHIS card</option>
            </NativeSelect>
          </Field>
          <Field label="ID number" optional error={errors.national_id_number?.message} help="Ghana Card format: GHA-123456789-0">
            <Input autoComplete="off" {...register('national_id_number')} />
          </Field>
        </FormGrid>
      </FormSection>

      <FormSection title="Contact" description="We use the phone number for receipts and reminders.">
        <FormGrid>
          <Field label="Phone number" required error={errors.phone?.message}>
            <Input type="tel" inputMode="tel" autoComplete="off" placeholder="e.g. 024 123 4567" {...register('phone')} />
          </Field>
          <Field label="Other phone" optional error={errors.alternate_phone?.message}>
            <Input type="tel" inputMode="tel" autoComplete="off" {...register('alternate_phone')} />
          </Field>
        </FormGrid>
        <Field label="Email" optional error={errors.email?.message} help="Needed to send guest portal access.">
          <Input type="email" autoComplete="off" {...register('email')} />
        </Field>
        <Field label="Home address" optional error={errors.home_address?.message}>
          <Input autoComplete="off" placeholder="e.g. Bantama, Kumasi" {...register('home_address')} />
        </Field>
        <Field label="Region of origin" optional>
          <NativeSelect placeholder="Choose a region" {...register('region_of_origin')}>
            {GHANA_REGIONS.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </NativeSelect>
        </Field>
      </FormSection>

      <FormSection title={isHotel ? 'Guest type' : 'Occupant type and studies'}>
        <Field label="Type" required>
          <NativeSelect {...register('type')}>
            {!isHotel && <option value="student">Student</option>}
            <option value="professional">Working professional</option>
            <option value="guest">Guest</option>
            <option value="staff">Staff</option>
          </NativeSelect>
        </Field>

        {!isHotel && occupantType === 'student' && (
          <>
            <Field label="Institution" optional error={errors.institution?.message}>
              <Input autoComplete="off" placeholder="e.g. KNUST" {...register('institution')} />
            </Field>
            <FormGrid>
              <Field label="Student ID" optional error={errors.student_id?.message}>
                <Input autoComplete="off" {...register('student_id')} />
              </Field>
              <Field label="Year of study" optional error={errors.year_of_study?.message}>
                <Input type="number" inputMode="numeric" min={1} max={10} {...register('year_of_study')} />
              </Field>
            </FormGrid>
            <FormGrid>
              <Field label="Programme" optional error={errors.programme?.message}>
                <Input autoComplete="off" placeholder="e.g. BSc Computer Science" {...register('programme')} />
              </Field>
              <Field label="Semester" optional>
                <NativeSelect placeholder="Choose" {...register('semester')}>
                  <option value="first">First semester</option>
                  <option value="second">Second semester</option>
                  <option value="summer">Summer</option>
                </NativeSelect>
              </Field>
            </FormGrid>
          </>
        )}
      </FormSection>

      <FormSection title="Emergency contact" description="Who to call if something happens.">
        <FormGrid>
          <Field label="Full name" optional>
            <Input autoComplete="off" {...register('ec_name')} />
          </Field>
          <Field label="Relationship" optional>
            <Input autoComplete="off" placeholder="e.g. Mother" {...register('ec_relationship')} />
          </Field>
        </FormGrid>
        <Field label="Phone number" optional error={errors.ec_phone?.message}>
          <Input type="tel" inputMode="tel" autoComplete="off" {...register('ec_phone')} />
        </Field>
      </FormSection>

      <FormSection title="Notes" description="Only staff see these.">
        <Field label="Notes" hideLabel optional error={errors.notes?.message}>
          <Textarea rows={3} placeholder="e.g. Prefers a lower bunk" {...register('notes')} />
        </Field>
      </FormSection>

      {serverError && <Alert tone="danger" title="Couldn’t save">{serverError}</Alert>}

      <FormFooter>
        <Button variant="secondary" onClick={() => router.back()}>Cancel</Button>
        <Button type="submit" loading={isSubmitting}>
          {occupantId ? 'Save changes' : 'Add occupant'}
        </Button>
      </FormFooter>
    </form>
  )
}
