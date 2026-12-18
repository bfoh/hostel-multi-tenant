'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useForm, Controller, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Check, Plus, X } from 'lucide-react'

import { cn } from '@/lib/utils'
import { RoomPhotosUpload } from '@/components/rooms/room-photos-upload'
import { amenityLabel } from '@/components/rooms/amenity-label'
import { FormFooter, FormGrid, FormSection } from '@/components/ui/form-layout'
import { Field, Fieldset } from '@/components/ui/field'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { MoneyInput } from '@/components/ui/money-input'
import { SwitchField } from '@/components/ui/switch'
import { Button } from '@/components/ui/button'
import { Alert } from '@/components/ui/alert'
import { filterChipClass } from '@/components/ui/filter-chip'

const ROOM_TYPES = ['single', 'double', 'twin', 'triple', 'quad', 'dormitory', 'suite', 'studio'] as const
const RATE_UNITS = ['night', 'week', 'month', 'semester'] as const

const COMMON_AMENITIES = [
  'Private bathroom', 'Shared bathroom', 'Air conditioning', 'Ceiling fan',
  'Study desk', 'Wardrobe', 'WiFi', 'Generator backup', 'Water heater',
  'CCTV', '24/7 security', 'Balcony', 'Kitchen access', 'Laundry access',
]

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, ' ')

const schema = z.object({
  name:        z.string().min(2, 'Name must be at least 2 characters').max(100),
  type:        z.enum(ROOM_TYPES),
  base_rate:   z.coerce.number().min(0.01, 'Rate must be at least GH₵0.01'),
  rate_unit:   z.enum(RATE_UNITS),
  capacity:    z.coerce.number().int().min(1).max(20),
  description: z.string().max(500).optional(),
  amenities:   z.array(z.string()).default([]),
  is_active:   z.boolean().default(true),
})

type FormValues = z.infer<typeof schema>

interface Props {
  /** defaultValues.base_rate should be in PESEWAS (as stored in DB) */
  defaultValues?: Partial<FormValues & { base_rate: number }>
  categoryId?: string
  imageUrls?: string[]
}

export function RoomCategoryForm({ defaultValues, categoryId, imageUrls }: Props) {
  const router = useRouter()
  const [serverError, setServerError] = useState<string | null>(null)
  const [customAmenity, setCustomAmenity] = useState('')
  // A saved type outside today's list (older data) still shows as selected.
  const legacyType = defaultValues?.type && !(ROOM_TYPES as readonly string[]).includes(defaultValues.type) ? String(defaultValues.type) : null

  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema) as Resolver<FormValues>,
    defaultValues: {
      type: 'single',
      rate_unit: 'semester',
      capacity: 1,
      amenities: [],
      is_active: true,
      ...defaultValues,
      // Convert stored pesewas → cedis for display
      base_rate: defaultValues?.base_rate != null
        ? defaultValues.base_rate / 100
        : undefined,
    },
  })

  const selectedAmenities = watch('amenities')

  function toggleAmenity(amenity: string) {
    const current = selectedAmenities ?? []
    if (current.includes(amenity)) {
      setValue('amenities', current.filter((a) => a !== amenity))
    } else {
      setValue('amenities', [...current, amenity])
    }
  }

  function addCustomAmenity() {
    const val = customAmenity.trim()
    if (!val || selectedAmenities?.includes(val)) return
    setValue('amenities', [...(selectedAmenities ?? []), val])
    setCustomAmenity('')
  }

  async function onSubmit(values: FormValues) {
    setServerError(null)

    const url = categoryId ? `/api/room-categories/${categoryId}` : '/api/room-categories'
    const method = categoryId ? 'PUT' : 'POST'

    // Convert cedis → pesewas before sending to API
    const payload = { ...values, base_rate: Math.round(values.base_rate * 100) }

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

    // New room types land back on their own edit page (not the list) so the
    // owner can immediately add photos — creation alone has no photo UI yet.
    if (!categoryId) {
      const created = await res.json().catch(() => null) as { id?: string } | null
      if (created?.id) {
        router.push(`/rooms/categories/${created.id}/edit`)
        router.refresh()
        return
      }
    }

    router.push('/rooms/categories')
    router.refresh()
  }

  // Saved values that aren't in the common list (custom, or older keys).
  const extraAmenities = (selectedAmenities ?? []).filter((a) => !COMMON_AMENITIES.includes(a))

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-6">
      <FormSection title="Basics" description="Guests see the name and description when they book.">
        <Field label="Name" required error={errors.name?.message} help="e.g. Executive single or 4-in-a-room">
          <Input type="text" autoComplete="off" {...register('name')} />
        </Field>
        <FormGrid>
          <Field label="Room type" required error={errors.type?.message}>
            <NativeSelect {...register('type')}>
              {legacyType && <option value={legacyType}>{cap(legacyType)}</option>}
              {ROOM_TYPES.map((t) => (
                <option key={t} value={t}>{cap(t)}</option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Beds per room" required error={errors.capacity?.message}>
            <Input type="number" inputMode="numeric" min={1} max={20} {...register('capacity')} />
          </Field>
        </FormGrid>
        <Field label="Description" optional error={errors.description?.message}>
          <Textarea rows={3} placeholder="e.g. Bright room with a reading desk and fan for each bed" {...register('description')} />
        </Field>
      </FormSection>

      <FormSection title="Price" description="What one guest pays for a bed in this type of room.">
        <FormGrid>
          <Field label="Rate" required error={errors.base_rate?.message}>
            <MoneyInput {...register('base_rate')} />
          </Field>
          <Field label="Charged per" required>
            <NativeSelect {...register('rate_unit')}>
              {RATE_UNITS.map((u) => (
                <option key={u} value={u}>{cap(u)}</option>
              ))}
            </NativeSelect>
          </Field>
        </FormGrid>
      </FormSection>

      <FormSection title="Amenities" description="Tap everything this room type includes.">
        <Fieldset legend={<span className="sr-only">Amenities</span>}>
          <div className="flex flex-wrap gap-2">
            {COMMON_AMENITIES.map((a) => {
              const on = selectedAmenities?.includes(a) ?? false
              return (
                <button key={a} type="button" aria-pressed={on} onClick={() => toggleAmenity(a)} className={filterChipClass(on)}>
                  {on && <Check className="size-3.5" aria-hidden="true" />}
                  {a}
                </button>
              )
            })}
          </div>
        </Fieldset>

        {extraAmenities.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="text-[13px] font-medium text-text-secondary">Also included</p>
            <ul role="list" className="flex flex-wrap gap-2">
              {extraAmenities.map((a) => (
                <li key={a} className={cn(filterChipClass(true), 'pr-1')}>
                  {amenityLabel(a)}
                  <button
                    type="button"
                    onClick={() => toggleAmenity(a)}
                    aria-label={`Remove ${amenityLabel(a)}`}
                    className="flex size-6 items-center justify-center rounded-full hover:bg-brand-fg/15"
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <Field label="Add another amenity" optional>
          <div className="flex gap-2">
            <Input
              type="text"
              value={customAmenity}
              onChange={(e) => setCustomAmenity(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addCustomAmenity())}
              placeholder="e.g. Reading lamp"
            />
            <Button variant="secondary" leadingIcon={<Plus />} onClick={addCustomAmenity} disabled={!customAmenity.trim()}>
              Add
            </Button>
          </div>
        </Field>
      </FormSection>

      <FormSection title="Photos" description="Shown on your booking page and marketplace listing.">
        {categoryId ? (
          <RoomPhotosUpload categoryId={categoryId} initialUrls={imageUrls ?? []} />
        ) : (
          <p className="text-sm text-text-secondary">Save this room type first. You can add photos straight after.</p>
        )}
      </FormSection>

      <FormSection title="Availability">
        <Controller
          control={control}
          name="is_active"
          render={({ field }) => (
            <SwitchField
              label="Open for new bookings"
              description="Turn off to stop new bookings for this type. Current guests aren’t affected."
              checked={field.value}
              onCheckedChange={field.onChange}
            />
          )}
        />
      </FormSection>

      {serverError && <Alert tone="danger" title="Couldn’t save the room type">{serverError}</Alert>}

      <FormFooter>
        <Button variant="secondary" onClick={() => router.back()}>Cancel</Button>
        <Button type="submit" loading={isSubmitting}>
          {categoryId ? 'Save changes' : 'Create room type'}
        </Button>
      </FormFooter>
    </form>
  )
}
