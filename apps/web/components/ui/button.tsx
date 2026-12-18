import * as React from 'react'
import { Slot, Slottable } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { Loader2 } from 'lucide-react'

import { cn } from '@/lib/utils'

/**
 * Button — the one button for the owner/staff app.
 *
 *   <Button>Save</Button>                         primary (brand fill)
 *   <Button variant="secondary">Cancel</Button>   bordered
 *   <Button variant="ghost" size="sm">Edit</Button>
 *   <Button variant="danger" loading>Delete</Button>
 *   <Button asChild><Link href="/x">Open</Link></Button>
 *
 * Sizes: sm 32 · md 36 · lg 44 on desktop; sm and md grow to 44 on
 * phones (xs keeps a 44 px tap area) so every tap target is comfortable. `loading` keeps the width
 * (the label stays, hidden) and sets aria-busy.
 * Public Beddilo pages use the `bd-btn-*` classes instead.
 */
const buttonVariants = cva(
  [
    'relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-md',
    'font-medium transition-[background-color,border-color,color,box-shadow] duration-fast ease-out',
    // Disabled: a flat sunken fill with tertiary text (≥4.5:1), never a faded brand colour.
    // Say why it's disabled next to it, or keep it enabled and validate on tap.
    'disabled:pointer-events-none disabled:border-transparent disabled:bg-surface-sunken disabled:text-text-tertiary disabled:shadow-none aria-busy:pointer-events-none',
    '[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  ],
  {
    variants: {
      variant: {
        primary: 'bg-brand text-brand-fg hover:bg-brand-hover active:bg-brand-active',
        secondary:
          // Edge at about 3:1 (WCAG 1.4.11), the same grey as field borders
          'border border-border-input bg-surface text-text-primary hover:border-text-tertiary hover:bg-surface-raised active:bg-surface-sunken',
        ghost:
          'text-text-secondary hover:bg-surface-sunken hover:text-text-primary active:bg-border-muted disabled:bg-transparent',
        danger: 'bg-danger text-danger-fg hover:bg-danger-hover active:bg-danger-hover',
        'danger-outline':
          'border border-danger/75 bg-surface text-danger hover:border-danger hover:bg-danger-subtle disabled:border-border',
        'danger-ghost': 'text-danger hover:bg-danger-subtle disabled:bg-transparent',
        // Quiet brand-tinted button for secondary actions on brand surfaces
        soft: 'bg-brand-subtle text-brand hover:bg-brand-subtle-hover',
        accent: 'bg-accent text-accent-fg hover:bg-accent-hover',
        link: 'h-auto px-0 text-brand-text underline-offset-4 hover:underline disabled:bg-transparent max-md:min-h-11',
      },
      size: {
        // xs stays small to the eye; on phones a pseudo-element gives it a 44 px tap area
        xs: 'relative h-8 px-2.5 text-xs md:h-7 max-md:after:absolute max-md:after:inset-x-0 max-md:after:-inset-y-1.5',
        sm: 'h-11 px-3 text-sm md:h-8',
        md: 'h-11 px-4 text-sm md:h-9',
        lg: 'h-11 px-5 text-[15px]',
        xl: 'h-14 px-6 text-base',
        'icon-xs': 'relative size-8 p-0 md:size-7 max-md:after:absolute max-md:after:-inset-1.5',
        'icon-sm': 'size-11 p-0 md:size-8',
        'icon-md': 'size-11 p-0 md:size-9',
        'icon-lg': 'size-11 p-0',
      },
      block: { true: 'w-full' },
    },
    compoundVariants: [{ variant: 'link', className: 'h-auto px-0 max-md:min-h-11' }],
    defaultVariants: { variant: 'primary', size: 'md' },
  },
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  /** Render the child element (e.g. a Link) with button styles */
  asChild?: boolean
  /** Spinner, disabled, aria-busy; the button keeps its width */
  loading?: boolean
  /** Icon before the label */
  leadingIcon?: React.ReactNode
  /** Icon after the label */
  trailingIcon?: React.ReactNode
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className, variant, size, block, asChild = false, loading = false, leadingIcon, trailingIcon, children, disabled, type, ...props },
    ref,
  ) => {
    const classes = cn(buttonVariants({ variant, size, block }), className)
    if (asChild) {
      return (
        <Slot ref={ref} className={classes} {...props}>
          {leadingIcon}
          <Slottable>{children}</Slottable>
          {trailingIcon}
        </Slot>
      )
    }
    return (
      <button
        ref={ref}
        type={type ?? 'button'}
        className={classes}
        // Loading: aria-disabled (not disabled) so focus stays on the button and the
        // variant keeps its colour; the label fades out but keeps the accessible name.
        disabled={disabled}
        aria-disabled={loading || props['aria-disabled'] || undefined}
        aria-busy={loading || undefined}
        {...props}
        // Only attach a handler while loading: Button also renders from server
        // components, which can't pass functions to the DOM.
        {...(loading ? { onClick: (e: React.MouseEvent<HTMLButtonElement>) => e.preventDefault() } : {})}
      >
        {loading && (
          <span className="absolute inset-0 flex items-center justify-center">
            <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
          </span>
        )}
        <span className={cn('inline-flex items-center gap-2', loading && 'opacity-0')}>
          {leadingIcon}
          {children}
          {trailingIcon}
        </span>
      </button>
    )
  },
)
Button.displayName = 'Button'

/**
 * IconButton — square button with a required accessible name.
 *   <IconButton label="Close" icon={<X />} />
 */
export interface IconButtonProps extends Omit<ButtonProps, 'children' | 'size' | 'leadingIcon' | 'trailingIcon'> {
  label: string
  icon: React.ReactNode
  size?: 'xs' | 'sm' | 'md' | 'lg'
}

const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ label, icon, size = 'md', variant = 'ghost', ...props }, ref) => (
    <Button ref={ref} variant={variant} size={`icon-${size}`} aria-label={label} title={props.title} {...props}>
      {icon}
    </Button>
  ),
)
IconButton.displayName = 'IconButton'

export { Button, IconButton, buttonVariants }
