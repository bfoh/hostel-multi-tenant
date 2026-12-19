import { getTrialOffer } from '@/lib/founding-offer'
import { headers } from 'next/headers'
import { permanentRedirect } from 'next/navigation'

import { OwnersPage, ownersMetadata } from './owners-page'

export const metadata = ownersMetadata(false)

/**
 * The owners' pitch for hostels. The hotel and guest house version has its
 * own address, /for-owners/hotels, so each can be found in search on its
 * own; the old ?type=hotel link moves there for good.
 */
export default async function ForOwnersPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>
}) {
  const { type } = await searchParams
  if (type === 'hotel') permanentRedirect('/for-owners/hotels')
  // A hotels.* host (vertical domains) still shows the hotel version here.
  const isHotel = (await headers()).get('x-business-type') === 'hotel'
  return <OwnersPage isHotel={isHotel} offer={await getTrialOffer()} />
}
