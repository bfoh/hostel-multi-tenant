'use client'

import { useState } from 'react'
import { Printer, QrCode } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog'
import { StatusBadge } from '@/components/ui/badge'
import { toast } from '@/components/ui/toaster'
import { useIsNativeApp } from '@/components/documents/document-link'

interface PassData {
  visitor: { visitor_name: string; host_name: string | null; purpose: string | null; pass_status: string }
  qrDataUrl: string
  scanUrl: string
}

const PASS_LABEL: Record<string, string> = { used: 'Used', revoked: 'Revoked' }

export function VisitorPassButton({ visitorId, visitorName }: { visitorId: string; visitorName?: string }) {
  const [open, setOpen]       = useState(false)
  const native = useIsNativeApp()
  const [pass, setPass]       = useState<PassData | null>(null)
  const [loading, setLoading] = useState(false)

  async function openPass() {
    setLoading(true)
    try {
      const res = await fetch(`/api/security/visitors/${visitorId}/pass`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Couldn’t make the pass')
      setPass(data)
      setOpen(true)
    } catch (e) {
      toast.error('Couldn’t open the pass', e instanceof Error ? e.message : 'Try again in a moment')
    } finally {
      setLoading(false)
    }
  }

  const status = pass?.visitor.pass_status ?? 'active'

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button
        variant="secondary"
        size="sm"
        className="max-md:h-11"
        leadingIcon={<QrCode />}
        aria-label={visitorName ? `Visitor pass for ${visitorName}` : 'Visitor pass'}
        title="Show the visitor’s QR pass for the gate"
        loading={loading}
        onClick={openPass}
      >
        Pass
      </Button>
      {pass && (
        <DialogContent title="Visitor pass" size="sm">
          <div className="flex flex-col items-center text-center">
            <p className="text-lg font-semibold text-text-primary">{pass.visitor.visitor_name}</p>
            {pass.visitor.host_name && <p className="text-sm text-text-secondary">Visiting {pass.visitor.host_name}</p>}
            {pass.visitor.purpose && (
              <p className="mt-0.5 text-[13px] text-text-tertiary">
                {pass.visitor.purpose.charAt(0).toUpperCase() + pass.visitor.purpose.slice(1).replace(/_/g, ' ')}
              </p>
            )}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={pass.qrDataUrl} alt={`QR pass for ${pass.visitor.visitor_name}`} className="my-5 size-48 rounded-lg border border-border-muted" />
            <StatusBadge status={status === 'used' ? 'inactive' : status === 'revoked' ? 'rejected' : 'active'} label={PASS_LABEL[status] ?? 'Valid'} />
            <p className="mt-3 text-[13px] text-text-tertiary">The guard scans this code once to log entry.</p>
          </div>
          {/* The phone app can't print; the guard scans the code on screen. */}
          {!native && (
            <DialogFooter>
              <Button variant="secondary" leadingIcon={<Printer />} onClick={() => window.print()}>Print pass</Button>
            </DialogFooter>
          )}
        </DialogContent>
      )}
    </Dialog>
  )
}
