'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { FormSection } from '@/components/ui/form-layout'
import { toast } from '@/components/ui/toaster'
import { SettingsCard } from './settings-card'
import { PasswordInput } from '@/components/ui/password-input'

const schema = z
  .object({
    newPassword: z
      .string()
      .min(8, 'At least 8 characters')
      .regex(/[A-Z]/, 'Include at least one uppercase letter')
      .regex(/[0-9]/, 'Include at least one number'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })

type FormValues = z.infer<typeof schema>

export function PasswordForm() {
  const [serverError, setServerError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  async function onSubmit(values: FormValues) {
    setServerError(null)
    const supabase = createClient()

    const { error } = await supabase.auth.updateUser({ password: values.newPassword })

    if (error) {
      setServerError(error.message)
      return
    }

    toast.success('Password changed')
    reset()
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <SettingsCard
        hint={serverError ? <span className="text-danger">{serverError}</span> : 'You stay signed in on this device.'}
        footer={<Button type="submit" loading={isSubmitting}>Change password</Button>}
      >
        <FormSection layout="split" title="Password" description="At least 8 characters, with an uppercase letter and a number.">
          <Field label="New password" error={errors.newPassword?.message}>
            <PasswordInput autoComplete="new-password" {...register('newPassword')} />
          </Field>
          <Field label="Confirm new password" error={errors.confirmPassword?.message}>
            <PasswordInput autoComplete="new-password" {...register('confirmPassword')} />
          </Field>
        </FormSection>
      </SettingsCard>
    </form>
  )
}
