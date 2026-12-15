/**
 * How far a property's marketplace photos are, for the owner dashboard's
 * photo prompt. Two kinds of photo matter to guests: the property photo
 * (tenants.hero_image_url, the cover that marketplace cards lead with) and
 * at least one photo of each active room type (room_categories.image_urls).
 * Both are uploaded under Settings → Public listing.
 */
export interface RoomTypePhotos {
  name: string
  photoCount: number
}

export interface ListingPhotoProgress {
  hasPropertyPhoto: boolean
  roomTypes: RoomTypePhotos[]
  /** Active room types with at least one photo. */
  roomTypesWithPhotos: number
  /** Property photo set and every active room type has a photo. */
  complete: boolean
  /** The single most useful thing to do next, in the owner's words. */
  nextStep: string
}

export function listingPhotoProgress(
  propertyPhotoUrl: string | null | undefined,
  categories: { name: string; image_urls?: string[] | null }[],
): ListingPhotoProgress {
  const hasPropertyPhoto = !!propertyPhotoUrl
  const roomTypes = categories.map((c) => ({ name: c.name, photoCount: (c.image_urls ?? []).filter(Boolean).length }))
  const missing = roomTypes.filter((r) => r.photoCount === 0)
  const roomTypesWithPhotos = roomTypes.length - missing.length
  const complete = hasPropertyPhoto && missing.length === 0

  let nextStep = ''
  if (!hasPropertyPhoto) nextStep = 'Add a photo of the building or entrance. It becomes the cover guests see first.'
  else if (missing.length === 1) nextStep = `Add a photo of the ${missing[0].name} so guests can see the room they're booking.`
  else if (missing.length > 1) nextStep = `Add a photo of each room type (${missing.length} still have none) so guests can see what they're booking.`

  return { hasPropertyPhoto, roomTypes, roomTypesWithPhotos, complete, nextStep }
}
