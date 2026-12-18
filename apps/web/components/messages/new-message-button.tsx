'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Loader2, SearchX, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { SearchInput } from '@/components/ui/filter-bar'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'

interface SearchResult {
  user_id:  string
  display:  string
  subtitle: string | null
  kind:     'staff' | 'occupant'
}

interface Props {
  basePath: string                      // '/messages' or '/occupant-portal/messages'
  staffOnly?: boolean                   // occupant portal default
  label?:    string
}

export function NewMessageButton({ basePath, staffOnly = false, label = 'New message' }: Props) {
  const router = useRouter()
  const [open, setOpen]     = useState(false)
  const [q, setQ]           = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [loading, setLoading] = useState(false)
  const [creating, setCreating] = useState<string | null>(null)
  const [error, setError]   = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    setTimeout(() => inputRef.current?.focus(), 30)
  }, [open])

  // Debounced search
  useEffect(() => {
    if (!open) return
    const id = setTimeout(async () => {
      setLoading(true); setError(null)
      try {
        const params = new URLSearchParams()
        if (q.trim()) params.set('q', q.trim())
        if (staffOnly) params.set('kind', 'staff')
        const res = await fetch(`/api/messages/users/search?${params.toString()}`)
        const data = await res.json()
        if (!res.ok) {
          setError(typeof data.error === 'string' ? data.error : 'Search failed')
          return
        }
        setResults(data.results ?? [])
      } finally {
        setLoading(false)
      }
    }, 200)
    return () => clearTimeout(id)
  }, [q, open, staffOnly])

  async function start(peerUserId: string) {
    setCreating(peerUserId); setError(null)
    try {
      const res = await fetch('/api/messages/conversations', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ peer_user_id: peerUserId }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Could not start conversation')
        return
      }
      setOpen(false)
      router.push(`${basePath}/${data.id}`)
      router.refresh()
    } catch {
      setError('Network error')
    } finally {
      setCreating(null)
    }
  }

  return (
    <>
      <Button
        onClick={() => setOpen(true)}
        leadingIcon={<Plus />}
        // 44 px everywhere; in the resident portal it matches prop-btn-sm (pill, 15 px).
        className={cn('h-11', basePath.startsWith('/occupant-portal') && 'rounded-full px-4 text-[15px]')}
      >
        {label}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          title={label}
          description={staffOnly ? 'Choose a member of staff to message.' : 'Choose a guest or a member of staff.'}
          className="sm:top-[12vh] sm:translate-y-0"
        >
          <SearchInput
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onClear={() => setQ('')}
            placeholder={staffOnly ? 'Search staff' : 'Search by name or phone'}
            aria-label={staffOnly ? 'Search staff' : 'Search by name or phone'}
          />

          {error && <p role="alert" className="mt-2 text-[13px] text-danger">{error}</p>}

          <div className="-mx-2 mt-3 min-h-[200px] sm:max-h-80 sm:overflow-y-auto">
            {loading && results.length === 0 ? (
              <div className="flex flex-col gap-1 px-2" aria-busy="true" aria-label="Searching">
                {[0, 1, 2, 3].map((k) => (
                  <div key={k} className="flex h-14 items-center gap-3">
                    <Skeleton className="size-10 rounded-full" />
                    <div className="flex flex-1 flex-col gap-1.5">
                      <Skeleton className="h-3.5 w-1/2" />
                      <Skeleton className="h-3 w-1/3" />
                    </div>
                  </div>
                ))}
              </div>
            ) : results.length === 0 ? (
              <EmptyState
                size="sm"
                icon={q ? <SearchX /> : <Users />}
                title={q ? 'No one matches' : 'No one to message yet'}
                description={q ? 'Check the spelling, or try a phone number.' : 'Guests with a portal account and staff will show here.'}
              />
            ) : (
              <ul role="list" className="flex flex-col">
                {results.map((r) => (
                  <li key={r.user_id}>
                    <button
                      type="button"
                      onClick={() => start(r.user_id)}
                      disabled={!!creating}
                      className="flex min-h-14 w-full items-center gap-3 rounded-md px-2 py-2 text-left transition-colors duration-fast hover:bg-surface-raised disabled:opacity-60"
                    >
                      <Avatar name={r.display} size="lg" />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate text-sm font-medium text-text-primary">{r.display}</span>
                        {r.subtitle && <span className="truncate text-[13px] text-text-tertiary">{r.subtitle}</span>}
                      </span>
                      {creating === r.user_id ? (
                        <Loader2 className="size-4 animate-spin text-text-tertiary motion-reduce:animate-none" aria-label="Starting conversation" />
                      ) : (
                        <Badge tone="neutral">{r.kind === 'staff' ? 'Staff' : 'Guest'}</Badge>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
