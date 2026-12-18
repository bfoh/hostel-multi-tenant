import Link from 'next/link'
import { headers } from 'next/headers'
import { Compass } from 'lucide-react'
import { StatusPage, authPrimaryButtonClass } from '@/components/auth/auth-ui'
import { looksSignedIn } from '@/components/auth/session-hint'
import { buttonVariants } from '@/components/ui/button'

/* The root 404 serves every host, in the one status-page template
   (components/auth/auth-ui.tsx, StatusPage).
   - Signed in: the teal owner frame, no header links, one way out: the dashboard.
   - Signed out: the public frame, the header "‹ Home" link plus one button
     (the marketplace on Beddilo's own domain; a property's site skips the
     header link, since its home page is the button). */
export default async function NotFound() {
  const tenantId = (await headers()).get('x-tenant-id')

  if (await looksSignedIn()) {
    return (
      <StatusPage
        theme="app"
        homeLink={false}
        icon={<Compass className="h-7 w-7" aria-hidden="true" />}
        eyebrow="Error 404"
        title="Page not found"
        primary={
          <Link href="/dashboard" className={buttonVariants({ size: 'lg', block: true })}>
            Back to Home
          </Link>
        }
      >
        This page doesn’t exist, or it has&nbsp;moved.
      </StatusPage>
    )
  }

  return (
    <StatusPage
      homeLink={!tenantId}
      icon={<Compass className="h-7 w-7" aria-hidden="true" />}
      eyebrow="Error 404"
      title="Page not found"
      primary={
        tenantId ? (
          <Link href="/" className={authPrimaryButtonClass}>
            Go to the home page
          </Link>
        ) : (
          <Link href="/browse" className={authPrimaryButtonClass}>
            Find a place to stay
          </Link>
        )
      }
    >
      This page doesn’t exist, or it has&nbsp;moved.
    </StatusPage>
  )
}
