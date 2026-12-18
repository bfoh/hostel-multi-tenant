'use client'

import * as React from 'react'
import * as SwitchPrimitive from '@radix-ui/react-switch'
import { cn } from '@/lib/utils'
import { useFieldControlProps } from './field'

/**
 * Switch — on/off setting that takes effect immediately (use a Checkbox
 * for choices saved with a form button). Knob sits inside the track;
 * 44 px tap area on phones. Submits with `name` ("on" when checked).
 *
 *   <SwitchField label="Online booking" description="Guests can book from your page" name="online" />
 */
export const Switch = React.forwardRef<
  React.ElementRef<typeof SwitchPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof SwitchPrimitive.Root>
>(({ className, ...props }, ref) => {
  const p = useFieldControlProps(props)
  return (
    <SwitchPrimitive.Root
      ref={ref}
      className={cn(
        'peer relative inline-flex h-6 w-10 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-fast',
        'before:absolute before:-inset-x-1 before:-inset-y-2.5 before:content-[""]',
        'data-[state=checked]:bg-brand data-[state=unchecked]:bg-border-input',
        'disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...p}
    >
      <SwitchPrimitive.Thumb
        className={cn(
          'pointer-events-none block size-5 rounded-full bg-white shadow-xs transition-transform duration-fast ease-out',
          'data-[state=checked]:translate-x-4 data-[state=unchecked]:translate-x-0',
        )}
      />
    </SwitchPrimitive.Root>
  )
})
Switch.displayName = 'Switch'

export function SwitchField({
  label,
  description,
  className,
  id,
  ...props
}: React.ComponentPropsWithoutRef<typeof SwitchPrimitive.Root> & {
  label: React.ReactNode
  description?: React.ReactNode
}) {
  const auto = React.useId().replace(/:/g, '')
  const sid = id ?? `sw${auto}`
  return (
    <div className={cn('relative flex items-start justify-between gap-4 max-md:min-h-11 [&:has(:disabled)>div:first-child]:opacity-60', className)}>
      <div className="flex min-w-0 flex-col gap-0.5">
        <label htmlFor={sid} className="cursor-pointer text-sm font-medium leading-5 text-text-primary after:absolute after:inset-0 after:content-['']">
          {label}
        </label>
        {description && (
          <p id={`${sid}-d`} className="text-[13px] leading-[18px] text-text-tertiary">
            {description}
          </p>
        )}
      </div>
      <Switch id={sid} aria-describedby={description ? `${sid}-d` : undefined} {...props} />
    </div>
  )
}
