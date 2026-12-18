'use client'

import { MobilePageError } from '@/components/owner-mobile/mobile-states'

export default function StaffMobileError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <MobilePageError error={error} reset={reset} homeHref="/staff-mobile" />
}
