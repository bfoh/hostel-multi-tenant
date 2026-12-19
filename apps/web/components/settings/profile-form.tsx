'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect } from '@/components/ui/input'
import { FormSection, FormGrid } from '@/components/ui/form-layout'
import { toast } from '@/components/ui/toaster'
import { LocateFixed, ExternalLink } from 'lucide-react'
import { SettingsCard } from './settings-card'
import { SITE_DOMAIN } from '@/lib/brand'
import { formatLatLng, inGhana, isShortMapsLink, mapsPinUrl, parseMapLocation, storedPin } from '@/lib/map-location'

const schema = z.object({
  name:           z.string().min(2, 'Name is required'),
  tagline:        z.string().max(200).optional(),
  contact_phone:  z.string().max(30).optional(),
  contact_email:  z.string().email('Invalid email').optional().or(z.literal('')),
  address_line1:  z.string().max(200).optional(),
  address_city:   z.string().max(100).optional(),
  address_region: z.string().max(100).optional(),
  website_url:    z.string().url('Invalid URL').optional().or(z.literal('')),
  custom_domain:  z.string().max(253).optional().or(z.literal('')),
  map_location:   z.string().max(2000).optional(),
})

type FormValues = z.infer<typeof schema>

interface Props {
  tenant: {
    name: string
    slug: string
    custom_domain: string | null
    tagline: string | null
    contact_phone: string | null
    contact_email: string | null
    address_line1: string | null
    address_city: string | null
    address_region: string | null
    website_url: string | null
    latitude?: number | null
    longitude?: number | null
  }
  isHotel?: boolean
}

const GHANA_REGIONS = [
  'Greater Accra', 'Ashanti', 'Western', 'Central', 'Eastern',
  'Volta', 'Northern', 'Upper East', 'Upper West', 'Brong-Ahafo',
  'Oti', 'Bono', 'Bono East', 'Ahafo', 'Savannah',
  'North East', 'Western North',
]

export function ProfileForm({ tenant, isHotel }: Props) {
  const router = useRouter()
  const [serverError, setServerError] = useState<string | null>(null)
  const nounCapitalized = isHotel ? 'Hotel' : 'Hostel'
  const domainExample = isHotel ? 'yourhotel.com' : 'yourhostel.com'

  const [locating, setLocating] = useState(false)
  const { register, handleSubmit, reset, watch, setValue, setError, formState: { errors, isSubmitting, isDirty } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name:           tenant.name,
      tagline:        tenant.tagline ?? '',
      contact_phone:  tenant.contact_phone ?? '',
      contact_email:  tenant.contact_email ?? '',
      address_line1:  tenant.address_line1 ?? '',
      address_city:   tenant.address_city ?? '',
      address_region: tenant.address_region ?? '',
      website_url:    tenant.website_url ?? '',
      custom_domain:  tenant.custom_domain ?? '',
      map_location:   savedPinText(tenant),
    },
  })

  // Sync form with fresh server data after save + router.refresh()
  useEffect(() => {
    reset({
      name:           tenant.name,
      tagline:        tenant.tagline ?? '',
      contact_phone:  tenant.contact_phone ?? '',
      contact_email:  tenant.contact_email ?? '',
      address_line1:  tenant.address_line1 ?? '',
      address_city:   tenant.address_city ?? '',
      address_region: tenant.address_region ?? '',
      website_url:    tenant.website_url ?? '',
      custom_domain:  tenant.custom_domain ?? '',
      map_location:   savedPinText(tenant),
    })
  }, [tenant, reset])

  async function onSubmit(values: FormValues) {
    setServerError(null)
    const res = await fetch('/api/settings/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    })
    if (!res.ok) {
      const d = await res.json().catch(() => ({}))
      if (d.field === 'map_location' && typeof d.error === 'string') {
        setError('map_location', { message: d.error }, { shouldFocus: true })
        return
      }
      setServerError(typeof d.error === 'string' ? d.error : 'Some details weren’t accepted. Check the fields and try again.')
      return
    }
    toast.success('Profile saved')
    router.refresh()
  }

  // What the pin field currently says, read the same way the server will.
  const pinText = watch('map_location') ?? ''
  const pin = parseMapLocation(pinText)
  const pinHelp = pin
    ? inGhana(pin)
      ? <>Pin at {formatLatLng(pin)}. <a href={mapsPinUrl(pin)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-brand-text underline-offset-4 hover:underline">Check it on Google Maps <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /><span className="sr-only">(opens in a new tab)</span></a></>
      : 'That point isn’t in Ghana. Check that the two numbers aren’t swapped.'
    : isShortMapsLink(pinText)
      ? 'We’ll read the location from this link when you save.'
      : 'In Google Maps, press and hold on your building, then copy the numbers it shows (or use Share → Copy link) and paste them here. Guests get exact directions.'

  function fillCurrentLocation() {
    if (!navigator.geolocation) {
      toast.error('This browser can’t share its location. Paste a Google Maps link instead.')
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false)
        setValue('map_location', formatLatLng({ lat: pos.coords.latitude, lng: pos.coords.longitude }), { shouldDirty: true, shouldValidate: true })
      },
      () => {
        setLocating(false)
        toast.error('We couldn’t get your location. Allow location access, or paste a Google Maps link instead.')
      },
      { enableHighAccuracy: true, timeout: 15000 },
    )
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <SettingsCard
        hint={serverError ? <span className="text-danger">{serverError}</span> : isDirty ? 'You have unsaved changes.' : 'Shown on invoices, receipts and your booking page.'}
        footer={
          <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
            Save profile
          </Button>
        }
      >
        <FormSection layout="split" title="Name" description={`How your ${nounCapitalized.toLowerCase()} is named everywhere guests see it.`}>
          <Field label={`${nounCapitalized} name`} required error={errors.name?.message}>
            <Input type="text" {...register('name')} />
          </Field>
          <Field label="Tagline" optional help={`Appears on invoices below your ${nounCapitalized.toLowerCase()} name.`}>
            <Input type="text" {...register('tagline')} placeholder="Your home away from home" />
          </Field>
        </FormSection>

        <FormSection layout="split" title="Web address" description="Where guests find your booking page.">
          <Field label="Beddilo address" help="Created for you. It always works and can’t be changed.">
            <Input readOnly value={`${tenant.slug}.${SITE_DOMAIN}`} className="font-mono text-[13px]" aria-readonly="true" />
          </Field>
          <Field
            label="Custom domain"
            optional
            help={<>Your own web address for your booking page. Both addresses will work. The <Link href="/settings/domain" className="font-medium text-brand-text underline-offset-4 hover:underline">Custom domain page</Link> shows the setting to add where you bought the domain, and whether it’s working.</>}
          >
            <Input type="text" {...register('custom_domain')} placeholder={`bookings.${domainExample}`} className="font-mono text-[13px]" />
          </Field>
          <Field label="Website" optional error={errors.website_url?.message}>
            <Input type="url" {...register('website_url')} placeholder={`https://${domainExample}`} />
          </Field>
        </FormSection>

        <FormSection layout="split" title="Contact" description="How guests reach you.">
          <FormGrid>
            <Field label="Phone number" error={errors.contact_phone?.message}>
              <Input type="tel" {...register('contact_phone')} placeholder="0244 000 000" />
            </Field>
            <Field label="Email address" error={errors.contact_email?.message}>
              <Input type="email" {...register('contact_email')} placeholder={`info@${domainExample}`} />
            </Field>
          </FormGrid>
        </FormSection>

        <FormSection layout="split" title="Address" description="Printed on invoices and shown on your listing.">
          <Field label="Street address">
            <Input type="text" {...register('address_line1')} placeholder="House No. 12, Community 18" />
          </Field>
          <FormGrid>
            <Field label="City or town">
              <Input type="text" {...register('address_city')} placeholder="Tema" />
            </Field>
            <Field label="Region">
              <NativeSelect {...register('address_region')} placeholder="Choose a region">
                {GHANA_REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
              </NativeSelect>
            </Field>
          </FormGrid>
          <Field
            label="Map pin"
            optional
            help={pinHelp}
            error={errors.map_location?.message}
            labelAction={
              <Button type="button" variant="link" size="xs" onClick={fillCurrentLocation} loading={locating} leadingIcon={<LocateFixed />}>
                I’m at the property now
              </Button>
            }
          >
            <Input type="text" inputMode="url" autoComplete="off" {...register('map_location')} placeholder="5.6037, -0.1870 or a Google Maps link" />
          </Field>
        </FormSection>
      </SettingsCard>
    </form>
  )
}

function savedPinText(tenant: Props['tenant']): string {
  const pin = storedPin(tenant.latitude, tenant.longitude)
  return pin ? formatLatLng(pin) : ''
}
