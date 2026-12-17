import * as React from 'react'
import { propertyThemeStyle } from '@/lib/color/brand-tokens'
import { cn } from '@/lib/utils'

/**
 * PropertyTheme — themes a property's guest pages with its own colour
 * (decision 16), contrast-safe, falling back to Beddilo violet.
 *
 *   <PropertyTheme color={tenant.primary_color}>
 *     <button className="prop-btn">Book now</button>         fill + readable label
 *     <a className="prop-text prop-ring">Directions</a>       4.5:1 text on white
 *     <span className="prop-chip-on">Selected</span>
 *     <div className="bg-prop-soft text-prop-text">…</div>    Tailwind: prop / prop-hover / prop-soft / prop-ink / prop-text
 *   </PropertyTheme>
 *
 * It also sets --color-brand* inside, so owner-app primitives (Button,
 * Tabs, Switch…) used on a guest page follow the property colour.
 */
export function PropertyTheme({
  color,
  as: Tag = 'div',
  className,
  children,
}: {
  color?: string | null
  as?: 'div' | 'main' | 'section' | 'body'
  className?: string
  children: React.ReactNode
}) {
  return (
    <Tag className={cn('contents', className)} style={propertyThemeStyle(color) as React.CSSProperties}>
      {children}
    </Tag>
  )
}
