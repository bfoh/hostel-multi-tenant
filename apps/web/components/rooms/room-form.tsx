'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'

import { formatMoney } from '@/lib/format'
import { FormFooter, FormGrid, FormSection } from '@/components/ui/form-layout'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Alert } from '@/components/ui/alert'

const schema = z.object({
  room_number:  z.string().min(1, 'Room number is required').max(20),
  category_id:  z.string().uuid('Select a room type'),
  floor:        z.coerce.number().int().min(0).max(100).optional().or(z.literal('')),
  block:        z.string().max(20).optional(),
  notes:        z.string().max(500).optional(),
})

type FormValues = z.infer<typeof schema>

interface Category {
  id: string
  name: string
  type: string
  base_rate: number
  rate_unit: string
  capacity: number
}

interface Props {
  categories: Category[]
  defaultValues?: Partial<FormValues>
  roomId?: string  // if editing
}

export function RoomForm({ categories, defaultValues, roomId }: Props) {
  const router = useRouter()
  const [serverError, setServerError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: defaultValues ?? { category_id: '' },
  })

  async function onSubmit(values: FormValues) {
    setServerError(null)

    const payload = {
      room_number: values.room_number,
      category_id: values.category_id,
      floor: values.floor === '' ? null : values.floor,
      block: values.block || null,
      notes: values.notes || null,
    }

    const url = roomId ? `/api/rooms/${roomId}` : '/api/rooms'
    const method = roomId ? 'PUT' : 'POST'

    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })

    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      setServerError(data.error ?? 'Something went wrong. Please try again.')
      return
    }

    const data = await res.json()
    router.push(`/rooms/${data.id}`)
    router.refresh()
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-6">
      <FormSection title="Room" description="How staff and guests find this room.">
        <Field label="Room number" required error={errors.room_number?.message} help="As it appears on the door, e.g. 101 or A-201.">
          <Input type="text" autoComplete="off" {...register('room_number')} />
        </Field>

        <Field label="Room type" required error={errors.category_id?.message} help={categories.length ? 'Sets the price and number of beds.' : undefined}>
          {categories.length === 0 ? (
            <Alert
              tone="warning"
              title="No room types yet"
              action={<Button asChild size="sm" variant="secondary"><Link href="/rooms/categories/new">Create a room type</Link></Button>}
            >
              Room types hold the price and beds. Create one first.
            </Alert>
          ) : (
            <NativeSelect placeholder="Choose a room type" {...register('category_id')}>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} · {c.capacity} {c.capacity === 1 ? 'bed' : 'beds'} · {formatMoney(c.base_rate)} per {c.rate_unit}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>

        <FormGrid>
          <Field label="Block or wing" optional error={errors.block?.message}>
            <Input type="text" autoComplete="off" placeholder="e.g. A" {...register('block')} />
          </Field>
          <Field label="Floor" optional error={errors.floor?.message} help="Use 0 for the ground floor.">
            <Input type="number" inputMode="numeric" min={0} max={100} {...register('floor')} />
          </Field>
        </FormGrid>
      </FormSection>

      <FormSection title="Notes" description="Only staff see these.">
        <Field label="Notes" hideLabel optional error={errors.notes?.message}>
          <Textarea rows={3} placeholder="e.g. Window faces the road" {...register('notes')} />
        </Field>
      </FormSection>

      {serverError && <Alert tone="danger" title="Couldn’t save the room">{serverError}</Alert>}

      <FormFooter>
        <Button variant="secondary" onClick={() => router.back()}>Cancel</Button>
        <Button type="submit" loading={isSubmitting} disabled={categories.length === 0}>
          {roomId ? 'Save changes' : 'Add room'}
        </Button>
      </FormFooter>
    </form>
  )
}
