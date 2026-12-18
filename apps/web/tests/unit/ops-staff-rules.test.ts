import { describe, expect, it } from 'vitest'
import { countMaintenance, mrIsDone } from '@/components/maintenance/status-word'
import { byPriority, priorityRank } from '@/components/mobile-portal/task-utils'
import { getStatus, PRIORITY_MAP } from '@/lib/status'
import { inertOthers, type InertNode } from '@/lib/client/inert-others'

describe('countMaintenance', () => {
  const rows = [
    { status: 'open', priority: 'urgent' },
    { status: 'open', priority: 'low' },
    { status: 'in_progress', priority: 'high' },
    { status: 'on_hold', priority: 'medium' },
    { status: 'completed', priority: 'low' },
    { status: 'resolved', priority: 'urgent' },
    { status: 'cancelled', priority: 'low' },
  ]

  it('counts older "resolved" rows as completed', () => {
    expect(countMaintenance(rows).completed).toBe(2)
    expect(mrIsDone('resolved')).toBe(true)
  })

  it('Open is status "open" only (same rule on Today and Maintenance)', () => {
    const c = countMaintenance(rows)
    expect(c.open).toBe(2)
    expect(c.in_progress).toBe(1)
    expect(c.on_hold).toBe(1)
    expect(c.unfinished).toBe(4)
    expect(c.urgent).toBe(2)
  })
})

describe('priority order', () => {
  it('ranks urgent > high > medium/normal > low, not alphabetically', () => {
    const sorted = ['low', 'medium', 'urgent', 'normal', 'high'].map((priority) => ({ priority })).sort(byPriority)
    expect(sorted.map((r) => r.priority)).toEqual(['urgent', 'high', 'medium', 'normal', 'low'])
    expect(priorityRank('medium')).toBe(priorityRank('normal'))
  })

  it('shows one word for the middle level', () => {
    expect(PRIORITY_MAP.medium.label).toBe(PRIORITY_MAP.normal.label)
  })
})

describe('cleaning labels', () => {
  it('uses "Needs cleaning" for a dirty room and a waiting task', () => {
    expect(getStatus('dirty').label).toBe('Needs cleaning')
    expect(getStatus('pending', 'housekeeping').label).toBe('Needs cleaning')
    // Other domains keep "Pending".
    expect(getStatus('pending').label).toBe('Pending')
  })
})

describe('inertOthers', () => {
  function node(name: string, children: FakeNode[] = []): FakeNode {
    const n: FakeNode = {
      name, parentElement: null, children, attrs: new Set<string>(),
      hasAttribute: (a) => n.attrs.has(a),
      setAttribute: (a) => { n.attrs.add(a) },
      removeAttribute: (a) => { n.attrs.delete(a) },
    }
    for (const c of children) c.parentElement = n
    return n
  }
  type FakeNode = InertNode & { name: string; attrs: Set<string>; children: FakeNode[]; parentElement: FakeNode | null }

  it('makes everything but the kiosk and its ancestors inert, and undoes only its own changes', () => {
    const kiosk   = node('kiosk')
    const banner  = node('banner')
    const main    = node('main', [banner, kiosk])
    const sidebar = node('sidebar')
    const shell   = node('shell', [sidebar, main])
    const toaster = node('toaster')
    toaster.attrs.add('inert') // already inert: left alone on undo
    const body    = node('body', [shell, toaster])

    const undo = inertOthers(kiosk, body)
    expect([banner, sidebar, toaster].every((n) => n.attrs.has('inert'))).toBe(true)
    expect([kiosk, main, shell, body].some((n) => n.attrs.has('inert'))).toBe(false)

    undo()
    expect(banner.attrs.has('inert')).toBe(false)
    expect(sidebar.attrs.has('inert')).toBe(false)
    expect(toaster.attrs.has('inert')).toBe(true)
  })
})
