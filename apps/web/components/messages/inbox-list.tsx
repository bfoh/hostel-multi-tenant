'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Megaphone, Users, Pin, BellOff, MessagesSquare, SearchX } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'
import { formatDate, formatDateTime, formatTime } from '@/lib/format'
import { Avatar } from '@/components/ui/avatar'
import { CountBadge } from '@/components/ui/badge'
import { FilterChip, SearchInput } from '@/components/ui/filter-bar'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import type { InboxItem } from '@/lib/messages/server'
import type { PeerMap } from '@/lib/messages/peers'
import { senderPrefix } from '@/lib/messages/sender-prefix'

interface Props {
  currentUserId: string
  initial:       InboxItem[]
  peerNames:     PeerMap
  /** Highlights the open conversation when the list sits beside a thread */
  activeId?:     string
  /** Links go to `${basePath}/${id}` */
  basePath?:     string
  className?:    string
}

interface SearchHit {
  id:              string
  conversation_id: string
  sender_id:       string | null
  body:            string | null
  created_at:      string
}

type Filter = 'all' | 'unread' | 'groups' | 'broadcast'

export function InboxList({ currentUserId, initial, peerNames, activeId, basePath = '/messages', className }: Props) {
  const router = useRouter()
  // Follow the server list (router.refresh() on realtime events sends a new
  // `initial`) and sort for display: pinned first, then newest message.
  const items = useMemo(
    () =>
      [...initial].sort((a, b) => {
        if (!!a.pinned_at !== !!b.pinned_at) return a.pinned_at ? -1 : 1
        return (b.last_message_at ?? '').localeCompare(a.last_message_at ?? '')
      }),
    [initial],
  )
  const [filter, setFilter] = useState<Filter>('all')
  const [q, setQ]            = useState('')
  const [hits, setHits]      = useState<SearchHit[]>([])
  const [searching, setSrch] = useState(false)

  // Debounced search over body
  useEffect(() => {
    if (q.trim().length < 2) { setHits([]); return }
    const id = setTimeout(async () => {
      setSrch(true)
      try {
        const res = await fetch(`/api/messages/search?q=${encodeURIComponent(q.trim())}`)
        const data = await res.json()
        setHits(data.results ?? [])
      } finally { setSrch(false) }
    }, 200)
    return () => clearTimeout(id)
  }, [q])

  /* Realtime — refresh inbox whenever any of my participations or any
     conversation I'm in changes. Keeps preview + unread up to date.    */
  useEffect(() => {
    const sb = createClient()
    const ch = sb.channel(`inbox:${currentUserId}`)
      .on('postgres_changes',
          { event: '*', schema: 'public', table: 'conversation_participants',
            filter: `user_id=eq.${currentUserId}` },
          () => router.refresh())
      .on('postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'messages' },
          () => router.refresh())
      .subscribe()
    return () => { sb.removeChannel(ch) }
  }, [currentUserId, router])

  const counts = useMemo(() => ({
    unread: items.filter(i => i.unread_count > 0).length,
  }), [items])

  // Apply local filter
  const visible = items.filter((i) => {
    if (filter === 'unread')    return i.unread_count > 0
    if (filter === 'groups')    return i.type === 'group'
    if (filter === 'broadcast') return i.type === 'broadcast'
    return true
  })

  const showingSearch = q.trim().length >= 2
  const nameById = useMemo(() => {
    const m: Record<string, string> = {}
    for (const i of items) m[i.conversation_id] = displayName(i, peerNames)
    return m
  }, [items, peerNames])

  return (
    <div className={cn('flex min-h-0 flex-col', className)}>
      {/* 16 px gutter, the same as the rows below; chips wrap on narrow phones. */}
      <div className="flex shrink-0 flex-col gap-3 border-b border-border px-4 py-3">
        <SearchInput
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onClear={() => setQ('')}
          placeholder="Search messages"
          aria-label="Search messages"
        />
        {!showingSearch && (
          <div role="group" aria-label="Show conversations" className="flex flex-wrap gap-1.5">
            {([
              { value: 'all',       label: 'All' },
              { value: 'unread',    label: 'Unread',     count: counts.unread || undefined },
              { value: 'groups',    label: 'Groups' },
              { value: 'broadcast', label: 'Broadcasts' },
            ] as { value: Filter; label: string; count?: number }[]).map((o) => (
              <FilterChip key={o.value} active={filter === o.value} count={o.count} onClick={() => setFilter(o.value)} className="px-3">
                {o.label}
              </FilterChip>
            ))}
          </div>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {showingSearch ? (
          searching && hits.length === 0 ? (
            <div className="flex flex-col gap-3 p-4" aria-busy="true" aria-label="Searching">
              {[0, 1, 2].map((k) => (
                <div key={k} className="flex flex-col gap-2">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
              ))}
            </div>
          ) : hits.length === 0 ? (
            <EmptyState
              size="sm"
              icon={<SearchX />}
              title="No messages match"
              description={`Nothing found for “${q.trim()}”. Try a different word.`}
            />
          ) : (
            <ul role="list" className="divide-y divide-border-muted">
              {hits.map((h) => (
                <li key={h.id}>
                  <Link
                    href={`${basePath}/${h.conversation_id}`}
                    className="flex flex-col gap-0.5 px-4 py-3 transition-colors duration-fast hover:bg-surface-raised"
                  >
                    <span className="truncate text-[13px] font-medium text-text-secondary">
                      {nameById[h.conversation_id] ?? 'Conversation'}
                    </span>
                    <span className="line-clamp-2 text-sm text-text-primary">{h.body}</span>
                    <span className="text-xs text-text-tertiary">{formatDateTime(h.created_at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )
        ) : visible.length === 0 ? (
          <EmptyState
            size="sm"
            icon={<MessagesSquare />}
            title={
              filter === 'unread' ? "You're all caught up"
              : filter === 'groups' ? 'No groups yet'
              : filter === 'broadcast' ? 'No broadcasts yet'
              : 'No conversations yet'
            }
            description={
              filter === 'unread' ? 'New messages will show here.'
              : filter === 'groups' ? 'Groups you create or join will show here.'
              : filter === 'broadcast' ? 'Announcements sent to residents will show here.'
              : 'Start a conversation with a guest or a colleague.'
            }
          />
        ) : (
          <ul role="list" className="divide-y divide-border-muted">
            {visible.map((i) => {
              const name = displayName(i, peerNames)
              const unread = i.unread_count > 0
              const active = i.conversation_id === activeId
              const muted = !!i.muted_until && new Date(i.muted_until) > new Date()
              return (
                <li key={i.conversation_id}>
                  <Link
                    href={`${basePath}/${i.conversation_id}`}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'relative flex items-start gap-3 px-4 py-3 transition-colors duration-fast hover:bg-surface-raised focus-visible:outline-offset-[-2px]',
                      active && 'bg-brand-subtle/60 hover:bg-brand-subtle/80',
                    )}
                  >
                    {active && <span className="absolute inset-y-2 left-0 w-0.5 rounded-r bg-brand" aria-hidden="true" />}
                    <ConversationAvatar type={i.type} name={name} src={i.peer_user_id ? peerNames[i.peer_user_id]?.avatar_url : null} />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className={cn('truncate text-sm text-text-primary', unread ? 'font-semibold' : 'font-medium')}>
                          {name}
                        </span>
                        <span className={cn('num shrink-0 text-xs', unread ? 'font-medium text-brand-text' : 'text-text-tertiary')}>
                          {i.last_message_at ? inboxTime(i.last_message_at) : ''}
                        </span>
                      </span>
                      <span className="flex items-center justify-between gap-2">
                        <span className={cn('truncate text-[13px]', unread ? 'text-text-primary' : 'text-text-tertiary')}>
                          {i.last_message_preview
                            ? <>{senderPrefix(i, currentUserId, peerNames)}{i.last_message_preview}</>
                            : <span className="italic">No messages yet</span>}
                        </span>
                        <span className="flex shrink-0 items-center gap-1.5 text-text-tertiary">
                          {i.pinned_at && <Pin className="size-3.5" aria-label="Pinned" />}
                          {muted && <BellOff className="size-3.5" aria-label="Muted" />}
                          {unread && (
                            <>
                              <CountBadge count={i.unread_count} tone="brand" />
                              <span className="sr-only">unread</span>
                            </>
                          )}
                        </span>
                      </span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}

export function ConversationAvatar({
  type,
  name,
  src,
  size = 'lg',
}: {
  type: InboxItem['type']
  name: string
  src?: string | null
  size?: 'md' | 'lg'
}) {
  const box = size === 'lg' ? 'size-10' : 'size-8'
  if (type === 'broadcast') {
    return (
      <span className={cn(box, 'flex shrink-0 items-center justify-center rounded-full bg-warning-subtle text-warning-fg')} aria-hidden="true">
        <Megaphone className="size-4" />
      </span>
    )
  }
  if (type === 'group') {
    return (
      <span className={cn(box, 'flex shrink-0 items-center justify-center rounded-full bg-brand-subtle text-brand-text')} aria-hidden="true">
        <Users className="size-4" />
      </span>
    )
  }
  return <Avatar name={name} src={src} size={size} />
}

export function displayName(item: InboxItem, peers: PeerMap): string {
  if (item.title) return item.title
  if (item.type === 'broadcast') return 'Announcements'
  if (item.type === 'direct') {
    return (item.peer_user_id && peers[item.peer_user_id]?.display) || 'Guest'
  }
  return 'Conversation'
}

/** 14:05 today · Yesterday · Mon (this week) · 3 Dec */
function inboxTime(iso: string): string {
  const then = new Date(iso)
  const now = new Date()
  const startOfToday = new Date(now); startOfToday.setHours(0, 0, 0, 0)
  const diffDays = Math.floor((startOfToday.getTime() - new Date(then).setHours(0, 0, 0, 0)) / 86400000)
  if (diffDays <= 0) return formatTime(then)
  if (diffDays === 1) return 'Yesterday'
  if (diffDays < 7) return formatDate(then, 'weekday').split(' ')[0]
  return formatDate(then, 'dayMonth')
}
