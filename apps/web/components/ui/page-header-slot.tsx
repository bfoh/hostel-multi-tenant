'use client'

import * as React from 'react'

/**
 * Lets a layout put something under the page title of whatever page it wraps,
 * e.g. the settings "Jump to" select on phones. The layout wraps its children
 * in <PageHeaderSlotProvider slot={…}>; PageHeader renders <PageHeaderSlot/>
 * under its description.
 */
const Ctx = React.createContext<React.ReactNode>(null)

export function PageHeaderSlotProvider({ slot, children }: { slot: React.ReactNode; children: React.ReactNode }) {
  return <Ctx.Provider value={slot}>{children}</Ctx.Provider>
}

export function PageHeaderSlot() {
  const slot = React.useContext(Ctx)
  if (slot == null) return null
  return <div className="lg:hidden">{slot}</div>
}
