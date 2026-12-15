import { describe, expect, it } from 'vitest'
import { listingPhotoProgress } from '@/lib/listing-photos'

describe('listingPhotoProgress', () => {
  it('asks for the property photo first', () => {
    const p = listingPhotoProgress(null, [{ name: 'Standard Room', image_urls: [] }])
    expect(p.complete).toBe(false)
    expect(p.hasPropertyPhoto).toBe(false)
    expect(p.nextStep).toMatch(/building or entrance/)
  })

  it('then names the one room type without a photo', () => {
    const p = listingPhotoProgress('https://x/cover.jpg', [
      { name: 'Standard Room', image_urls: ['https://x/a.jpg'] },
      { name: 'Deluxe Room', image_urls: null },
    ])
    expect(p.roomTypesWithPhotos).toBe(1)
    expect(p.nextStep).toBe("Add a photo of the Deluxe Room so guests can see the room they're booking.")
  })

  it('counts several missing room types', () => {
    const p = listingPhotoProgress('https://x/cover.jpg', [
      { name: 'A', image_urls: [] }, { name: 'B', image_urls: [''] },
    ])
    expect(p.nextStep).toMatch(/2 still have none/)
  })

  it('is complete with a property photo and a photo of every room type', () => {
    const p = listingPhotoProgress('https://x/cover.jpg', [{ name: 'A', image_urls: ['https://x/a.jpg'] }])
    expect(p.complete).toBe(true)
    expect(p.nextStep).toBe('')
  })
})
