import { SectionNav } from '@/components/ui/section-nav'
import { SETTINGS_NAV } from '@/components/settings/settings-nav'

/*
 * Settings frame: grouped rail (≥1024 px) or "Jump to" select (phones),
 * and ONE content width (60rem) for every settings page.
 * Built from SectionNav rather than SettingsLayout so the rail can stick
 * at top-8: #app-scroll starts under the header, so the primitive's
 * header-based offset pushed the rail 40 px down on long pages only.
 */
export default function SettingsSectionLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-page">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10">
        <SectionNav
          groups={SETTINGS_NAV}
          aria-label="Settings"
          className="max-w-sm lg:sticky lg:top-8 lg:max-h-[calc(100dvh-var(--header-h)-4rem)] lg:max-w-none lg:self-start lg:overflow-y-auto"
        />
        <div className="w-full min-w-0 max-w-[60rem]">{children}</div>
      </div>
    </div>
  )
}
