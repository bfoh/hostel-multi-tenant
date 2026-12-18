import Link from 'next/link'
import { headers } from 'next/headers'
import { Compass } from 'lucide-react'
import { StatusPage, authPrimaryButtonClass } from '@/components/auth/auth-ui'

/* The root 404 serves every host, in the one status-page template
   (components/auth/auth-ui.tsx, StatusPage): logo header, slanted band,
   one card, in the one public theme on every host. Two exits: the header
   "‹ Home" link every sibling page has, plus one button. */
export default async function NotFound() {
  const tenantId = (await headers()).get('x-tenant-id')

  if (tenantId) {
    return (
      <StatusPage
        icon={<Compass className="h-7 w-7" aria-hidden="true" />}
        eyebrow="Error 404"
        title="Page not found"
        primary={
          <Link href="/dashboard" className={authPrimaryButtonClass}>
            Back to dashboard
          </Link>
        }
      >
        This page doesn’t exist, or it has&nbsp;moved.
      </StatusPage>
    )
  }

  return (
    <StatusPage
      icon={<Compass className="h-7 w-7" aria-hidden="true" />}
      eyebrow="Error 404"
      title="Page not found"
      primary={
        <Link href="/browse" className={authPrimaryButtonClass}>
          Find a place to stay
        </Link>
      }
    >
      This page doesn’t exist, or it has&nbsp;moved.
    </StatusPage>
  )
}
