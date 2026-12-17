'use client'

import * as React from 'react'
import { Check, ChevronsUpDown, Search } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Popover, PopoverContent, PopoverTrigger } from './popover'
import { controlVariants } from './input'
import { useField } from './field'

/**
 * Combobox — searchable single select for long lists (guests, rooms,
 * accounts, suppliers). Keyboard: type to filter, ↑/↓ to move, Enter to
 * pick, Escape to close. Pass `name` to submit the value in a form.
 *
 *   <Field label="Guest">
 *     <Combobox name="occupant_id" options={guests.map(g => ({ value: g.id, label: g.name, description: g.room }))} />
 *   </Field>
 */

export interface ComboboxOption {
  value: string
  label: string
  description?: string
  disabled?: boolean
}

export interface ComboboxProps {
  options: ComboboxOption[]
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  name?: string
  placeholder?: string
  searchPlaceholder?: string
  emptyText?: string
  size?: 'sm' | 'md' | 'lg'
  disabled?: boolean
  required?: boolean
  className?: string
  id?: string
  'aria-label'?: string
}

export function Combobox({
  options,
  value: valueProp,
  defaultValue,
  onValueChange,
  name,
  placeholder = 'Select…',
  searchPlaceholder = 'Search…',
  emptyText = 'No matches',
  size,
  disabled,
  required,
  className,
  id,
  ...rest
}: ComboboxProps) {
  const field = useField()
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState('')
  const [inner, setInner] = React.useState(defaultValue ?? '')
  const value = valueProp ?? inner
  const [active, setActive] = React.useState(0)
  const listId = React.useId()
  const listRef = React.useRef<HTMLUListElement>(null)

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return options
    return options.filter((o) => o.label.toLowerCase().includes(q) || o.description?.toLowerCase().includes(q))
  }, [options, query])

  const selected = options.find((o) => o.value === value)

  function pick(o: ComboboxOption) {
    if (o.disabled) return
    if (valueProp === undefined) setInner(o.value)
    onValueChange?.(o.value)
    setOpen(false)
    setQuery('')
  }

  React.useEffect(() => {
    if (!open) return
    const i = Math.max(0, filtered.findIndex((o) => o.value === value))
    setActive(i)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, query])

  React.useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active])

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => Math.min(filtered.length - 1, i + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => Math.max(0, i - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const o = filtered[active]
      if (o) pick(o)
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      {name && <input type="hidden" name={name} value={value} required={required} />}
      <PopoverTrigger asChild disabled={disabled ?? field?.disabled}>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-haspopup="listbox"
          id={id ?? field?.id}
          aria-label={rest['aria-label']}
          aria-describedby={field?.describedBy}
          aria-invalid={field?.invalid || undefined}
          className={cn(controlVariants({ size }), 'flex items-center justify-between gap-2 text-left', className)}
        >
          <span className={cn('truncate', !selected && 'text-text-placeholder')}>{selected?.label ?? placeholder}</span>
          <ChevronsUpDown className="size-4 shrink-0 text-text-secondary" aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[var(--radix-popover-trigger-width)] min-w-[16rem] p-0">
        <div className="flex items-center gap-2 border-b border-border-muted px-3">
          <Search className="size-4 shrink-0 text-text-tertiary" aria-hidden="true" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            aria-controls={listId}
            aria-activedescendant={filtered[active] ? `${listId}-${active}` : undefined}
            className="h-11 w-full bg-transparent text-sm outline-none placeholder:text-text-placeholder md:h-10"
          />
        </div>
        <ul ref={listRef} id={listId} role="listbox" className="max-h-72 overflow-y-auto p-1">
          {filtered.length === 0 && <li className="px-3 py-6 text-center text-sm text-text-tertiary">{emptyText}</li>}
          {filtered.map((o, i) => (
            <li
              key={o.value}
              id={`${listId}-${i}`}
              data-index={i}
              role="option"
              aria-selected={o.value === value}
              aria-disabled={o.disabled || undefined}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(o)}
              className={cn(
                'relative flex min-h-11 cursor-default select-none items-center rounded-md py-1.5 pl-8 pr-2 text-sm md:min-h-8',
                i === active && 'bg-surface-sunken',
                o.disabled && 'opacity-50',
              )}
            >
              {o.value === value && <Check className="absolute left-2 size-4 text-brand-text" aria-hidden="true" />}
              <span className="flex min-w-0 flex-col">
                <span className="truncate">{o.label}</span>
                {o.description && <span className="truncate text-xs text-text-tertiary">{o.description}</span>}
              </span>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  )
}
