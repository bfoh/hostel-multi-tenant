'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'
import { Input, InputGroup, type InputProps } from './input'

/**
 * MoneyInput — amount field with a fixed "GH₵" prefix, right-aligned
 * even-width digits and the decimal keypad on phones.
 *
 * It is a plain <input> underneath: the value submitted is exactly what
 * the person typed (cedis, e.g. "1250.50"), same as the field it
 * replaces. Convert to pesewas where you already do today.
 *
 *   <Field label="Amount"><MoneyInput name="amount" defaultValue="1250.00" /></Field>
 */
export const MoneyInput = React.forwardRef<HTMLInputElement, InputProps & { currencySymbol?: string }>(
  ({ className, currencySymbol = 'GH₵', ...props }, ref) => (
    <InputGroup prefix={currencySymbol}>
      <Input
        ref={ref}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        placeholder="0.00"
        className={cn('num text-right', className)}
        {...props}
      />
    </InputGroup>
  ),
)
MoneyInput.displayName = 'MoneyInput'
