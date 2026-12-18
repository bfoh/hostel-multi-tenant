'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2 } from 'lucide-react'

import { useConfirm } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/toaster'
import { RowMenu } from '@/components/accounting/row-menu'

export function DeleteReportButton({ id, name }: { id: string; name: string }) {
  const router = useRouter()
  const confirm = useConfirm()
  const [busy, setBusy] = useState(false)

  async function remove() {
    const ok = await confirm({
      title: `Delete “${name}”?`,
      description: 'Only the saved report goes. Your books are not affected.',
      confirmLabel: 'Delete report',
      tone: 'danger',
    })
    if (!ok) return
    setBusy(true)
    try {
      const res = await fetch(`/api/accounting/reports/${id}`, { method: 'DELETE' })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        toast.error('Couldn’t delete the report', data.error ?? `Error ${res.status}`)
        return
      }
      toast.success('Report deleted')
      router.refresh()
    } finally {
      setBusy(false)
    }
  }

  return (
    <RowMenu
      label={`Actions for ${name}`}
      busy={busy}
      items={[{ label: 'Delete report…', icon: <Trash2 />, tone: 'danger', onSelect: remove }]}
    />
  )
}
