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
import { SettingsCard } from './settings-card'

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

  const { register, handleSubmit, reset, formState: { errors, isSubmitting, isDirty } } = useForm<FormValues>({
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
      setServerError(d.error ?? 'Failed to save.')
      return
    }
    toast.success('Profile saved')
    router.refresh()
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
            <Input readOnly value={`${tenant.slug}.ghh.com`} className="font-mono text-[13px]" aria-readonly="true" />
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
        </FormSection>
      </SettingsCard>
    </form>
  )
}
