import { Check } from 'lucide-react'

/**
 * The one step indicator for a property's guest flows (booking and
 * self check-in), in the property's colour (inside <PropertyTheme>).
 * Numbers, a tick and weight carry the state, never colour alone.
 *
 *   <GuestStepper label="Booking progress" steps={['Room', 'Your details', 'Confirmation']} current={2} />
 *
 * `current` counts from 1. On phones only the current step's name shows,
 * after "Step 2 of 3", so four steps fit at 360 px.
 */
export function GuestStepper({ steps, current, label, className = '' }: {
  steps: readonly string[]
  current: number
  label: string
  className?: string
}) {
  return (
    <div className={className}>
      <p className="mb-2 text-[14px] font-medium text-bd-slate sm:sr-only">
        Step {current} of {steps.length}: <span className="font-semibold text-bd-ink">{steps[current - 1]}</span>
      </p>
      <ol className="bd-stepper" aria-label={label}>
        {steps.map((name, i) => {
          const idx = i + 1
          const state = idx < current ? 'done' : idx === current ? 'current' : 'upcoming'
          return (
            <li key={name} className="bd-step" data-state={state} aria-current={state === 'current' ? 'step' : undefined}>
              <span
                className={`bd-step-dot ${
                  state === 'current' ? '!bg-prop !text-prop-ink' : state === 'done' ? '!bg-prop-soft !text-prop-text' : ''
                }`}
                aria-hidden="true"
              >
                {state === 'done' ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : idx}
              </span>
              <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">
                {name}
                {state === 'done' && <span className="sr-only"> (done)</span>}
              </span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
