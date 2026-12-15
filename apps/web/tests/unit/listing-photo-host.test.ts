import { describe, expect, it } from 'vitest'
import { isOptimisableUpload } from '@/components/public/listing-photo'

describe('isOptimisableUpload', () => {
  it('accepts public Supabase Storage uploads', () => {
    expect(isOptimisableUpload('https://abc.supabase.co/storage/v1/object/public/room-photos/x.png')).toBe(true)
  })
  it('rejects other hosts, private buckets and bad URLs', () => {
    expect(isOptimisableUpload('https://example.com/storage/v1/object/public/x.png')).toBe(false)
    expect(isOptimisableUpload('https://abc.supabase.co/storage/v1/object/sign/x.png')).toBe(false)
    expect(isOptimisableUpload('http://abc.supabase.co/storage/v1/object/public/x.png')).toBe(false)
    expect(isOptimisableUpload('not a url')).toBe(false)
  })
})
