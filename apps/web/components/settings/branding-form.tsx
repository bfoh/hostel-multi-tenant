'use client'

import { useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { useForm, Controller, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Upload, X, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect } from '@/components/ui/input'
import { SwitchField } from '@/components/ui/switch'
import { FormSection, FormGrid } from '@/components/ui/form-layout'
import { toast } from '@/components/ui/toaster'
import { SettingsCard } from './settings-card'
import { extractDominantColor } from '@/lib/color/extract-dominant-color'

const schema = z.object({
  primary_color:             z.string().optional(),
  accent_color:              z.string().optional(),
  currency:                  z.string().length(3).default('GHS'),
  timezone:                  z.string().default('Africa/Accra'),
  roommate_matching_enabled: z.boolean().default(false),
})

type FormValues = z.infer<typeof schema>

interface Props {
  tenant: {
    id: string
    name: string
    slug: string
    primary_color: string | null
    accent_color:  string | null
    logo_url:      string | null
    currency:      string
    timezone:      string
    roommate_matching_enabled: boolean
  }
  isHotel?: boolean
}

export function BrandingForm({ tenant, isHotel }: Props) {
  const router = useRouter()
  const [serverError, setServerError] = useState<string | null>(null)

  // Logo upload state
  const [logoUrl, setLogoUrl] = useState<string | null>(tenant.logo_url)
  const [logoUploading, setLogoUploading] = useState(false)
  const [logoError, setLogoError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const { control, register, handleSubmit, watch, setValue, formState: { isSubmitting, isDirty } } = useForm<FormValues>({
    resolver: zodResolver(schema) as Resolver<FormValues>,
    defaultValues: {
      primary_color:             tenant.primary_color ?? '#159d82',
      accent_color:              tenant.accent_color  ?? '#F39C12',
      currency:                  tenant.currency,
      timezone:                  tenant.timezone,
      roommate_matching_enabled: tenant.roommate_matching_enabled ?? false,
    },
  })

  const primaryColor = watch('primary_color') ?? '#159d82'
  const accentColor  = watch('accent_color')  ?? '#F39C12'

  async function handleLogoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setLogoError(null)
    setLogoUploading(true)

    const form = new FormData()
    form.append('logo', file)

    // Auto-fill the brand color from the logo while it uploads — both
    // just read the same in-memory File, no reason to serialize them.
    const [res, dominantColor] = await Promise.all([
      fetch('/api/settings/logo', { method: 'POST', body: form }),
      extractDominantColor(file).catch(() => null),
    ])
    const data = await res.json().catch(() => ({}))

    if (!res.ok) {
      setLogoError(data.error ?? 'Upload failed.')
    } else {
      setLogoUrl(data.logo_url)
      if (dominantColor) setValue('primary_color', dominantColor, { shouldDirty: true })
      router.refresh()
    }
    setLogoUploading(false)
    if (fileRef.current) fileRef.current.value = ''
  }

  async function removeLogo() {
    setLogoUrl(null)
    await fetch('/api/settings/branding', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ logo_url: null }),
    })
    router.refresh()
  }

  async function onSubmit(values: FormValues) {
    setServerError(null)
    const res = await fetch('/api/settings/branding', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    })
    if (!res.ok) {
      const d = await res.json().catch(() => ({}))
      setServerError(d.error ?? 'Failed to save.')
      return
    }
    toast.success('Branding saved')
    router.refresh()
  }

  const noun = isHotel ? 'hotel' : 'hostel'

  // Plain function (not a component) so the inputs keep focus while typing.
  function colourField(name: 'primary_color' | 'accent_color', label: string, fallback: string) {
    return (
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <Field label={label}>
            <div className="flex items-center gap-2">
              <input
                type="color"
                aria-label={`${label} picker`}
                value={field.value ?? fallback}
                onChange={(e) => field.onChange(e.target.value)}
                className="size-11 shrink-0 cursor-pointer rounded-md border border-border-input bg-surface p-1 md:size-9"
              />
              <Input
                type="text"
                value={field.value ?? ''}
                onChange={(e) => field.onChange(e.target.value)}
                placeholder={fallback}
                className="font-mono text-[13px]"
              />
            </div>
          </Field>
        )}
      />
    )
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <SettingsCard
        hint={serverError ? <span className="text-danger">{serverError}</span> : isDirty ? 'You have unsaved changes.' : 'Applied to invoices, receipts and your booking page.'}
        footer={<Button type="submit" loading={isSubmitting}>Save branding</Button>}
      >
        <FormSection layout="split" title="Logo" description="PNG, JPG, WebP or SVG, up to 2 MB. Shown on invoices and receipts.">
          <div className="flex items-center gap-4">
            <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-surface-sunken">
              {logoUploading ? (
                <Loader2 className="size-5 animate-spin text-text-secondary" aria-label="Uploading" />
              ) : logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logoUrl} alt={`${tenant.name} logo`} className="size-full object-contain p-1" />
              ) : (
                <span className="text-xl font-semibold text-text-secondary" aria-hidden="true">
                  {tenant.name.charAt(0).toUpperCase()}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                leadingIcon={<Upload />}
                onClick={() => fileRef.current?.click()}
                disabled={logoUploading}
              >
                {logoUrl ? 'Replace logo' : 'Upload logo'}
              </Button>
              {logoUrl && (
                <Button type="button" variant="danger-ghost" size="sm" leadingIcon={<X />} onClick={removeLogo}>
                  Remove
                </Button>
              )}
            </div>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/svg+xml,image/webp"
            className="hidden"
            onChange={handleLogoChange}
          />
          {logoError && <p role="alert" className="text-[13px] text-danger">{logoError}</p>}
        </FormSection>

        <FormSection layout="split" title="Colours" description="We pick a main colour from your logo. Adjust it here if you like.">
          <FormGrid>
            {colourField('primary_color', 'Main colour', '#159d82')}
            {colourField('accent_color', 'Accent colour', '#F39C12')}
          </FormGrid>

          <div className="overflow-hidden rounded-lg border border-border">
            <p className="border-b border-border-muted bg-surface-raised px-3 py-2 text-xs font-medium text-text-secondary">
              Preview of your booking page
            </p>
            <div className="bg-surface p-4">
              <div className="flex items-center gap-3 rounded-md px-3 py-3" style={{ backgroundColor: primaryColor }}>
                <div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-md bg-white/20 text-sm font-semibold text-white">
                  {logoUrl
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={logoUrl} alt="" className="size-full object-contain p-0.5" />
                    : tenant.name.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">{tenant.name}</p>
                  <p className="text-xs text-white/80">Book your room online</p>
                </div>
              </div>
              <div className="mt-3 flex items-center gap-2">
                <span className="inline-flex h-9 items-center rounded-md px-4 text-sm font-medium text-white" style={{ backgroundColor: accentColor }}>
                  Book now
                </span>
                <span className="inline-flex h-9 items-center rounded-md border border-border px-4 text-sm font-medium" style={{ color: primaryColor }}>
                  See rooms
                </span>
              </div>
            </div>
          </div>
        </FormSection>

        <FormSection layout="split" title="Region" description="Used for prices, dates and times.">
          <FormGrid>
            <Field label="Currency">
              <NativeSelect {...register('currency')}>
                <option value="GHS">GHS — Ghana cedi</option>
                <option value="USD">USD — US dollar</option>
                <option value="EUR">EUR — Euro</option>
                <option value="GBP">GBP — Pound sterling</option>
              </NativeSelect>
            </Field>
            <Field label="Time zone">
              <NativeSelect {...register('timezone')}>
                <option value="Africa/Accra">Africa/Accra (GMT+0)</option>
                <option value="Africa/Lagos">Africa/Lagos (GMT+1)</option>
                <option value="Europe/London">Europe/London</option>
                <option value="America/New_York">America/New_York</option>
              </NativeSelect>
            </Field>
          </FormGrid>
        </FormSection>

        {/* A dorm/shared-room concept, not relevant to hotels */}
        {!isHotel && (
          <FormSection layout="split" title="Roommates" description={`For shared rooms in your ${noun}.`}>
            <Controller
              control={control}
              name="roommate_matching_enabled"
              render={({ field }) => (
                <SwitchField
                  label="Roommate matching"
                  description="Occupants booking a shared room fill in a short lifestyle survey, and rooms are assigned to keep roommates compatible. Staff get the roommate matching dashboard."
                  checked={!!field.value}
                  onCheckedChange={(v) => field.onChange(v)}
                />
              )}
            />
          </FormSection>
        )}
      </SettingsCard>
    </form>
  )
}
