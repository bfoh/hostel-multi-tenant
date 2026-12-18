import type { InboxItem } from '@/lib/messages/server'
import type { PeerMap } from '@/lib/messages/peers'

/**
 * Who wrote the newest message, shown before its preview: "You: " for your
 * own message, and in group or broadcast threads the sender's first name.
 * In a one-to-one thread the other person's message needs no prefix.
 */
export function senderPrefix(
  item: Pick<InboxItem, 'type' | 'last_message_sender_id'>,
  currentUserId: string,
  peers: PeerMap,
): string {
  const sender = item.last_message_sender_id
  if (!sender) return ''
  if (sender === currentUserId) return 'You: '
  if (item.type === 'direct') return ''
  const first = peers[sender]?.display?.trim().split(/\s+/)[0]
  return first ? `${first}: ` : ''
}
