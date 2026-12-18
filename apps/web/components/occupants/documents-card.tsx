'use client'

import { useRef, useState } from 'react'
import { ExternalLink, FileText, FolderOpen, MoreHorizontal, Trash2, Upload } from 'lucide-react'

import { formatDate } from '@/lib/format'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button, IconButton } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect } from '@/components/ui/input'
import { Alert } from '@/components/ui/alert'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useConfirm } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/toaster'

interface Document {
  id: string
  document_type: string
  file_name: string
  file_url: string
  file_size: number | null
  notes: string | null
  created_at: string
}

const DOC_TYPE_LABELS: Record<string, string> = {
  ghana_card:         'Ghana Card',
  passport:           'Passport',
  voters_id:          'Voter\'s ID',
  nhis:               'NHIS Card',
  tenancy_agreement:  'Tenancy Agreement',
  offer_letter:       'Offer Letter',
  photo:              'Photo',
  other:              'Other',
}

/** Labels for types saved by other flows too (e.g. the guest portal). */
export function docTypeLabel(type: string | null | undefined) {
  if (!type) return 'Document'
  const known: Record<string, string> = {
    ...DOC_TYPE_LABELS,
    tenancy_agreement: 'Tenancy agreement',
    offer_letter: 'Offer letter',
    admission_letter: 'Admission letter',
    student_id: 'Student ID card',
  }
  if (known[type]) return known[type]
  const words = type.replace(/[_-]+/g, ' ').trim()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function DocumentsCard({
  occupantId,
  initialDocs,
}: {
  occupantId: string
  initialDocs: Document[]
}) {
  const confirm = useConfirm()
  const fileRef = useRef<HTMLInputElement>(null)
  const [docs, setDocs]         = useState(initialDocs)
  const [open, setOpen]         = useState(false)
  const [uploading, setUploading] = useState(false)
  const [docType, setDocType]   = useState('ghana_card')
  const [notes, setNotes]       = useState('')
  const [file, setFile]         = useState<File | null>(null)
  const [error, setError]       = useState<string | null>(null)

  function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0] ?? null
    setError(null)
    const MAX = 10 * 1024 * 1024 // 10 MB
    if (f && f.size > MAX) { setError('File must be under 10 MB'); setFile(null); e.target.value = ''; return }
    setFile(f)
  }

  async function upload(e: React.FormEvent) {
    e.preventDefault()
    if (!file) { setError('Choose a file to upload'); return }

    setUploading(true)
    setError(null)
    try {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('document_type', docType)
      if (notes) fd.append('notes', notes)

      const res = await fetch(`/api/occupants/${occupantId}/documents`, {
        method: 'POST',
        body: fd,
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Upload failed')
      setDocs((prev) => [data, ...prev])
      setNotes('')
      setFile(null)
      if (fileRef.current) fileRef.current.value = ''
      setOpen(false)
      toast.success(`${docTypeLabel(docType)} uploaded`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  async function remove(doc: Document) {
    const ok = await confirm({
      title: `Delete ${docTypeLabel(doc.document_type).toLowerCase()}?`,
      description: 'The file is removed from this profile for good.',
      confirmLabel: 'Delete',
      tone: 'danger',
    })
    if (!ok) return
    await fetch(`/api/occupants/documents/${doc.id}`, { method: 'DELETE' })
    setDocs((prev) => prev.filter((d) => d.id !== doc.id))
    toast.success('Document deleted')
  }

  const uploadButton = (
    <Button variant="secondary" size="sm" leadingIcon={<Upload />} onClick={() => setOpen(true)}>
      Upload
    </Button>
  )

  return (
    <Card>
      <CardHeader actions={docs.length > 0 ? uploadButton : undefined}>
        <CardTitle>Documents</CardTitle>
        {docs.length > 0 && <CardDescription>IDs, letters and agreements on file</CardDescription>}
      </CardHeader>
      <CardContent flush={docs.length > 0} className={docs.length ? 'pb-1' : undefined}>
        {docs.length === 0 ? (
          <EmptyState
            size="sm"
            icon={<FolderOpen />}
            title="No documents yet"
            description="Keep a copy of their ID card and tenancy agreement here."
            action={uploadButton}
          />
        ) : (
          <ul role="list" className="divide-y divide-border-muted border-t border-border-muted">
            {docs.map((doc) => (
              <li key={doc.id} className="flex min-h-14 items-center gap-3 px-4 py-2.5 sm:px-5">
                <FileText className="size-5 shrink-0 text-text-tertiary" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-text-primary">{docTypeLabel(doc.document_type)}</p>
                  <p className="truncate text-[13px] text-text-tertiary">
                    {[doc.file_name, doc.file_size ? formatBytes(doc.file_size) : null, formatDate(doc.created_at), doc.notes].filter(Boolean).join(' · ')}
                  </p>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <IconButton size="sm" label={`Actions for ${docTypeLabel(doc.document_type)}`} icon={<MoreHorizontal />} />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {doc.file_url && (
                      <DropdownMenuItem asChild>
                        <a href={doc.file_url} target="_blank" rel="noopener noreferrer"><ExternalLink />Open file</a>
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem tone="danger" icon={<Trash2 />} onSelect={() => remove(doc)}>
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            ))}
          </ul>
        )}
      </CardContent>

      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setError(null) }}>
        <DialogContent title="Upload a document" description="PDF, JPG or PNG, up to 10 MB.">
          <form id="doc-upload" onSubmit={upload} className="flex flex-col gap-4">
            <Field label="Document">
              <NativeSelect value={docType} onChange={(e) => setDocType(e.target.value)}>
                {Object.entries(DOC_TYPE_LABELS).map(([v]) => (
                  <option key={v} value={v}>{docTypeLabel(v)}</option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="File">
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp,.heic"
                onChange={pick}
                className="block w-full text-sm text-text-secondary file:mr-3 file:h-9 file:cursor-pointer file:rounded-md file:border file:border-border-input file:bg-surface file:px-3 file:text-sm file:font-medium file:text-text-primary hover:file:bg-surface-raised"
              />
            </Field>
            <Field label="Note" optional>
              <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Front and back" />
            </Field>
            {error && <Alert tone="danger">{error}</Alert>}
          </form>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" form="doc-upload" loading={uploading} leadingIcon={<Upload />}>Upload</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
