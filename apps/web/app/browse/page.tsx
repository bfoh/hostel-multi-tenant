import type { Metadata } from 'next'
import type { BrowseParams } from '@/lib/browse-paths'
import { BrowseView, browseMetadata } from './browse-view'

/*
 * A visitor's own search: a property name, free text, prices or a sort
 * order. A query that is exactly a landing page (a kind of stay, alone or
 * in one town or region) never renders here: middleware sends it to that
 * page's own address (/hotels/kumasi) first (lib/browse-paths.ts).
 */

export async function generateMetadata({ searchParams }: { searchParams: Promise<BrowseParams> }): Promise<Metadata> {
  return browseMetadata(await searchParams)
}

export default async function BrowseDirectoryPage({ searchParams }: { searchParams: Promise<BrowseParams> }) {
  return <BrowseView sp={await searchParams} />
}
