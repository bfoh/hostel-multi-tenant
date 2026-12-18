import * as React from 'react'
import Link from 'next/link'
import { Megaphone, MessageSquare, MoreHorizontal, Users } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button, IconButton } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { PageHeader } from '@/components/ui/page-header'

/**
 * Two-pane messages layout for the owner app.
 *
 * ≥1024 px: page header, then a 360 px inbox beside the thread (or an
 * empty "Select a conversation" pane) at a fixed height, each pane
 * scrolling on its own.
 * Phones and tablets: the inbox alone on /messages; the thread alone,
 * edge to edge between the app header and the tab bar, on /messages/[id].
 */
export function MessagesSplit({
  list,
  thread,
  newMessage,
}: {
  list: React.ReactNode
  /** The open thread; omit on the inbox page */
  thread?: React.ReactNode
  /** The "New message" button (client component) */
  newMessage: React.ReactNode
}) {
  const hasThread = !!thread
  return (
    <>
      <div className={cn(hasThread && 'hidden lg:block')}>
        <PageHeader
          title="Messages"
          description="Conversations with guests and staff, groups and announcements."
          actions={
            <>
              <Button asChild variant="secondary" leadingIcon={<Megaphone />}>
                <Link href="/messages/broadcast">Broadcast</Link>
              </Button>
              <Button asChild variant="secondary" leadingIcon={<Users />}>
                <Link href="/messages/group/new">New group</Link>
              </Button>
              {newMessage}
            </>
          }
          mobileActions={
            <div className="flex w-full items-center gap-2 [&>*:first-child]:flex-1">
              {newMessage}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <IconButton variant="secondary" label="More ways to message" icon={<MoreHorizontal />} />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  <DropdownMenuItem asChild>
                    <Link href="/messages/group/new"><Users className="size-4" aria-hidden="true" /><span className="flex-1">New group</span></Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/messages/broadcast"><Megaphone className="size-4" aria-hidden="true" /><span className="flex-1">Broadcast announcement</span></Link>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          }
        />
      </div>

      <div
        className={cn(
          'overflow-hidden bg-surface',
          'lg:grid lg:h-[calc(100dvh-13rem)] lg:min-h-[480px] lg:grid-cols-[360px_minmax(0,1fr)] lg:rounded-lg lg:border lg:border-border lg:shadow-xs',
          hasThread
            ? '-mx-4 -mb-6 -mt-5 flex h-[calc(100dvh-var(--header-h)-var(--tabbar-h)-env(safe-area-inset-bottom))] flex-col sm:-mx-6 sm:-mt-6 lg:m-0'
            : 'rounded-lg border border-border',
        )}
      >
        <aside
          aria-label="Conversations"
          className={cn('min-h-0 flex-col lg:flex lg:border-r lg:border-border', hasThread ? 'hidden' : 'flex')}
        >
          {list}
        </aside>
        {hasThread ? (
          <section aria-label="Conversation" className="flex min-h-0 flex-1 flex-col">
            {thread}
          </section>
        ) : (
          <div className="hidden min-h-0 flex-col items-center justify-center gap-3 bg-surface-sunken/60 px-6 text-center lg:flex">
            <span className="flex size-12 items-center justify-center rounded-full bg-surface text-text-tertiary shadow-xs ring-1 ring-border" aria-hidden="true">
              <MessageSquare className="size-5" />
            </span>
            <div>
              <p className="text-sm font-medium text-text-primary">Select a conversation</p>
              <p className="mt-1 max-w-[36ch] text-[13px] text-text-tertiary">
                Choose a conversation on the left, or start a new one.
              </p>
            </div>
          </div>
        )}
      </div>
    </>
  )
}
