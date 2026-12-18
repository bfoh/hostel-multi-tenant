import { describe, it, expect, vi } from 'vitest'
vi.mock('@/lib/messages/server', () => ({}))
vi.mock('@/lib/messages/peers', () => ({}))
import { senderPrefix } from '@/lib/messages/sender-prefix'

const peers = { u2: { user_id: 'u2', display: 'Ama Owusu', subtitle: null, kind: 'staff' as const, avatar_url: null } }

describe('senderPrefix', () => {
  it('says "You" for your own last message', () => {
    expect(senderPrefix({ type: 'direct', last_message_sender_id: 'me' }, 'me', peers)).toBe('You: ')
    expect(senderPrefix({ type: 'group', last_message_sender_id: 'me' }, 'me', peers)).toBe('You: ')
  })
  it('adds no prefix for the other person in a one-to-one thread', () => {
    expect(senderPrefix({ type: 'direct', last_message_sender_id: 'u2' }, 'me', peers)).toBe('')
  })
  it('names the sender by first name in a group', () => {
    expect(senderPrefix({ type: 'group', last_message_sender_id: 'u2' }, 'me', peers)).toBe('Ama: ')
  })
  it('adds nothing when the sender is unknown or missing', () => {
    expect(senderPrefix({ type: 'group', last_message_sender_id: 'u9' }, 'me', peers)).toBe('')
    expect(senderPrefix({ type: 'group', last_message_sender_id: null }, 'me', peers)).toBe('')
  })
})
