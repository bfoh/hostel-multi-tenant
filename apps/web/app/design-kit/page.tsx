import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { DesignKit } from './kit'

// Decision 17: the kit is a development tool and never ships.
export const metadata: Metadata = { title: 'Design kit', robots: { index: false, follow: false } }

export default async function DesignKitPage({ searchParams }: { searchParams: Promise<{ theme?: string }> }) {
  if (process.env.NODE_ENV === 'production') notFound()
  const { theme } = await searchParams
  return <DesignKit initialTheme={theme === 'public' ? 'public' : 'owner'} />
}
