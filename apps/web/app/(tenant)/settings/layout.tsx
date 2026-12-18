import { SectionNav } from '@/components/ui/section-nav'
import { SETTINGS_NAV } from '@/components/settings/settings-nav'
import { PageHeaderSlotProvider } from '@/components/ui/page-header-slot'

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
          part="rail"
          groups={SETTINGS_NAV}
          aria-label="Settings"
          className="lg:sticky lg:top-8 lg:max-h-[calc(100dvh-var(--header-h)-4rem)] lg:self-start lg:overflow-y-auto"
        />
        {/* Phones: the "Jump to" select sits under each page's title, and is left out on the index, which lists every page */}
        <div className="w-full min-w-0 max-w-[60rem]">
          <PageHeaderSlotProvider slot={<SectionNav part="select" groups={SETTINGS_NAV} aria-label="Settings" selectHiddenOn={['/settings']} />}>
            {children}
          </PageHeaderSlotProvider>
        </div>
      </div>
    </div>
  )
}
