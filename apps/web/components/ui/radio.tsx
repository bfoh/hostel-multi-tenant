'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'

/**
 * RadioGroup, Radio and RadioCard — native radio inputs (arrow keys,
 * form submission and screen readers work without extra code), styled.
 *
 *   <RadioGroup name="method" legend="Payment method" defaultValue="cash">
 *     <Radio value="cash" label="Cash" />
 *     <Radio value="momo" label="Mobile money" description="MTN, Telecel, AT" />
 *   </RadioGroup>
 *
 *   <RadioGroup name="plan" legend="Plan" layout="cards" columns={3}>
 *     <RadioCard value="monthly" label="Monthly" description="GH₵120 a month" />
 *   </RadioGroup>
 */

interface GroupCtx {
  name: string
  value?: string
  defaultValue?: string
  onChange?: (v: string) => void
  disabled?: boolean
  required?: boolean
}
const RadioCtx = React.createContext<GroupCtx | null>(null)

export interface RadioGroupProps {
  name: string
  legend?: React.ReactNode
  hideLegend?: boolean
  value?: string
  defaultValue?: string
  onValueChange?: (v: string) => void
  disabled?: boolean
  required?: boolean
  error?: React.ReactNode
  help?: React.ReactNode
  /** stack (default), inline, or cards in a grid */
  layout?: 'stack' | 'inline' | 'cards'
  columns?: 1 | 2 | 3 | 4
  className?: string
  children: React.ReactNode
}

export function RadioGroup({
  name,
  legend,
  hideLegend,
  value,
  defaultValue,
  onValueChange,
  disabled,
  required,
  error,
  help,
  layout = 'stack',
  columns = 2,
  className,
  children,
}: RadioGroupProps) {
  const id = React.useId().replace(/:/g, '')
  const cols = { 1: 'sm:grid-cols-1', 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3', 4: 'sm:grid-cols-4' }[columns]
  return (
    <RadioCtx.Provider value={{ name, value, defaultValue, onChange: onValueChange, disabled, required }}>
      <fieldset
        className={cn('flex min-w-0 flex-col gap-2', className)}
        aria-describedby={[error && `${id}-e`, help && `${id}-h`].filter(Boolean).join(' ') || undefined}
        aria-invalid={error ? true : undefined}
      >
        {legend && <legend className={cn('mb-1 text-sm font-medium text-text-primary', hideLegend && 'sr-only')}>{legend}</legend>}
        <div
          role="presentation"
          className={cn(
            layout === 'stack' && 'flex flex-col gap-2.5 max-md:gap-0',
            layout === 'inline' && 'flex flex-wrap gap-x-5 gap-y-2.5',
            layout === 'cards' && cn('grid grid-cols-1 gap-2', cols),
          )}
        >
          {children}
        </div>
        {error && (
          <p id={`${id}-e`} role="alert" className="text-[13px] text-danger">
            {error}
          </p>
        )}
        {help && (
          <p id={`${id}-h`} className="text-[13px] text-text-tertiary">
            {help}
          </p>
        )}
      </fieldset>
    </RadioCtx.Provider>
  )
}

function useRadioInput(value: string, disabledProp?: boolean) {
  const ctx = React.useContext(RadioCtx)
  if (!ctx) throw new Error('Radio must be inside RadioGroup')
  const controlled = ctx.value !== undefined
  return {
    type: 'radio' as const,
    name: ctx.name,
    value,
    disabled: disabledProp ?? ctx.disabled,
    required: ctx.required,
    ...(controlled ? { checked: ctx.value === value } : { defaultChecked: ctx.defaultValue === value }),
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.checked) ctx.onChange?.(value)
    },
  }
}

const dot = cn(
  'peer relative size-4 shrink-0 appearance-none rounded-full border border-border-input bg-surface transition-colors duration-fast',
  'hover:border-text-tertiary checked:border-[5px] checked:border-brand',
  'disabled:cursor-not-allowed disabled:bg-surface-sunken',
)

export function Radio({
  value,
  label,
  description,
  disabled,
  className,
}: {
  value: string
  label: React.ReactNode
  description?: React.ReactNode
  disabled?: boolean
  className?: string
}) {
  const input = useRadioInput(value, disabled)
  const id = React.useId().replace(/:/g, '')
  return (
    <div className={cn('relative flex items-start gap-3 max-md:min-h-11 max-md:py-2.5 [&:has(:disabled)>div]:opacity-60', className)}>
      <input id={`r${id}`} className={cn(dot, 'mt-0.5')} aria-describedby={description ? `r${id}-d` : undefined} {...input} />
      <div className="flex flex-col gap-0.5">
        <label htmlFor={`r${id}`} className="cursor-pointer text-sm font-medium leading-5 text-text-primary after:absolute after:inset-0 after:content-['']">
          {label}
        </label>
        {description && (
          <p id={`r${id}-d`} className="text-[13px] leading-[18px] text-text-tertiary">
            {description}
          </p>
        )}
      </div>
    </div>
  )
}

export function RadioCard({
  value,
  label,
  description,
  icon,
  meta,
  disabled,
  className,
}: {
  value: string
  label: React.ReactNode
  description?: React.ReactNode
  icon?: React.ReactNode
  /** Right-aligned detail, e.g. a price */
  meta?: React.ReactNode
  disabled?: boolean
  className?: string
}) {
  const input = useRadioInput(value, disabled)
  return (
    <label
      className={cn(
        'relative flex min-h-14 cursor-pointer items-start gap-3 rounded-lg border border-border-strong bg-surface p-3.5 transition-colors duration-fast',
        'hover:border-border-input has-[:checked]:border-brand has-[:checked]:bg-brand-subtle/60 has-[:checked]:ring-1 has-[:checked]:ring-brand',
        'has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-text',
        'has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60',
        className,
      )}
    >
      <input className={cn(dot, 'mt-0.5 focus-visible:outline-none')} {...input} />
      {icon && <span className="mt-px text-text-secondary [&_svg]:size-5">{icon}</span>}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm font-medium text-text-primary">{label}</span>
        {description && <span className="text-[13px] leading-[18px] text-text-tertiary">{description}</span>}
      </span>
      {meta && <span className="num text-sm font-medium text-text-primary">{meta}</span>}
    </label>
  )
}
