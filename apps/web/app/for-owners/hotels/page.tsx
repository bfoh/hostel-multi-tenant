import { getTrialOffer } from '@/lib/founding-offer'
import { OwnersPage, ownersMetadata } from '../owners-page'

export const metadata = ownersMetadata(true)

/** The owners' pitch for hotels and guest houses. */
export default async function ForHotelOwnersPage() {
  return <OwnersPage isHotel offer={await getTrialOffer()} />
}
