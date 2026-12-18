'use client'

import { useState } from 'react'
import { Key, RefreshCw, Trash2, Eye, EyeOff, Copy, Check } from 'lucide-react'
import { Button, IconButton } from '@/components/ui/button'
import { Alert } from '@/components/ui/feedback'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/toaster'

interface Props {
  initialKey: string | null
}

export function ApiKeyPanel({ initialKey }: Props) {
  const confirm = useConfirm()
  const [apiKey,    setApiKey]    = useState(initialKey)
  const [visible,   setVisible]   = useState(false)
  const [loading,   setLoading]   = useState(false)
  const [copied,    setCopied]    = useState(false)
  const [error,     setError]     = useState('')

  async function generate() {
    if (apiKey && !(await confirm({
      title: 'Make a new key?',
      description: 'The current key stops working straight away. Anything using it will break until you paste in the new one.',
      confirmLabel: 'Make a new key',
      tone: 'danger',
    }))) return
    setLoading(true); setError('')
    try {
      const res  = await fetch('/api/settings/api-key', { method: 'POST' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed')
      setApiKey(data.key)
      setVisible(true)
    } catch (e: any) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  async function revoke() {
    if (!(await confirm({
      title: 'Revoke the API key?',
      description: 'Everything using it stops working immediately.',
      confirmLabel: 'Revoke key',
      tone: 'danger',
    }))) return
    setLoading(true); setError('')
    try {
      const res = await fetch('/api/settings/api-key', { method: 'DELETE' })
      if (!res.ok) throw new Error('Failed to revoke')
      setApiKey(null)
      setVisible(false)
    } catch (e: any) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  async function copy() {
    if (!apiKey) return
    try {
      await navigator.clipboard.writeText(apiKey)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error('Couldn’t copy', 'Show the key and copy it by hand.')
    }
  }

  const masked = apiKey ? apiKey.slice(0, 14) + '•'.repeat(Math.max(0, apiKey.length - 14)) : null

  return (
    <div className="flex flex-col gap-4">
      {error && <Alert tone="danger">{error}</Alert>}

      {apiKey ? (
        <>
          <div className="flex items-center gap-2 rounded-md border border-border bg-surface-raised py-1 pl-3 pr-1">
            <Key className="size-4 shrink-0 text-text-tertiary" aria-hidden="true" />
            <code className="min-w-0 flex-1 truncate font-mono text-[13px] text-text-primary">
              {visible ? apiKey : masked}
            </code>
            <IconButton size="sm" label={visible ? 'Hide key' : 'Show key'} icon={visible ? <EyeOff /> : <Eye />} onClick={() => setVisible((v) => !v)} />
            <IconButton size="sm" label={copied ? 'Copied' : 'Copy key'} icon={copied ? <Check className="text-success" /> : <Copy />} onClick={copy} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" leadingIcon={<RefreshCw />} loading={loading} onClick={generate}>
              Make a new key
            </Button>
            <Button size="sm" variant="danger-ghost" leadingIcon={<Trash2 />} disabled={loading} onClick={revoke}>
              Revoke
            </Button>
          </div>
        </>
      ) : (
        <div className="flex flex-col items-start gap-3">
          <p className="text-sm text-text-secondary">No key yet.</p>
          <Button leadingIcon={<Key />} loading={loading} onClick={generate}>Generate API key</Button>
        </div>
      )}

      <p className="text-[13px] leading-5 text-text-secondary">
        Send it in the <code className="font-mono text-text-secondary">X-Api-Key</code> header on requests to the public API.
        Keep it secret, like a password, and make a new one straight away if it leaks.
      </p>
    </div>
  )
}
