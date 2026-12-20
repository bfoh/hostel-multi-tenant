'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useForm, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'

import Link from 'next/link'
import { UserPlus, Users, BedDouble } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect, Textarea } from '@/components/ui/input'
import { Combobox } from '@/components/ui/combobox'
import { DatePicker } from '@/components/ui/date-picker'
import { MoneyInput } from '@/components/ui/money-input'
import { FormPage, FormSection, FormGrid, FormFooter } from '@/components/ui/form-layout'
import { Alert, EmptyState } from '@/components/ui/feedback'
import { Money } from '@/components/ui/money'
import { formatMoney, formatDate } from '@/lib/format'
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
      const digits = values.guest_phone.replace(/[\s().-]/g, '')
      if (!/^\+?\d{9,15}$/.test(digits)) {
        setError('guest_phone', { message: 'Enter a phone number like 024 123 4567 or +233 24 123 4567' })
        return
      }
      if (values.guest_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.guest_email.trim())) {
        setError('guest_email', { message: 'Enter an email address like name@example.com, or leave it empty' })
        return
      }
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

    const data = await res.json().catch(() => null)
    if (!res.ok || !data?.id) {
      // Only ever show a sentence: an object here would crash the page.
      setServerError(
        typeof data?.error === 'string'
          ? data.error
          : res.ok
            ? 'The booking may not have saved. Check the bookings list before trying again.'
            : 'The booking could not be created. Check the details and try again.',
      )
      return
    }

    router.push(`/bookings/${data.id}`)
    router.refresh()
  }

  const occupantValue = watch('occupant_id') ?? ''
  const guestNoun = isHotel ? 'guest' : 'occupant'
  const selectedOccupant = occupants.find((o) => o.id === occupantValue)
  const nights =
    checkIn && checkOut ? Math.max(0, Math.round((new Date(checkOut).getTime() - new Date(checkIn).getTime()) / 86_400_000)) : null
  const unitLabel = (unit: string, n: number) => `${n} ${unit}${n === 1 ? '' : 's'}`

  const occupantOptions = occupants.map((o) => ({
    value: o.id,
    label: `${o.first_name} ${o.last_name}`,
    description: [o.phone, !isHotel ? o.student_id : null, !isHotel ? o.institution : null].filter(Boolean).join(' · '),
  }))

  const roomOptions = rooms.map((r) => {
    const cat = Array.isArray(r.category) ? r.category[0] : r.category
    const spots = (r as any).spotsRemaining ?? cat?.capacity ?? 1
    return {
      value: r.id,
      label: `Room ${r.room_number}${r.block ? ` · Block ${r.block}` : ''}`,
      description: [
        cat?.name,
        cat ? `${formatMoney(cat.base_rate)}/${cat.rate_unit}` : null,
        `${spots} spot${spots !== 1 ? 's' : ''} left`,
      ]
        .filter(Boolean)
        .join(' · '),
    }
  })

  const summary = (
    <div className="rounded-lg border border-border bg-surface">
      <div className="border-b border-border-muted px-4 py-3.5 sm:px-5">
        <h2 className="text-[15px] font-semibold text-text-primary">Summary</h2>
        <p className="mt-0.5 text-[13px] text-text-tertiary">Updates as you fill in the form.</p>
      </div>
      <dl className="divide-y divide-border-muted text-sm">
        <div className="flex items-start justify-between gap-4 px-4 py-3 sm:px-5">
          <dt className="text-text-secondary">{isHotel ? 'Guest' : 'Occupant'}</dt>
          <dd className="min-w-0 truncate text-right font-medium text-text-primary">
            {selectedOccupant
              ? `${selectedOccupant.first_name} ${selectedOccupant.last_name}`
              : isHotel && !useExistingOccupant
                ? 'New guest'
                : <span className="font-normal text-text-tertiary">Not chosen</span>}
          </dd>
        </div>
        <div className="flex items-start justify-between gap-4 px-4 py-3 sm:px-5">
          <dt className="text-text-secondary">Room</dt>
          <dd className="min-w-0 text-right">
            {selectedRoom ? (
              <>
                <p className="font-medium text-text-primary">Room {selectedRoom.room_number}</p>
                {roomCategory && <p className="text-[13px] text-text-tertiary">{roomCategory.name}</p>}
              </>
            ) : (
              <span className="text-text-tertiary">Not chosen</span>
            )}
          </dd>
        </div>
        <div className="flex items-start justify-between gap-4 px-4 py-3 sm:px-5">
          <dt className="text-text-secondary">Stay</dt>
          <dd className="num text-right">
            {checkIn ? (
              <>
                <p className="font-medium text-text-primary">
                  {formatDate(checkIn)}
                  {checkOut ? ` – ${formatDate(checkOut)}` : ''}
                </p>
                {nights !== null && nights > 0 && (
                  <p className="text-[13px] text-text-tertiary">
                    {nights} night{nights === 1 ? '' : 's'}
                  </p>
                )}
              </>
            ) : (
              <span className="text-text-tertiary">No dates yet</span>
            )}
          </dd>
        </div>
        {roomCategory && (
          <div className="flex flex-col gap-2 px-4 py-3 sm:px-5">
            <div className="flex justify-between gap-4">
              <dt className="text-text-secondary">
                Rate{units > 1 ? ` × ${unitLabel(roomCategory.rate_unit, units)}` : ` per ${roomCategory.rate_unit}`}
              </dt>
              <dd>
                <Money value={roomCategory.base_rate} />
              </dd>
            </div>
            {discountPesewas > 0 && (
              <div className="flex justify-between gap-4">
                <dt className="text-text-secondary">Discount</dt>
                <dd>
                  <Money value={-discountPesewas} />
                </dd>
              </div>
            )}
          </div>
        )}
        <div className="flex items-baseline justify-between gap-4 rounded-b-lg bg-surface-raised px-4 py-3.5 sm:px-5">
          <dt className="font-medium text-text-primary">Total</dt>
          <dd className="text-lg font-semibold text-text-primary">
            <Money value={finalAmount} />
          </dd>
        </div>
      </dl>
    </div>
  )

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      {/* Values set by the pickers below */}
      <input type="hidden" {...register('occupant_id')} />
      <input type="hidden" {...register('room_id')} />
      <input type="hidden" {...register('check_in_date')} />
      <input type="hidden" {...register('check_out_date')} />

      {/* Summary: right rail on wide screens; above the submit bar on phone and tablet. */}
      <FormPage aside={<div className="hidden xl:block">{summary}</div>}>
        <div className="flex flex-col gap-5">
          {/* Occupant / guest */}
          <FormSection
            title="Who’s staying"
            description={
              isHotel && !useExistingOccupant
                ? 'They’ll be added to your guest list. Booking with the same phone number again matches this guest instead of creating a duplicate.'
                : `Search by name${isHotel ? '' : ', student ID'} or phone.`
            }
            actions={
              isHotel ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  leadingIcon={useExistingOccupant ? <UserPlus /> : <Users />}
                  onClick={() => setUseExistingOccupant((p) => !p)}
                >
                  {useExistingOccupant ? 'New guest instead' : 'Existing guest'}
                </Button>
              ) : undefined
            }
          >
            {isHotel && !useExistingOccupant ? (
              <FormGrid>
                <Field label="First name" required error={errors.guest_first_name?.message}>
                  <Input type="text" autoComplete="off" {...register('guest_first_name')} />
                </Field>
                <Field label="Last name" required error={errors.guest_last_name?.message}>
                  <Input type="text" autoComplete="off" {...register('guest_last_name')} />
                </Field>
                <Field label="Phone" required error={errors.guest_phone?.message}>
                  <Input type="tel" inputMode="tel" autoComplete="off" {...register('guest_phone')} />
                </Field>
                <Field label="Email" optional error={errors.guest_email?.message}>
                  <Input type="email" autoComplete="off" {...register('guest_email')} />
                </Field>
              </FormGrid>
            ) : occupants.length === 0 ? (
              <EmptyState
                size="sm"
                align="start"
                className="px-0 py-2"
                icon={<UserPlus />}
                title={`No ${guestNoun}s yet`}
                description={`Add the ${guestNoun} first, then come back to book them a room.`}
                action={
                  <Button asChild variant="secondary" size="sm">
                    <Link href="/occupants/new">Add {guestNoun}</Link>
                  </Button>
                }
              />
            ) : (
              <Field
                label={isHotel ? 'Guest' : 'Occupant'}
                required
                error={errors.occupant_id?.message}
                labelAction={
                  <Link
                    href={`/occupants/new?returnTo=${encodeURIComponent('/bookings/new')}`}
                    className="-my-3.5 inline-flex min-h-11 items-center rounded-sm px-1 text-[13px] font-medium text-brand-text hover:underline"
                  >
                    Add new {guestNoun}
                  </Link>
                }
              >
                <Combobox
                  options={occupantOptions}
                  value={occupantValue}
                  onValueChange={(v) => setValue('occupant_id', v, { shouldDirty: true })}
                  placeholder={`Choose ${guestNoun}`}
                  searchPlaceholder={isHotel ? 'Search name or phone' : 'Search name, phone or student ID'}
                  emptyText={`No ${guestNoun}s match`}
                />
              </Field>
            )}
          </FormSection>

          {/* Room */}
          <FormSection title="Room" description="Only rooms with a free bed or space are listed.">
            {rooms.length === 0 ? (
              <EmptyState
                size="sm"
                align="start"
                className="px-0 py-2"
                icon={<BedDouble />}
                title="No rooms available"
                description="Every room is full, under maintenance or blocked."
                action={
                  <Button asChild variant="secondary" size="sm">
                    <Link href="/rooms">View rooms</Link>
                  </Button>
                }
              />
            ) : (
              <Field label="Available rooms" required error={errors.room_id?.message}>
                <Combobox
                  options={roomOptions}
                  value={selectedRoomId ?? ''}
                  onValueChange={(v) => setValue('room_id', v, { shouldDirty: true, shouldValidate: !!errors.room_id })}
                  placeholder="Choose a room"
                  searchPlaceholder="Search room, block or type"
                  emptyText="No rooms match"
                />
              </Field>
            )}
            {roomCategory && (
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-md bg-brand-subtle px-3 py-2.5 text-sm">
                <span className="font-medium text-brand-text">{roomCategory.name}</span>
                <span className="text-[13px] text-brand-text">
                  Sleeps {roomCategory.capacity} · <Money value={roomCategory.base_rate} />/{roomCategory.rate_unit}
                </span>
              </div>
            )}
          </FormSection>

          {/* Stay */}
          <FormSection
            title="Stay"
            description={isHotel ? 'Check-out defaults to one night after check-in.' : 'Check-out defaults to about one semester (four months) after check-in.'}
          >
            <FormGrid>
              <Field label="Check-in" required error={errors.check_in_date?.message}>
                <DatePicker
                  value={checkIn ?? ''}
                  onValueChange={(v) => setValue('check_in_date', v, { shouldDirty: true, shouldValidate: !!errors.check_in_date })}
                  placeholder="Choose date"
                />
              </Field>
              <Field label="Check-out" required error={errors.check_out_date?.message}>
                <DatePicker
                  value={checkOut ?? ''}
                  onValueChange={(v) => setValue('check_out_date', v, { shouldDirty: true, shouldValidate: !!errors.check_out_date })}
                  min={checkIn || undefined}
                  placeholder="Choose date"
                />
              </Field>
              {!isHotel && (
                <Field label="Semester" optional>
                  <Input type="text" placeholder="e.g. First semester 2026/27" {...register('semester')} />
                </Field>
              )}
              <Field label="Booking source">
                {/* Native select: the chosen value is in the server HTML, never blank before hydration. */}
                <NativeSelect {...register('source')}>
                  <option value="walk_in">Walk-in</option>
                  <option value="phone">Phone</option>
                  <option value="website">Website</option>
                  <option value="referral">Referral</option>
                </NativeSelect>
              </Field>
            </FormGrid>
          </FormSection>

          {/* Pricing */}
          <FormSection title="Discount" description="Optional. Comes off the total before payment.">
            <FormGrid>
              <Field label="Amount" optional error={errors.discount_amount ? 'Enter an amount in cedis, like 50 or 50.00' : undefined}>
                <MoneyInput {...register('discount_amount')} />
              </Field>
              <Field label="Reason" optional>
                <Input type="text" placeholder="Early booking, loyalty…" {...register('discount_reason')} />
              </Field>
            </FormGrid>
          </FormSection>

          {/* Payment */}
          <FormSection title="Payment" description="Record what the guest pays now, or leave it for later.">
            <PaymentSplitInput totalDue={finalAmount} value={payment} onChange={setPayment} />
          </FormSection>

          {/* Notes */}
          <FormSection title="Notes">
            <Field label="Notes for the team" optional>
              <Textarea rows={3} autoGrow placeholder="Anything the team should know" {...register('notes')} />
            </Field>
          </FormSection>
        </div>

        <div className="mt-5 xl:hidden">{summary}</div>

        {serverError && (
          <Alert tone="danger" title="Couldn’t create the booking" className="mt-5" role="alert">
            {serverError}
          </Alert>
        )}

        <FormFooter
          start={
            roomCategory ? (
              <span className="text-sm">
                Total <Money value={finalAmount} className="font-semibold text-text-primary" />
              </span>
            ) : undefined
          }
        >
          <Button type="button" variant="secondary" onClick={() => router.back()}>
            Cancel
          </Button>
          <Button type="submit" loading={isSubmitting}>
            Create booking
          </Button>
        </FormFooter>
      </FormPage>
    </form>
  )
}
