'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2 } from 'lucide-react'
import { RowMenu } from '@/components/accounting/row-menu'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/toaster'

export function DeleteRecurringButton({
  id, kind, name,
}: {
  id:   string
  kind: 'bills' | 'journals'
  name: string
}) {
  const router = useRouter()
  const confirm = useConfirm()
  const [busy, setBusy] = useState(false)

  async function remove() {
    const ok = await confirm({
      title: 'Delete this template?',
      description: `“${name}” stops repeating. Bills and entries it already created are kept.`,
      confirmLabel: 'Delete template',
      tone: 'danger',
    })
    if (!ok) return
    setBusy(true)
    try {
      const res = await fetch(`/api/accounting/recurring/${kind}/${id}`, { method: 'DELETE' })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        toast.error('Couldn’t delete the template', data.error ?? `Failed (${res.status})`)
        return
      }
      toast.success('Template deleted')
      router.refresh()
    } finally {
      setBusy(false)
    }
  }

  return (
    <RowMenu
      label={`Actions for ${name}`}
      busy={busy}
      items={[{ label: 'Delete template…', icon: <Trash2 />, tone: 'danger', onSelect: remove }]}
    />
  )
}
