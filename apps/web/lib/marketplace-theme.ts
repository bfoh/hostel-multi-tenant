/**
 * Beddilo design tokens for the public marketplace surfaces — the homepage
 * (app/page.tsx), /browse, /listing/[slug], /list-your-property and
 * /for-owners. Single source of truth for inline-styled values; the same
 * palette is exposed to Tailwind as `bd-*` (tailwind.config.ts) and to CSS
 * as `--bd-*` (app/globals.css), which is what to reach for when an
 * element needs hover/focus states.
 *
 * Fixed platform identity — never tenant-overridable. Tenant-branded
 * surfaces (dashboards, tenant booking pages) theme through --color-brand.
 *
 * Contrast: `accent` (Sunny Amber) and `coral` are too light for text on
 * ivory/white — use `accentText` / `coralText` for text and small icons,
 * and Deep Teal (never white) for text on an amber fill.
 */

export const BEDDILO = {
  teal:      '#6240E3',
  tealDeep:  '#2C1A6E',
  tealSoft:  '#4F2FC6',
  ivory:     '#F7F5FB',
  amber:     '#FDC58A',
  coral:     '#EA806B',
} as const

/* Pages are white with near-black ink; Deep Teal is kept for actions and
   brand moments so it reads as the brand rather than as body text, and the
   warm ivory stays on the owner-facing hero bands. */
export const MP = {
  bg:            '#FFFFFF',
  surface:       '#FFFFFF',
  surfaceSoft:   '#F7F5FB',
  border:        'rgba(34, 20, 48, 0.12)',
  borderStrong:  'rgba(34, 20, 48, 0.22)',
  ink:           '#221430',
  textSecondary: '#5B5266',
  /** Primary actions, links and active states. */
  primary:       BEDDILO.teal,
  primaryHover:  BEDDILO.tealDeep,
  primarySoft:   BEDDILO.tealSoft,
  /** Highlight fills — CTAs on dark, badges, chips. Pair with teal text. */
  accent:        BEDDILO.amber,
  accentSoft:    '#FEDDB5',
  /** Amber dark enough for text/icons on ivory or white (≈5.3:1). */
  accentText:    '#9A4F0E',
  coral:         BEDDILO.coral,
  /** Coral dark enough for text/icons on ivory or white (≈5.3:1). */
  coralText:     '#A8452F',
} as const
