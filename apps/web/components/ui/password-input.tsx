'use client'

import { forwardRef, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { useFieldControlProps } from './field'
import { controlVariants } from './input'

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  /** 'dark' for the auth glass theme, 'light' for normal app surfaces. */
  tone?: 'dark' | 'light'
  /** Optional override for the toggle button classes. */
  buttonClassName?: string
}

export const PasswordInput = forwardRef<HTMLInputElement, Props>(
  function PasswordInput(
    { className = '', style, tone = 'light', buttonClassName, ...rest },
    ref,
  ) {
    const [show, setShow] = useState(false)
    // Inside a <Field> the input picks up id / aria-describedby / aria-invalid.
    rest = useFieldControlProps(rest)
    // No className given: look like <Input>.
    if (!className) className = controlVariants({ size: 'md' })
    const Icon = show ? EyeOff : Eye

    const defaultBtn =
      tone === 'dark'
        ? 'text-bd-lilac/70 hover:text-bd-lilac focus-visible:ring-bd-peach'
        : 'text-text-secondary hover:bg-surface-sunken hover:text-text-primary'

    return (
      <div className="relative">
        <input
          ref={ref}
          type={show ? 'text' : 'password'}
          className={`${className} pr-11`}
          style={style}
          {...rest}
        />
        {/* Focusable so keyboard and screen-reader users can reveal what
            they typed; sits after the input in tab order. */}
        <button
          type="button"
          onClick={() => setShow(s => !s)}
          aria-label={show ? 'Hide password' : 'Show password'}
          aria-controls={rest.id}
          className={
            buttonClassName ??
            `absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-md transition-colors ${defaultBtn}`
          }
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    )
  },
)
