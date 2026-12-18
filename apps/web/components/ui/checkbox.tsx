'use client'

import * as React from 'react'
import * as CheckboxPrimitive from '@radix-ui/react-checkbox'
import { Check, Minus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useFieldControlProps } from './field'

/**
 * Checkbox — Radix checkbox, 16 px box with a 44 px tap area on phones.
 * Submits with `name` like a native checkbox (value "on" unless `value`).
 *
 *   <Checkbox id="x" checked={v} onCheckedChange={setV} />
 *   <CheckboxField label="Send receipt by SMS" description="…" name="sms" />
 *
 * `checked="indeterminate"` shows a dash (bulk-select header).
 */
export const Checkbox = React.forwardRef<
  React.ElementRef<typeof CheckboxPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>
>(({ className, ...props }, ref) => {
  const p = useFieldControlProps(props)
  return (
    <CheckboxPrimitive.Root
      ref={ref}
      className={cn(
        'peer relative size-4 shrink-0 rounded-[4px] border border-border-input bg-surface transition-colors duration-fast',
        'before:absolute before:-inset-3.5 before:content-[""] md:before:-inset-2',
        'hover:border-text-tertiary',
        'data-[state=checked]:border-brand data-[state=checked]:bg-brand data-[state=checked]:text-brand-fg',
        'data-[state=indeterminate]:border-brand data-[state=indeterminate]:bg-brand data-[state=indeterminate]:text-brand-fg',
        'disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-danger',
        className,
      )}
      {...p}
    >
      <CheckboxPrimitive.Indicator className="flex items-center justify-center">
        {props.checked === 'indeterminate' ? (
          <Minus className="size-3" strokeWidth={3} aria-hidden="true" />
        ) : (
          <Check className="size-3" strokeWidth={3} aria-hidden="true" />
        )}
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  )
})
Checkbox.displayName = 'Checkbox'

export function CheckboxField({
  label,
  description,
  className,
  id,
  ...props
}: React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root> & {
  label: React.ReactNode
  description?: React.ReactNode
}) {
  const auto = React.useId().replace(/:/g, '')
  const cid = id ?? `cb${auto}`
  return (
    // The whole row is the target (44 px tall on phones): the label's
    // pseudo-element covers it, so a tap anywhere toggles the box.
    <div className={cn('relative flex items-start gap-3 max-md:min-h-11 max-md:py-2.5', className)}>
      <Checkbox id={cid} className="mt-0.5" aria-describedby={description ? `${cid}-d` : undefined} {...props} />
      <div className="flex flex-col gap-0.5 peer-disabled:opacity-60">
        <label htmlFor={cid} className="cursor-pointer text-sm font-medium leading-5 text-text-primary after:absolute after:inset-0 after:content-[''] peer-disabled:cursor-not-allowed">
          {label}
        </label>
        {description && (
          <p id={`${cid}-d`} className="text-[13px] leading-[18px] text-text-tertiary">
            {description}
          </p>
        )}
      </div>
    </div>
  )
}
