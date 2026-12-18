'use client'

import * as React from 'react'
import * as LabelPrimitive from '@radix-ui/react-label'
import { AlertCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Field — label, control, help text and error, wired for screen readers.
 *
 *   <Field label="Guest name" help="As on their ID" error={errors.name}>
 *     <Input name="name" />
 *   </Field>
 *
 * The control inside picks up `id`, `aria-describedby` and `aria-invalid`
 * from the Field automatically (Input, Textarea, Select, MoneyInput,
 * DatePicker, Combobox, PasswordInput all read it). The error is announced
 * (role="alert"). `optional` adds "(optional)" after the label; `required`
 * adds nothing visible (most fields are required) but sets aria-required.
 */

interface FieldContextValue {
  id: string
  describedBy?: string
  invalid: boolean
  required?: boolean
  disabled?: boolean
}

const FieldContext = React.createContext<FieldContextValue | null>(null)

export function useField() {
  return React.useContext(FieldContext)
}

/** Props a control should spread to join its Field. Explicit props win. */
export function useFieldControlProps<P extends { id?: string; 'aria-describedby'?: string; 'aria-invalid'?: unknown; required?: boolean; disabled?: boolean }>(
  props: P,
) {
  const field = useField()
  if (!field) return props
  return {
    ...props,
    id: props.id ?? field.id,
    'aria-describedby': [field.describedBy, props['aria-describedby']].filter(Boolean).join(' ') || undefined,
    'aria-invalid': props['aria-invalid'] ?? (field.invalid || undefined),
    required: props.required ?? field.required,
    disabled: props.disabled ?? field.disabled,
  }
}

export const Label = React.forwardRef<
  React.ElementRef<typeof LabelPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof LabelPrimitive.Root>
>(({ className, ...props }, ref) => (
  <LabelPrimitive.Root
    ref={ref}
    className={cn('text-sm font-medium leading-5 text-text-primary peer-disabled:opacity-60', className)}
    {...props}
  />
))
Label.displayName = 'Label'

export function HelpText({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('text-[13px] leading-[18px] text-text-secondary', className)} {...props} />
}

export function FieldError({ className, children, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  if (!children) return null
  return (
    <p role="alert" className={cn('flex items-start gap-1.5 text-[13px] leading-[18px] text-danger', className)} {...props}>
      <AlertCircle className="mt-px size-3.5 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  )
}

export interface FieldProps {
  label?: React.ReactNode
  /** Visually hide the label (still read by screen readers) */
  hideLabel?: boolean
  help?: React.ReactNode
  error?: React.ReactNode
  optional?: boolean
  required?: boolean
  disabled?: boolean
  /** Use when the control isn't a Beddilo primitive and has its own id */
  htmlFor?: string
  /** Something on the right of the label row (e.g. "Forgot password?") */
  labelAction?: React.ReactNode
  className?: string
  children: React.ReactNode
}

export function Field({
  label,
  hideLabel,
  help,
  error,
  optional,
  required,
  disabled,
  htmlFor,
  labelAction,
  className,
  children,
}: FieldProps) {
  const autoId = React.useId()
  const id = htmlFor ?? `f${autoId.replace(/:/g, '')}`
  const helpId = help ? `${id}-help` : undefined
  const errorId = error ? `${id}-error` : undefined
  const ctx = React.useMemo<FieldContextValue>(
    () => ({
      id,
      describedBy: [errorId, helpId].filter(Boolean).join(' ') || undefined,
      invalid: Boolean(error),
      required,
      disabled,
    }),
    [id, errorId, helpId, error, required, disabled],
  )

  return (
    <FieldContext.Provider value={ctx}>
      <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
        {label && (
          <div className={cn('flex justify-between gap-3', labelAction ? 'items-center' : 'items-baseline', hideLabel && 'sr-only')}>
            <Label htmlFor={id}>
              {label}
              {optional && <span className="font-normal text-text-tertiary"> (optional)</span>}
            </Label>
            {/* "Forgot?"-style links are a real 44 px box (the label row grows to fit, so the hit area never overlaps the field) */}
            {labelAction && (
              <span className="flex [&_a]:-mr-2 [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center [&_a]:px-2 [&_button]:-mr-2 [&_button]:inline-flex [&_button]:min-h-11 [&_button]:items-center [&_button]:px-2">
                {labelAction}
              </span>
            )}
          </div>
        )}
        {children}
        {error ? <FieldError id={errorId}>{error}</FieldError> : null}
        {help ? <HelpText id={helpId}>{help}</HelpText> : null}
      </div>
    </FieldContext.Provider>
  )
}

/** Group of related fields with a legend (radio/checkbox sets). */
export function Fieldset({
  legend,
  help,
  error,
  className,
  children,
}: {
  legend: React.ReactNode
  help?: React.ReactNode
  error?: React.ReactNode
  className?: string
  children: React.ReactNode
}) {
  const id = React.useId().replace(/:/g, '')
  return (
    <fieldset
      className={cn('flex min-w-0 flex-col gap-2', className)}
      aria-describedby={[error && `${id}-e`, help && `${id}-h`].filter(Boolean).join(' ') || undefined}
    >
      <legend className="mb-1 text-sm font-medium text-text-primary">{legend}</legend>
      {children}
      {error ? <FieldError id={`${id}-e`}>{error}</FieldError> : null}
      {help ? <HelpText id={`${id}-h`}>{help}</HelpText> : null}
    </fieldset>
  )
}
