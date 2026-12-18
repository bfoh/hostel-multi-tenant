'use client'

import * as React from 'react'

/**
 * One breadcrumb system. A page's <PageHeader breadcrumbs> registers its
 * trail here; inside the app shell the top bar shows it on desktop (≥1024 px)
 * and the in-page trail hides there, so there is only ever one breadcrumb.
 * Phones keep the in-page "‹ Parent" back link.
 */
export interface HeaderCrumb {
  label: React.ReactNode
  href?: string
}

type Ctx = { crumbs: HeaderCrumb[] | null; setCrumbs: (c: HeaderCrumb[] | null) => void }
const HeaderCrumbsContext = React.createContext<Ctx | null>(null)

export function HeaderCrumbsProvider({ children }: { children: React.ReactNode }) {
  const [crumbs, setCrumbs] = React.useState<HeaderCrumb[] | null>(null)
  const value = React.useMemo(() => ({ crumbs, setCrumbs }), [crumbs])
  return <HeaderCrumbsContext.Provider value={value}>{children}</HeaderCrumbsContext.Provider>
}

export function useHeaderCrumbs() {
  return React.useContext(HeaderCrumbsContext)?.crumbs ?? null
}

/** Rendered by PageHeader; renders nothing itself. */
export function RegisterCrumbs({ items }: { items: HeaderCrumb[] }) {
  const ctx = React.useContext(HeaderCrumbsContext)
  const setCrumbs = ctx?.setCrumbs
  React.useEffect(() => {
    if (!setCrumbs) return
    setCrumbs(items)
    return () => setCrumbs(null)
    // items come from the server and are stable for a given page render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setCrumbs, JSON.stringify(items.map((i) => [typeof i.label === 'string' ? i.label : '', i.href ?? '']))])
  return null
}
