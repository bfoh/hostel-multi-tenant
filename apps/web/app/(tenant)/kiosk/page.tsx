import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { KioskClient } from '@/components/kiosk/kiosk-client'

export const metadata: Metadata = { title: 'Reception kiosk' }

export default async function KioskPage() {
  const h = await headers()
  return <KioskClient propertyName={h.get('x-tenant-name') ?? undefined} />
}
