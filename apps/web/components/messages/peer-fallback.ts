import type { PeerMap } from '@/lib/messages/peers'

/**
 * resolvePeerDisplayNames labels anyone it can't name "Member". In the
 * owner app we say what they are instead: "Staff member" for staff
 * participants, otherwise "Guest". Display only; ids are untouched.
 */
export function withPeerFallbacks(
  peers: PeerMap,
  participants: { user_id: string; participant_kind?: string | null }[] = [],
): PeerMap {
  const kindOf = new Map(participants.map((p) => [p.user_id, p.participant_kind]))
  const out: PeerMap = {}
  for (const [id, p] of Object.entries(peers)) {
    out[id] = p.kind === 'unknown' && p.display === 'Member'
      ? { ...p, display: kindOf.get(id) === 'staff' ? 'Staff member' : 'Guest' }
      : p
  }
  for (const [id, kind] of kindOf) {
    if (!out[id]) {
      out[id] = { user_id: id, display: kind === 'staff' ? 'Staff member' : 'Guest', subtitle: null, kind: 'unknown', avatar_url: null }
    }
  }
  return out
}
