import Link from 'next/link'
import { headers } from 'next/headers'
import { MarketplaceNav } from '@/components/marketplace/marketplace-nav'
import { MarketplaceFooter } from '@/components/marketplace/marketplace-footer'
import { PageHero } from '@/components/marketplace/page-hero'
import { Compass } from 'lucide-react'
import { Button } from '@/components/ui/button'

/* The root 404 serves every host. On a property's own site (middleware
   sets x-tenant-id) it keeps the property's theme; on Beddilo's own domain
   it wears the Beddilo look: nav, the compact slanted band and a white
   panel with the ways back. */
export default async function NotFound() {
  const tenantId = (await headers()).get('x-tenant-id')

  if (tenantId) {
    return (
      <div className="app-ui flex min-h-[100dvh] flex-col items-center justify-center bg-background px-4 py-16 text-center">
        <div className="flex size-12 items-center justify-center rounded-full bg-surface-sunken text-text-tertiary" aria-hidden="true">
          <Compass className="size-6" />
        </div>
        <p className="num mt-5 text-[13px] font-medium text-text-tertiary">Error 404</p>
        <h1 className="mt-1 font-display text-2xl font-semibold text-text-primary">Page not found</h1>
        <p className="mt-2 max-w-sm text-sm text-text-secondary">
          The page you&apos;re looking for doesn&apos;t exist or has been moved.
        </p>
        <div className="mt-6 flex w-full max-w-xs flex-col gap-2 sm:w-auto sm:max-w-none sm:flex-row">
          <Button asChild>
            <Link href="/dashboard">Back to dashboard</Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href="/">Home page</Link>
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="relative min-h-screen bg-white text-bd-ink antialiased">
      <MarketplaceNav stayLinks={false} />
      <main>
        <PageHero id="not-found-heading" size="compact" title="Page not found">
          <div className="max-w-xl rounded-[24px] bg-white p-5 shadow-[0_24px_48px_-20px_rgba(34,20,48,0.35),0_0_0_1px_rgba(34,20,48,0.06)] sm:p-8">
            <p className="flex items-center gap-2.5 text-[14px] font-semibold tabular-nums text-bd-slate">
              <span className="h-2 w-4 shrink-0 rounded-full bg-bd-peach" aria-hidden="true" />
              404
            </p>
            <p className="mt-2 text-[16px] leading-relaxed text-bd-ink">
              The page you&apos;re looking for doesn&apos;t exist or has been moved.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link href="/" className="bd-btn-primary bd-focus">
                Find a place to stay
              </Link>
              <Link href="/dashboard" className="bd-btn-secondary bd-focus">
                Back to dashboard
              </Link>
            </div>
          </div>
        </PageHero>
        <div className="h-16 sm:h-24" />
      </main>
      <MarketplaceFooter />
    </div>
  )
}
