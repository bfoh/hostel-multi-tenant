'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { X, Users, Plus, SearchX } from 'lucide-react'
import { Button, IconButton } from '@/components/ui/button'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { SearchInput } from '@/components/ui/filter-bar'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { Alert } from '@/components/ui/alert'
import { FormPage, FormSection, FormFooter } from '@/components/ui/form-layout'

interface SearchResult {
  user_id:  string
  display:  string
  subtitle: string | null
  kind:     'staff' | 'occupant'
}

export function GroupCreator() {
  const router = useRouter()
  const [title, setTitle]     = useState('')
  const [q, setQ]             = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [picked, setPicked]   = useState<SearchResult[]>([])
  const [loading, setLoading] = useState(false)
  const [busy, setBusy]       = useState(false)
  const [error, setError]     = useState<string | null>(null)

  useEffect(() => {
    const id = setTimeout(async () => {
      setLoading(true); setError(null)
      try {
        const params = new URLSearchParams()
        if (q.trim()) params.set('q', q.trim())
        const res = await fetch(`/api/messages/users/search?${params.toString()}`)
        const data = await res.json()
        if (!res.ok) {
          setError(typeof data.error === 'string' ? data.error : 'Search failed')
          return
        }
        const pickedIds = new Set(picked.map(p => p.user_id))
        setResults(((data.results ?? []) as SearchResult[]).filter(r => !pickedIds.has(r.user_id)))
      } finally {
        setLoading(false)
      }
    }, 200)
    return () => clearTimeout(id)
  }, [q, picked])

  function pick(r: SearchResult) {
    setPicked((cur) => (cur.some(x => x.user_id === r.user_id) ? cur : [...cur, r]))
    setQ('')
  }
  function unpick(uid: string) {
    setPicked((cur) => cur.filter(x => x.user_id !== uid))
  }

  async function create() {
    if (busy) return
    if (!title.trim())     { setError('Group needs a name'); return }
    if (picked.length === 0) { setError('Pick at least one member'); return }
    setBusy(true); setError(null)
    try {
      const res = await fetch('/api/messages/conversations/group', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({
          title: title.trim(),
          member_ids: picked.map(p => p.user_id),
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Group creation failed')
        return
      }
      router.push(`/messages/${data.id}`)
    } catch {
      setError('Network error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <FormPage>
      <div className="flex flex-col gap-6">
        <FormSection title="Group details">
          <Field label="Group name" required help="Members see this name in their inbox.">
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              placeholder="e.g. Block A residents"
            />
          </Field>
        </FormSection>

        <FormSection
          title="Members"
          description="Search for staff or residents and add them."
          actions={picked.length > 0 ? <Badge tone="brand">{picked.length} added</Badge> : undefined}
        >
          {picked.length > 0 && (
            <ul role="list" aria-label="Added members" className="flex flex-wrap gap-2">
              {picked.map((p) => (
                <li key={p.user_id} className="flex items-center gap-2 rounded-full border border-border bg-surface-raised py-0.5 pl-0.5 pr-0.5">
                  <Avatar name={p.display} size="sm" />
                  <span className="text-[13px] font-medium text-text-primary">{p.display}</span>
                  <IconButton label={`Remove ${p.display}`} icon={<X />} size="xs" className="rounded-full" onClick={() => unpick(p.user_id)} />
                </li>
              ))}
            </ul>
          )}

          <SearchInput
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onClear={() => setQ('')}
            placeholder="Search staff or residents"
            aria-label="Search staff or residents"
          />

          <div className="overflow-hidden rounded-lg border border-border">
            {loading && results.length === 0 ? (
              <div className="flex flex-col divide-y divide-border-muted" aria-busy="true" aria-label="Loading people">
                {[0, 1, 2].map((k) => (
                  <div key={k} className="flex h-14 items-center gap-3 px-3">
                    <Skeleton className="size-8 rounded-full" />
                    <div className="flex flex-1 flex-col gap-1.5">
                      <Skeleton className="h-3.5 w-2/5" />
                      <Skeleton className="h-3 w-1/4" />
                    </div>
                  </div>
                ))}
              </div>
            ) : results.length === 0 ? (
              <EmptyState
                size="sm"
                icon={q ? <SearchX /> : <Users />}
                title={q ? 'No one matches' : picked.length > 0 ? 'Everyone has been added' : 'No one to add yet'}
                description={q ? 'Check the spelling, or try a phone number.' : 'Staff and residents with a portal account show here.'}
              />
            ) : (
              <ul role="list" className="max-h-72 divide-y divide-border-muted overflow-y-auto">
                {results.map((r) => (
                  <li key={r.user_id}>
                    <button
                      type="button"
                      onClick={() => pick(r)}
                      className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left transition-colors duration-fast hover:bg-surface-raised focus-visible:outline-offset-[-2px]"
                    >
                      <Avatar name={r.display} size="md" />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate text-sm font-medium text-text-primary">{r.display}</span>
                        {r.subtitle && <span className="truncate text-[13px] text-text-tertiary">{r.subtitle}</span>}
                      </span>
                      <Badge tone="neutral">{r.kind === 'staff' ? 'Staff' : 'Resident'}</Badge>
                      <span className="inline-flex items-center gap-1 text-[13px] font-medium text-brand-text">
                        <Plus className="size-4" aria-hidden="true" /> Add
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </FormSection>

        {error && <Alert tone="danger">{error}</Alert>}
      </div>

      <FormFooter
        start={
          !title.trim() ? 'Name the group to continue'
          : picked.length === 0 ? 'Add at least one member'
          : `${picked.length} member${picked.length === 1 ? '' : 's'} and you`
        }
      >
        <Button asChild variant="secondary">
          <Link href="/messages">Cancel</Link>
        </Button>
        <Button onClick={create} loading={busy} disabled={!title.trim() || picked.length === 0} leadingIcon={<Users />}>
          Create group
        </Button>
      </FormFooter>
    </FormPage>
  )
}
