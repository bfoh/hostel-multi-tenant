# Beddilo design system

The product UI system for the owner/staff app, the platform admin, and the
shared primitives used on guest and public pages. The **public Beddilo brand**
(marketplace, owners' marketing, sign-in) is specified in `DESIGN.md`; this
file covers how both are built in code.

Live reference: run the app and open **`/design-kit`** (development only; it
calls `notFound()` in production). It shows every primitive in every state, in
the owner theme and the public theme, at desktop and phone widths.

## 1. Three themes, one token layer

| Surface | Routes | Look |
|---|---|---|
| Owner/staff app | `app/(tenant)`, `(owner-mobile)`, `(staff-mobile)`, `(staff-portal)`, `(admin)`, `components/layout` | Black sidebar, Deep Teal `#173B42` (or the property's own colour, contrast-guarded), warm neutrals. **Never violet.** |
| Public Beddilo | home, browse, listing, for-owners, list-your-property, compare, legal, developers, account, auth | Violet `#6240E3` actions, Plum `#221430` text, Peach `#FDC58A` accent (Plum text on it), Lilac Mist surfaces, Lexend + Inter, pills, 24 px cards. |
| A property's guest pages | `app/(public)`, `(occupant-portal)` | The property's colour via `<PropertyTheme>` (`--prop-*`), fallback Beddilo violet. |

Tokens live in `apps/web/app/globals.css` as HSL channels (`--color-*`) or RGB
channels (`--bd-*`, `--prop-*`) and are mapped in `apps/web/tailwind.config.ts`
so opacity modifiers work (`bg-brand/10`).

### Property colour guard

`app/layout.tsx` reads the tenant colour and writes `--color-brand*` and
`--prop*` through `lib/color/brand-tokens.ts`, which guarantees:

- the label on a brand fill (`--color-brand-fg`, `--prop-ink`) is white or ink, whichever reaches 4.5:1; if neither can, the fill is darkened;
- `--color-brand-text` / `--prop-text` is a shade of the colour that reaches 4.5:1 on white (links, focus ring);
- `--color-brand-on-dark` reaches 4.5:1 on the black sidebar.

Unit-tested in `tests/unit/brand-tokens.test.ts` with pale, saturated and dark colours.

## 2. Colour (owner app)

| Token | Value | Use | Contrast |
|---|---|---|---|
| `background` | `#F7F6F3` | page canvas | |
| `surface` / `-raised` / `-sunken` | `#FFF` / `#FAF9F7` / `#F1F0EC` | cards / hover rows, table headers / wells, skeletons | |
| `border` / `-muted` / `-strong` | `#E6E4DE` / `#EFEEEA` / `#CFCBC2` | dividers / inner hairlines / secondary buttons | |
| `border-input` | `#8C877C` | form control borders | 3.6:1 (WCAG 1.4.11) |
| `text-primary` | `#1C1B18` | body, titles | 17.2:1 |
| `text-secondary` | `#57544D` | descriptions, labels | 7.6:1 |
| `text-tertiary` | `#6F6C64` | metadata, captions | 5.2:1 (4.85 on canvas) |
| `text-placeholder` | `#77736B` | placeholders | 4.7:1 |
| `text-disabled` | `#A8A59C` | disabled controls only | |
| `brand` | `#173B42` | primary buttons, active states | white on it 12:1 |
| `brand-subtle` | `#EAF1F1` | selected rows, soft buttons | brand on it 10.5:1 |
| `brand-text` | `#2F7A85` | links, focus ring | 4.95:1 |
| `brand-on-dark` | `#7FB8C0` | active marker on the sidebar | 9:1 on `#0A0A09` |
| `sidebar-bg` | `#0A0A09` | sidebar | text `#A1A09A` 7.6:1, muted `#8A8983` 5.7:1 |

Status (each has `DEFAULT` text, `-subtle` tint, `-border`, `-solid` for dots and bars):

| Tone | Text | Tint | Text on tint |
|---|---|---|---|
| success | `#146C43` | `#E7F4EC` | 5.7:1 |
| warning | `#8A4B08` | `#FCF1DE` | 6.1:1 |
| danger | `#B42318` | `#FDECEA` | 5.75:1 (white on it 6.6:1) |
| info | `#1F5F8B` | `#E6F0F8` | 5.9:1 |
| neutral | `#57544D` | `#F1F0EC` | 6.6:1 |

Charts: `--chart-1..5` (teal ramp, amber, neutral), `--chart-grid`. Calendar
bars: `--cal-confirmed|checked-in|pending|checked-out|blocked`.

## 3. Type

Inter for UI, Lexend for the page title (`h1`) and public headings. Inside the
owner shell (`.app-ui`) `h2–h6` are Inter. Headings **inherit colour**, so a
heading on a dark or coloured band is never near-black.

| Role | Size / line | Weight |
|---|---|---|
| Page title | 24/32 (20/28 phone), −0.02em | Lexend 600 |
| Stat value | 24/32 (20/28 phone), tabular | 600 |
| Section | 16/24 | 600 |
| Subsection / card title | 14–15/20–24 | 600 |
| Body | 14/20 | 400 |
| Reading | 15/24 | 400 |
| Small | 13/18 | 400–500 |
| Caption | 12/16 — **the floor** | 500 |
| Count pill | 11/16 | 600 (only exception) |

Sentence case everywhere; no uppercase overlines. Numbers use `.num`
(Inter, tabular + lining figures, no wrap); mono (`.ref-number`) only for
references and codes.

Money (`lib/format.ts`, `<Money>`): `GH₵1,234.00`, true minus `−GH₵20.00`,
input in pesewas. Dates: `17 Dec 2026`, `Thu 17 Dec`, `17 Dec 2026, 14:05`,
`1–31 Dec 2026`; relative (`2 h ago`) only in feeds; Africa/Accra time.

## 4. Space, radius, elevation, motion

- Page padding 16 / 24 / 32 px (phone / tablet / desktop); header → content 24 px; between sections 32 px; card padding 16–20 px; field gap 16 px; label → control 6 px.
- Content max 1440 px (shell), lists/dashboards 1280 (`max-w-page`), forms 720 (`max-w-form`), reading 760 (`max-w-reading`).
- Controls 36 px desktop, 44 px phone (16 px text so iOS doesn't zoom). Table header 36, rows 48 (40 compact, 56 comfortable).
- Radius: 8 controls · 12 cards · 16 dialogs and sheets · full for badges, chips, avatars. Public pages keep pills and 20–24 px cards.
- Elevation: cards are flat with a border. `shadow-md` menus and popovers, `shadow-lg` toasts, `shadow-xl` dialogs and sheets; scrim `rgb(10 10 9 / 0.45)`.
- Motion: 120 ms hovers, 180 ms menus, 200–220 ms dialogs and sheets, exits ~150 ms, ease-out `cubic-bezier(0.16,1,0.3,1)`. No bounce, no decorative motion; `prefers-reduced-motion` turns transitions off.
- Focus: 2 px `brand-text` outline, 2 px offset, everywhere (`brand-on-dark` on the sidebar, violet/peach on public pages via `bd-focus` / `bd-focus-on-dark`).

## 5. Components

All in `apps/web/components/ui/`. The API index, before/after snippets and the
rules for each area are in the facelift migration guide (and in each file's
header comment). Summary:

Button, IconButton · Field, Fieldset, Label · Input, Textarea, NativeSelect,
InputGroup · Select · Combobox · Checkbox · RadioGroup, Radio, RadioCard ·
Switch · DatePicker, DateRangePicker, Calendar · MoneyInput · PasswordInput ·
FormPage, FormSection, FormGrid, FormFooter · Card · StatStrip, Stat, StatCard
· Badge, StatusBadge, PriorityIndicator, CountBadge · Avatar · Money,
MoneyDelta, PercentDelta · DescriptionList · Table primitives, DataTable ·
ListGroup, ListRow · ListPagination · useBulkSelect, BulkActionBar ·
PageHeader, Breadcrumbs, SectionHeader · Tabs, LinkTabs · SegmentedControl ·
FilterBar, SearchInput, FilterChip · SectionNav, SettingsLayout · EmptyState,
ErrorState, Skeleton, Alert, Progress · Toast · Dialog · ConfirmDialog,
useConfirm · Sheet, BottomSheet · DropdownMenu · Tooltip · Popover ·
BottomTabBar, MobileHeader, StickyActionBar · PropertyTheme.

Status mapping: `lib/status.ts` — one tone and label per status across the app.

## 6. Shell

`components/layout/`: `AppShell` (grouped black sidebar, collapsible to 64 px
with tooltips; 48 px header showing "Group / Page" and the account menu;
phone bottom tab bar with a role-aware set of four places + More, which opens
the full menu in a sheet), `nav-config.ts` (every route and role rule),
`AdminShell` (platform admin on the same system), `TrialBanner`.
Error and loading boundaries: `app/(tenant)/error.tsx`, `app/(tenant)/loading.tsx`.

## 7. Public kit (`bd-*`)

Buttons `bd-btn-primary|secondary|soft|peach|on-dark` (48 px), `bd-btn-sm`
(44), `bd-btn-xs` (40, desktop only); `bd-card`, `bd-card-link`, `bd-panel`;
`bd-chip`, `bd-chip-on`; `bd-input`, `bd-select`; `bd-segmented`;
`bd-stepper`; `bd-accordion`; `bd-badge`; `bd-qty`; `bd-num`; `bd-skeleton`;
`bd-mobile-bar`; `bd-float`; `bd-band` (the slanted violet "Studio" band —
height follows content, white headings); `bd-h1..h3`; `bd-on-band`;
`bd-focus`, `bd-focus-on-dark`.
