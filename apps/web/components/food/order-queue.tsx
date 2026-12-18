'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { OrderCard } from './order-card'
import { SearchInput } from '@/components/ui/filter-bar'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { CountBadge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

interface OrderItem { id: string; name_snapshot: string; quantity: number; subtotal_pesewas: number }
interface Order {
  id:               string
  order_ref:        string
  status:           string
  total_pesewas:    number
  payment_method:   string
  paid_at:          string | null
  placed_at:        string
  created_at?:      string | null
  notes:            string | null
  occupant_id:      string
  occupant?:        { first_name: string; last_name: string; phone: string | null } | null
  food_order_items: OrderItem[]
  customer_kind?:   'walk_in' | 'online' | null
  table_label?:     string | null
  channel?:         'walk_in' | 'online' | null
}

const COLUMNS: { key: string; label: string; empty: string }[] = [
  { key: 'placed',    label: 'New',       empty: 'New orders land here.' },
  { key: 'preparing', label: 'Preparing', empty: 'Nothing on the stove.' },
  { key: 'ready',     label: 'Ready',     empty: 'Nothing waiting for pickup.' },
]

// Oldest first. Some rows have no placed_at; fall back to created_at so the sort never throws.
const placedKey = (o: Order) => o.placed_at ?? o.created_at ?? ''

export function OrderQueue({ tenantId, initialOrders }: { tenantId: string; initialOrders: Order[] }) {
  const [orders, setOrders] = useState<Order[]>(initialOrders)
  const [search, setSearch] = useState('')
  const [phoneCol, setPhoneCol] = useState('placed')
  // Clock for "waiting 12 min". Starts after mount so server and client HTML match.
  const [now, setNow] = useState<number | null>(null)

  useEffect(() => {
    setNow(Date.now())
    const t = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    const sb = createClient()
    const ch = sb.channel(`food-orders:tenant:${tenantId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'food_orders', filter: `tenant_id=eq.${tenantId}` },
        async (payload) => {
          const row = (payload.new ?? payload.old) as any
          if (!row?.id) return
          // Refetch the row with items + occupant join — payload.new doesn't include those
          const sbAny = sb as any
          const { data: full } = await sbAny
            .from('food_orders')
            .select('*, food_order_items(*), occupant:occupants(first_name, last_name, phone)')
            .eq('id', row.id)
            .maybeSingle()
          setOrders(prev => {
            if (!full) return prev.filter(o => o.id !== row.id)
            const without = prev.filter(o => o.id !== full.id)
            return [...without, full as Order]
          })
        },
      )
      .subscribe()
    return () => { sb.removeChannel(ch) }
  }, [tenantId])

  const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const visible = orders.filter((order) => {
    if (!COLUMNS.some((column) => column.key === order.status)) return false
    if (terms.length === 0) return true
    const haystack = [
      order.order_ref,
      order.payment_method,
      order.notes,
      order.table_label,
      order.occupant?.first_name,
      order.occupant?.last_name,
      order.occupant?.phone,
      ...(order.food_order_items ?? []).map((item) => item.name_snapshot),
    ].filter(Boolean).join(' ').toLowerCase()
    return terms.every((term) => haystack.includes(term))
  })

  const byCol = Object.fromEntries(
    COLUMNS.map((col) => [col.key, visible.filter(o => o.status === col.key).sort((a, b) => placedKey(a).localeCompare(placedKey(b)))]),
  ) as Record<string, Order[]>

  return (
    <div className="flex flex-col gap-4">
      <div className="w-full lg:max-w-sm">
        <SearchInput
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          onClear={() => setSearch('')}
          placeholder="Search order, name, table or dish"
          aria-label="Search orders"
        />
      </div>

      <Tabs value={phoneCol} onValueChange={setPhoneCol} className="lg:hidden">
        <TabsList aria-label="Order status">
          {COLUMNS.map((c) => (
            <TabsTrigger key={c.key} value={c.key} count={byCol[c.key].length}>{c.label}</TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="grid gap-4 lg:grid-cols-3">
        {COLUMNS.map(col => {
          const colOrders = byCol[col.key]
          return (
            <section
              key={col.key}
              aria-label={`${col.label} orders`}
              className={cn('flex-col gap-3 lg:rounded-xl lg:bg-surface-sunken lg:p-3', col.key === phoneCol ? 'flex' : 'hidden lg:flex')}
            >
              <header className="hidden items-center justify-between px-1 lg:flex">
                <h2 className="text-[15px] font-semibold text-text-primary">{col.label}</h2>
                <CountBadge count={colOrders.length} />
              </header>
              {colOrders.length === 0
                ? (
                  <p className="rounded-lg border border-dashed border-border-strong px-4 py-10 text-center text-sm text-text-tertiary">
                    {terms.length ? 'No orders match your search.' : col.empty}
                  </p>
                )
                : colOrders.map(o => <OrderCard key={o.id} order={o} now={now} />)}
            </section>
          )
        })}
      </div>
    </div>
  )
}
