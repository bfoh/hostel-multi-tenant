import { OwnersPage, ownersMetadata } from '../owners-page'

export const metadata = ownersMetadata(true)

/** The owners' pitch for hotels and guest houses. */
export default function ForHotelOwnersPage() {
  return <OwnersPage isHotel />
}
