'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useForm, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatGHS } from '@/lib/utils'
import { billableUnits } from '@/lib/bookings/stay-pricing'
import {
  PaymentSplitInput, defaultPaymentSplitValue, derivePayments, isPaymentSplitValid,
  type PaymentSplitValue,
} from '@/components/bookings/payment-split-input'

// occupant_id is only truly required when picking an existing occupant
// (always true for hostels, or a hotel using the "existing guest" toggle).
// A hotel using the inline guest fields instead sends guest_* fields and
// leaves occupant_id blank — enforced at submit time (see buildSchema),
// not here, since react-hook-form's resolver needs one static shape.
const schema = z.object({
  occupant_id:      z.string().optional(),
  guest_first_name: z.string().optional(),
  guest_last_name:  z.string().optional(),
  guest_phone:      z.string().optional(),
  guest_email:      z.string().optional(),
  room_id:        z.string().uuid('Select a room'),
  check_in_date:  z.string().min(1, 'Check-in date is required'),
  check_out_date: z.string().min(1, 'Check-out date is required'),
  source:         z.enum(['walk_in', 'phone', 'website', 'widget', 'voice_ai', 'referral']),
  semester:       z.string().optional(),
  discount_amount:z.coerce.number().min(0).default(0),  // entered in GH₵, converted to pesewas on submit
  discount_reason:z.string().max(200).optional(),
  notes:          z.string().max(500).optional(),
})

type FormValues = z.infer<typeof schema>

interface Room {
  id: string
  room_number: string
  block: string | null
  floor: number | null
  status: string
  category: { id: string; name: string; type: string; base_rate: number; rate_unit: string; capacity: number } | { id: string; name: string; type: string; base_rate: number; rate_unit: string; capacity: number }[] | null
}

interface Occupant {
  id: string
  first_name: string
  last_name: string
  phone: string
  student_id: string | null
  institution: string | null
  status: string
}

interface Props {
  rooms: Room[]
  occupants: Occupant[]
  preselectedRoomId?: string
  preselectedOccupantId?: string
  /** yyyy-mm-dd, e.g. from a calendar cell. */
  preselectedCheckIn?: string
  isHotel?: boolean
}

export function BookingForm({ rooms, occupants, preselectedRoomId, preselectedOccupantId, preselectedCheckIn, isHotel }: Props) {
  const router = useRouter()
  const [serverError, setServerError] = useState<string | null>(null)
  // Hotels capture guest details inline by default (matching the "guest
  // info taken through the booking form" flow) — the dropdown is an
  // explicit opt-in for picking a known repeat guest. Hostels keep the
  // dropdown-only flow unchanged.
  const [useExistingOccupant, setUseExistingOccupant] = useState(!isHotel)
  const [payment, setPayment] = useState<PaymentSplitValue>(defaultPaymentSplitValue())

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema) as Resolver<FormValues>,
    defaultValues: {
      source:          'walk_in',
      discount_amount: 0,
      room_id:         preselectedRoomId ?? '',
      occupant_id:     preselectedOccupantId ?? '',
      ...(preselectedCheckIn ? { check_in_date: preselectedCheckIn } : {}),
    },
  })

  const selectedRoomId = watch('room_id')
  const checkIn = watch('check_in_date')
  const checkOut = watch('check_out_date')
  const discountAmount = watch('discount_amount') ?? 0

  const selectedRoom = rooms.find((r) => r.id === selectedRoomId)
  const roomCategory = selectedRoom?.category
    ? Array.isArray(selectedRoom.category) ? selectedRoom.category[0] : selectedRoom.category
    : null

  // Auto-set checkout when check_in changes — a hotel stay defaults to one
  // night, a hostel booking defaults to one semester (~4 months).
  useEffect(() => {
    if (checkIn && !checkOut) {
      const d = new Date(checkIn)
      if (isHotel) d.setDate(d.getDate() + 1)
      else d.setMonth(d.getMonth() + 4)
      setValue('check_out_date', d.toISOString().slice(0, 10))
    }
  }, [checkIn, checkOut, setValue, isHotel])

  // Mirrors the server (lib/bookings/create-booking.ts): rate × billable units.
  const units = roomCategory ? billableUnits(roomCategory.rate_unit, checkIn ?? '', checkOut) : 1
  const totalAmount = (roomCategory?.base_rate ?? 0) * units
  const discountPesewas = Math.round(Number(discountAmount) * 100)
  const finalAmount = Math.max(0, totalAmount - discountPesewas)

  async function onSubmit(values: FormValues) {
    setServerError(null)

    const usingExisting = !isHotel || useExistingOccupant
    if (usingExisting && !values.occupant_id) {
      setError('occupant_id', { message: 'Select an occupant' })
      return
    }
    if (!usingExisting) {
      if (!values.guest_first_name) { setError('guest_first_name', { message: 'Required' }); return }
      if (!values.guest_last_name)  { setError('guest_last_name',  { message: 'Required' }); return }
      if (!values.guest_phone)      { setError('guest_phone',      { message: 'Required' }); return }
    }

    if (!isPaymentSplitValid(payment, finalAmount)) {
      setServerError(
        payment.type === 'full'
          ? 'The split must add up to the full amount.'
          : 'Enter a valid partial amount (less than the total, more than zero).',
      )
      return
    }

    const { occupant_id, guest_first_name, guest_last_name, guest_phone, guest_email, ...rest } = values

    const res = await fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...rest,
        ...(usingExisting
          ? { occupant_id }
          : { guest: { firstName: guest_first_name, lastName: guest_last_name, phone: guest_phone, email: guest_email || undefined } }),
        discount_amount: Math.round(values.discount_amount * 100), // convert GH₵ → pesewas
        payments: derivePayments(payment),
      }),
    })

    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      setServerError(data.error ?? 'Booking creation failed.')
      return
    }

    const data = await res.json()
    router.push(`/bookings/${data.id}`)
    router.refresh()
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
      {/* Occupant / guest */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>{isHotel ? 'Guest' : 'Occupant'}</CardTitle>
          {isHotel && (
            <button
              type="button"
              onClick={() => setUseExistingOccupant((p) => !p)}
              className="text-xs text-brand hover:text-brand-hover"
            >
              {useExistingOccupant ? '+ New guest instead' : 'Existing guest? Search instead'}
            </button>
          )}
        </CardHeader>
        <CardContent className="pt-0 space-y-3">
          {isHotel && !useExistingOccupant ? (
            <div className="space-y-3">
              <p className="text-xs text-text-tertiary">
                Enter the guest's details — they'll be added to your guest list automatically.
                Booking with the same phone number again will match this guest instead of creating a duplicate.
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-text-primary">First name <span className="text-danger">*</span></label>
                  <input type="text" {...register('guest_first_name')} className="input-base" />
                  {errors.guest_first_name && <p className="text-xs text-danger">{errors.guest_first_name.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-text-primary">Last name <span className="text-danger">*</span></label>
                  <input type="text" {...register('guest_last_name')} className="input-base" />
                  {errors.guest_last_name && <p className="text-xs text-danger">{errors.guest_last_name.message}</p>}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-text-primary">Phone <span className="text-danger">*</span></label>
                  <input type="tel" {...register('guest_phone')} className="input-base" />
                  {errors.guest_phone && <p className="text-xs text-danger">{errors.guest_phone.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-text-primary">Email</label>
                  <input type="email" {...register('guest_email')} className="input-base" />
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-text-primary">
                  Select occupant <span className="text-danger">*</span>
                </label>
                {occupants.length === 0 ? (
                  <div className="rounded-md border border-dashed border-border p-3 text-sm text-text-secondary">
                    No occupants found.{' '}
                    <a href="/occupants/new" className="text-brand underline">Add an occupant first.</a>
                  </div>
                ) : (
                  <select {...register('occupant_id')} className="input-base">
                    <option value="">Select occupant…</option>
                    {occupants.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.first_name} {o.last_name} — {o.phone}
                        {!isHotel && o.student_id ? ` (${o.student_id})` : ''}
                      </option>
                    ))}
                  </select>
                )}
                {errors.occupant_id && <p className="text-xs text-danger">{errors.occupant_id.message}</p>}
              </div>
              <div className="flex justify-end">
                <a
                  href={`/occupants/new?returnTo=${encodeURIComponent('/bookings/new')}`}
                  className="text-xs text-brand hover:text-brand-hover"
                >
                  + Add new occupant
                </a>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Room selection */}
      <Card>
        <CardHeader><CardTitle>Room</CardTitle></CardHeader>
        <CardContent className="pt-0 space-y-3">
          {rooms.length === 0 ? (
            <div className="rounded-md border border-dashed border-border p-3 text-sm text-text-secondary">
              No available rooms.{' '}
              <a href="/rooms" className="text-brand underline">View rooms →</a>
            </div>
          ) : (
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-text-primary">
                Select room <span className="text-danger">*</span>
              </label>
              <select {...register('room_id')} className="input-base">
                <option value="">Select room…</option>
                {rooms.map((r) => {
                  const cat = Array.isArray(r.category) ? r.category[0] : r.category
                  return (
                    <option key={r.id} value={r.id}>
                      Room {r.room_number}
                      {r.block ? ` (Block ${r.block})` : ''}
                      {cat ? ` — ${cat.name} · ${formatGHS(cat.base_rate)}/${cat.rate_unit}` : ''}
                      {' '}· {(r as any).spotsRemaining ?? cat?.capacity ?? 1} spot{((r as any).spotsRemaining ?? cat?.capacity ?? 1) !== 1 ? 's' : ''} left
                    </option>
                  )
                })}
              </select>
              {errors.room_id && <p className="text-xs text-danger">{errors.room_id.message}</p>}
            </div>
          )}

          {roomCategory && (
            <div className="rounded-lg bg-brand-subtle px-3 py-2.5 text-sm">
              <p className="font-medium text-brand">{roomCategory.name}</p>
              <p className="mt-0.5 text-xs text-brand/70">
                Capacity: {roomCategory.capacity} · Rate:{' '}
                <span className="currency-amount">{formatGHS(roomCategory.base_rate)}/{roomCategory.rate_unit}</span>
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dates */}
      <Card>
        <CardHeader><CardTitle>Dates</CardTitle></CardHeader>
        <CardContent className="pt-0 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-text-primary">
                Check-in <span className="text-danger">*</span>
              </label>
              <input type="date" {...register('check_in_date')} className="input-base" />
              {errors.check_in_date && <p className="text-xs text-danger">{errors.check_in_date.message}</p>}
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-text-primary">
                Check-out <span className="text-danger">*</span>
              </label>
              <input type="date" {...register('check_out_date')} className="input-base" />
              {errors.check_out_date && <p className="text-xs text-danger">{errors.check_out_date.message}</p>}
            </div>
          </div>

          <div className={isHotel ? '' : 'grid grid-cols-2 gap-4'}>
            {!isHotel && (
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-text-primary">Semester</label>
                <input
                  type="text"
                  placeholder="e.g. SEM1_2025"
                  {...register('semester')}
                  className="input-base"
                />
              </div>
            )}
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-text-primary">Booking source</label>
              <select {...register('source')} className="input-base">
                <option value="walk_in">Walk-in</option>
                <option value="phone">Phone</option>
                <option value="website">Website</option>
                <option value="referral">Referral</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Pricing */}
      <Card>
        <CardHeader><CardTitle>Pricing</CardTitle></CardHeader>
        <CardContent className="pt-0 space-y-3">
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-text-primary">Discount (GH₵)</label>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-text-tertiary">GH₵</span>
              <input
                type="number"
                min={0}
                step={0.01}
                placeholder="0.00"
                {...register('discount_amount')}
                className="input-base pl-10 font-mono"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-text-primary">Discount reason</label>
            <input
              type="text"
              placeholder="Early booking, loyalty, etc."
              {...register('discount_reason')}
              className="input-base"
            />
          </div>
          {roomCategory && (
            <div className="rounded-lg bg-surface-sunken px-3 py-2.5 space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-text-secondary">Rate</span>
                <span className="currency-amount">
                  {formatGHS(roomCategory.base_rate)}
                  {units > 1 && ` × ${units} ${roomCategory.rate_unit}s`}
                </span>
              </div>
              {discountPesewas > 0 && (
                <div className="flex justify-between">
                  <span className="text-text-secondary">Discount</span>
                  <span className="currency-amount text-success">−{formatGHS(discountPesewas)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-border pt-1 font-semibold">
                <span>Total</span>
                <span className="currency-amount">{formatGHS(finalAmount)}</span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Payment */}
      <Card>
        <CardHeader><CardTitle>Payment</CardTitle></CardHeader>
        <CardContent className="pt-0">
          <PaymentSplitInput totalDue={finalAmount} value={payment} onChange={setPayment} />
        </CardContent>
      </Card>

      {/* Notes */}
      <Card>
        <CardHeader><CardTitle>Notes</CardTitle></CardHeader>
        <CardContent className="pt-0">
          <textarea
            rows={3}
            placeholder="Any special notes…"
            {...register('notes')}
            className="input-base resize-none"
          />
        </CardContent>
      </Card>

      {serverError && (
        <div className="rounded-md bg-danger-subtle px-3 py-2 text-sm text-danger">{serverError}</div>
      )}

      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => router.back()}
          className="flex-1 rounded-md border border-border bg-surface px-4 py-2.5 text-sm font-medium text-text-primary hover:bg-surface-raised transition-colors"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="flex-1 rounded-md bg-brand px-4 py-2.5 text-sm font-semibold text-brand-fg hover:bg-brand-hover transition-colors disabled:opacity-50"
        >
          {isSubmitting ? 'Creating booking…' : 'Create Booking'}
        </button>
      </div>
    </form>
  )
}
