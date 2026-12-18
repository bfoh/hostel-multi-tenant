'use client'

import * as React from 'react'
import { DayPicker, type DateRange, type DayPickerProps } from 'react-day-picker'
import { enGB } from 'date-fns/locale'
import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatDate, formatDateRange } from '@/lib/format'
import { Popover, PopoverContent, PopoverTrigger } from './popover'
import { controlVariants } from './input'
import { useField } from './field'

/**
 * Calendar, DatePicker and DateRangePicker (react-day-picker v9 + Popover).
 * Monday-first, en-GB, dates shown as "17 Dec 2026".
 *
 * Form values stay exactly as before: a hidden input carries YYYY-MM-DD,
 * so replacing <input type="date" name="check_in"> with
 * <DatePicker name="check_in" /> submits the same field and value.
 *
 *   <Field label="Check-in"><DatePicker name="check_in" defaultValue="2026-12-17" /></Field>
 *   <DateRangePicker nameFrom="from" nameTo="to" value={{ from, to }} onValueChange={…} />
 *
 * Values in and out are YYYY-MM-DD strings (no time-zone drift).
 */

function parseYMD(s?: string | null): Date | undefined {
  if (!s) return undefined
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s)
  if (!m) return undefined
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
}
function toYMD(d?: Date): string {
  if (!d) return ''
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function Calendar({ className, classNames, ...props }: DayPickerProps) {
  return (
    <DayPicker
      locale={enGB}
      weekStartsOn={1}
      showOutsideDays
      // Month and year jump straight from the caption (birthdays, old receipts, next year's semester)
      captionLayout="dropdown"
      startMonth={new Date(1930, 0)}
      endMonth={new Date(new Date().getFullYear() + 5, 11)}
      className={cn('p-1', className)}
      classNames={{
        months: 'relative flex flex-col gap-4 sm:flex-row',
        month: 'flex flex-col gap-3',
        month_caption: 'flex h-11 items-center justify-center md:h-9',
        caption_label: 'inline-flex items-center gap-1 text-sm font-semibold text-text-primary [&>svg]:size-3.5 [&>svg]:text-text-tertiary',
        dropdowns: 'flex items-center gap-1',
        dropdown_root:
          'relative inline-flex h-11 items-center rounded-md px-2 hover:bg-surface-sunken has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[hsl(var(--color-brand-text))] md:h-9',
        dropdown: 'absolute inset-0 z-[1] w-full cursor-pointer opacity-0',
        nav: 'absolute inset-x-0 top-0 flex items-center justify-between',
        button_previous:
          'relative z-[2] inline-flex size-11 md:size-9 items-center justify-center rounded-md text-text-secondary hover:bg-surface-sunken disabled:opacity-40',
        button_next:
          'relative z-[2] inline-flex size-11 md:size-9 items-center justify-center rounded-md text-text-secondary hover:bg-surface-sunken disabled:opacity-40',
        month_grid: 'w-full border-collapse',
        weekdays: 'flex',
        weekday: 'w-11 pb-1 text-center text-xs font-medium text-text-tertiary md:w-9',
        week: 'mt-0.5 flex w-full',
        day: 'relative size-11 p-0 text-center text-sm md:size-9',
        day_button:
          'inline-flex size-11 items-center justify-center rounded-md font-normal text-text-primary transition-colors hover:bg-surface-sunken md:size-9 num',
        selected:
          '[&>button]:bg-brand [&>button]:font-medium [&>button]:text-brand-fg [&>button]:hover:bg-brand-hover',
        range_start: 'rounded-l-md bg-brand-subtle',
        range_end: 'rounded-r-md bg-brand-subtle',
        range_middle:
          'bg-brand-subtle [&>button]:!bg-transparent [&>button]:!font-normal [&>button]:!text-text-primary [&>button]:rounded-none',
        today: '[&>button]:font-semibold [&>button]:underline [&>button]:decoration-brand-text [&>button]:underline-offset-4',
        outside: '[&>button]:text-text-placeholder',
        disabled: '[&>button]:pointer-events-none [&>button]:text-text-disabled [&>button]:line-through',
        hidden: 'invisible',
        ...classNames,
      }}
      components={{
        Chevron: ({ orientation }) =>
          orientation === 'left' ? <ChevronLeft className="size-4" aria-hidden="true" /> : <ChevronRight className="size-4" aria-hidden="true" />,
      }}
      {...props}
    />
  )
}

interface CommonProps {
  placeholder?: string
  disabled?: boolean
  required?: boolean
  size?: 'sm' | 'md' | 'lg'
  className?: string
  id?: string
  /** Earliest/latest selectable date, YYYY-MM-DD */
  min?: string
  max?: string
  clearable?: boolean
  'aria-label'?: string
}

export interface DatePickerProps extends CommonProps {
  name?: string
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
}

export function DatePicker({
  name,
  value: valueProp,
  defaultValue,
  onValueChange,
  placeholder = 'Pick a date',
  disabled,
  required,
  size,
  className,
  id,
  min,
  max,
  clearable,
  ...rest
}: DatePickerProps) {
  const field = useField()
  const [open, setOpen] = React.useState(false)
  const [inner, setInner] = React.useState(defaultValue ?? '')
  const value = valueProp ?? inner
  const selected = parseYMD(value)

  function set(v: string) {
    if (valueProp === undefined) setInner(v)
    onValueChange?.(v)
  }

  const disabledDays = [
    ...(min ? [{ before: parseYMD(min)! }] : []),
    ...(max ? [{ after: parseYMD(max)! }] : []),
  ]

  return (
    <Popover open={open} onOpenChange={setOpen}>
      {name && <input type="hidden" name={name} value={value} required={required} />}
      <div className="relative">
        <PopoverTrigger asChild disabled={disabled ?? field?.disabled}>
          <button
            type="button"
            id={id ?? field?.id}
            aria-label={rest['aria-label']}
            aria-describedby={field?.describedBy}
            data-invalid={field?.invalid || undefined}
            aria-haspopup="dialog"
            className={cn(controlVariants({ size }), 'flex items-center gap-2 text-left data-[invalid=true]:border-danger', clearable && value && 'pr-9', className)}
          >
            <CalendarDays className="size-4 shrink-0 text-text-tertiary" aria-hidden="true" />
            <span className={cn('num truncate', !value && 'text-text-placeholder')}>{value ? formatDate(value) : placeholder}</span>
          </button>
        </PopoverTrigger>
        {clearable && value && (
          <button
            type="button"
            onClick={() => set('')}
            aria-label="Clear date"
            className="absolute right-0 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded text-text-tertiary md:right-1 md:size-7 hover:bg-surface-sunken hover:text-text-primary"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>
      <PopoverContent align="start" className="w-auto p-3">
        <Calendar
          mode="single"
          selected={selected}
          defaultMonth={selected}
          disabled={disabledDays}
          onSelect={(d) => {
            set(toYMD(d))
            setOpen(false)
          }}
          autoFocus
        />
      </PopoverContent>
    </Popover>
  )
}

export interface DateRangeValue {
  from?: string
  to?: string
}

export interface DateRangePickerProps extends CommonProps {
  nameFrom?: string
  nameTo?: string
  value?: DateRangeValue
  defaultValue?: DateRangeValue
  onValueChange?: (value: DateRangeValue) => void
  /** Quick ranges shown beside the calendar */
  presets?: { label: string; from: string; to: string }[]
  numberOfMonths?: 1 | 2
}

export function DateRangePicker({
  nameFrom,
  nameTo,
  value: valueProp,
  defaultValue,
  onValueChange,
  placeholder = 'Pick dates',
  disabled,
  required,
  size,
  className,
  id,
  min,
  max,
  presets,
  numberOfMonths = 2,
  ...rest
}: DateRangePickerProps) {
  const field = useField()
  const [open, setOpen] = React.useState(false)
  const [inner, setInner] = React.useState<DateRangeValue>(defaultValue ?? {})
  const value = valueProp ?? inner
  const range: DateRange | undefined = value.from ? { from: parseYMD(value.from), to: parseYMD(value.to) } : undefined

  function set(v: DateRangeValue) {
    if (valueProp === undefined) setInner(v)
    onValueChange?.(v)
  }

  const label = value.from ? formatDateRange(value.from, value.to ?? value.from) : placeholder
  const disabledDays = [
    ...(min ? [{ before: parseYMD(min)! }] : []),
    ...(max ? [{ after: parseYMD(max)! }] : []),
  ]

  return (
    <Popover open={open} onOpenChange={setOpen}>
      {nameFrom && <input type="hidden" name={nameFrom} value={value.from ?? ''} required={required} />}
      {nameTo && <input type="hidden" name={nameTo} value={value.to ?? ''} required={required} />}
      <PopoverTrigger asChild disabled={disabled ?? field?.disabled}>
        <button
          type="button"
          id={id ?? field?.id}
          aria-label={rest['aria-label']}
          aria-describedby={field?.describedBy}
          data-invalid={field?.invalid || undefined}
          aria-haspopup="dialog"
          className={cn(controlVariants({ size }), 'flex items-center gap-2 text-left data-[invalid=true]:border-danger', className)}
        >
          <CalendarDays className="size-4 shrink-0 text-text-tertiary" aria-hidden="true" />
          <span className={cn('num truncate', !value.from && 'text-text-placeholder')}>{label}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-0">
        <div className="flex flex-col sm:flex-row">
          {presets && presets.length > 0 && (
            <ul className="flex gap-1 overflow-x-auto border-b border-border-muted p-2 sm:w-40 sm:flex-col sm:border-b-0 sm:border-r">
              {presets.map((p) => (
                <li key={p.label}>
                  <button
                    type="button"
                    onClick={() => {
                      set({ from: p.from, to: p.to })
                      setOpen(false)
                    }}
                    className={cn(
                      'w-full whitespace-nowrap rounded-md px-2.5 py-2 text-left text-sm text-text-secondary hover:bg-surface-sunken hover:text-text-primary',
                      value.from === p.from && value.to === p.to && 'bg-brand-subtle font-medium text-brand',
                    )}
                  >
                    {p.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="p-3">
            <Calendar
              mode="range"
              selected={range}
              defaultMonth={range?.from}
              numberOfMonths={numberOfMonths}
              disabled={disabledDays}
              onSelect={(r) => set({ from: toYMD(r?.from), to: toYMD(r?.to) })}
              autoFocus
            />
            <div className="mt-2 flex items-center justify-between gap-3 border-t border-border-muted pt-3">
              <span className="num text-sm text-text-secondary">{value.from ? label : 'Choose a start date'}</span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="inline-flex h-11 items-center rounded-md bg-brand px-4 text-sm font-medium text-brand-fg hover:bg-brand-hover md:h-9 md:px-3"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
