'use client'

import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'
import { useFieldControlProps } from './field'

/**
 * Input, Textarea, NativeSelect and InputGroup.
 *
 *   <Field label="Email"><Input type="email" name="email" /></Field>
 *   <Field label="Notes"><Textarea name="notes" rows={4} /></Field>
 *   <Field label="Room type"><NativeSelect name="type">…options…</NativeSelect></Field>
 *   <InputGroup prefix="GH₵"><Input inputMode="decimal" /></InputGroup>
 *
 * 36 px on desktop, 44 px on phones (16 px text so iOS doesn't zoom).
 * Border is 3.6:1 against white (WCAG 1.4.11); invalid turns it red.
 * NativeSelect keeps the real <select> for server-action forms; use the
 * Radix <Select> when you need custom option rendering.
 */

export const controlVariants = cva(
  [
    'w-full min-w-0 rounded-md border border-border-input bg-surface text-text-primary',
    'transition-[border-color,box-shadow] duration-fast ease-out',
    'placeholder:text-text-placeholder',
    'hover:border-text-tertiary',
    // One focus system: the same 2 px ring, 2 px out, as buttons and links (WCAG 2.4.13-strength)
    'focus:border-brand-text focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-[hsl(var(--color-brand-text))]',
    'disabled:cursor-not-allowed disabled:border-border disabled:bg-surface-sunken disabled:text-text-disabled',
    '[&[readonly]]:bg-surface-raised',
    'aria-[invalid=true]:border-danger aria-[invalid=true]:focus:outline-[hsl(var(--color-danger))]',
  ],
  {
    variants: {
      size: {
        sm: 'h-11 px-2.5 text-base md:h-8 md:text-sm',
        md: 'h-11 px-3 text-base md:h-9 md:text-sm',
        lg: 'h-11 px-3.5 text-base',
      },
    },
    defaultVariants: { size: 'md' },
  },
)

export interface InputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'>,
    VariantProps<typeof controlVariants> {}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(({ className, size, type = 'text', ...props }, ref) => {
  const p = useFieldControlProps(props)
  const group = React.useContext(InputGroupContext)
  return (
    <input
      ref={ref}
      type={type}
      className={cn(
        controlVariants({ size }),
        group?.prefix && 'pl-[var(--ig-pl)]',
        group?.suffix && 'pr-[var(--ig-pr)]',
        className,
      )}
      {...p}
    />
  )
})
Input.displayName = 'Input'

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  /** Grow with content up to this many rows (CSS field-sizing where supported) */
  autoGrow?: boolean
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, rows = 3, autoGrow, ...props }, ref) => {
    const p = useFieldControlProps(props)
    return (
      <textarea
        ref={ref}
        rows={rows}
        className={cn(
          controlVariants({ size: 'md' }),
          'h-auto min-h-[5rem] py-2 leading-6 md:leading-5',
          autoGrow && '[field-sizing:content] max-h-80',
          className,
        )}
        {...p}
      />
    )
  },
)
Textarea.displayName = 'Textarea'

// Chevron image lives in globals.css (.select-chevron)
const chevron = 'select-chevron'

export interface NativeSelectProps
  extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'size'>,
    VariantProps<typeof controlVariants> {
  placeholder?: string
}

export const NativeSelect = React.forwardRef<HTMLSelectElement, NativeSelectProps>(
  ({ className, size, placeholder, children, ...props }, ref) => {
    const p = useFieldControlProps(props)
    return (
      <select ref={ref} className={cn(controlVariants({ size }), 'appearance-none pr-9', chevron, className)} {...p}>
        {placeholder !== undefined && (
          <option value="" disabled={p.required}>
            {placeholder}
          </option>
        )}
        {children}
      </select>
    )
  },
)
NativeSelect.displayName = 'NativeSelect'

/* ── InputGroup: fixed text or icons inside the field ─────────────── */

const InputGroupContext = React.createContext<{ prefix: boolean; suffix: boolean } | null>(null)

export function InputGroup({
  prefix,
  suffix,
  className,
  children,
}: {
  /** Text or icon at the start, e.g. "GH₵" or <Search /> */
  prefix?: React.ReactNode
  /** Text or icon/button at the end, e.g. "nights" or a clear button */
  suffix?: React.ReactNode
  className?: string
  children: React.ReactNode
}) {
  const isText = (n: React.ReactNode) => typeof n === 'string' || typeof n === 'number'
  const pl = prefix ? (isText(prefix) ? `${String(prefix).length * 0.55 + 1.25}rem` : '2.25rem') : undefined
  const pr = suffix ? (isText(suffix) ? `${String(suffix).length * 0.55 + 1.25}rem` : '2.5rem') : undefined
  return (
    <InputGroupContext.Provider value={{ prefix: Boolean(prefix), suffix: Boolean(suffix) }}>
      <div
        className={cn('relative flex w-full items-center', className)}
        style={{ ['--ig-pl' as string]: pl, ['--ig-pr' as string]: pr }}
      >
        {prefix && (
          <span className="pointer-events-none absolute left-3 flex items-center text-sm text-text-tertiary [&_svg]:size-4">
            {prefix}
          </span>
        )}
        {children}
        {suffix && (
          <span className="absolute right-2 flex items-center text-sm text-text-tertiary [&_svg]:size-4 [&>span]:pointer-events-none">
            {suffix}
          </span>
        )}
      </div>
    </InputGroupContext.Provider>
  )
}
