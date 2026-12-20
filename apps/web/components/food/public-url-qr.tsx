'use client'

import { useState } from 'react'
import { Check, Copy, Download } from 'lucide-react'

import { Button, IconButton } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { SaveFileLink } from '@/components/documents/save-file-link'

/**
 * QR data URL is generated server-side (in the page) and passed in as a prop.
 * Avoids pulling the `qrcode` lib into the client bundle, which had been
 * blowing up at hydration on /food/menu and breaking every button on the page.
 */
export function PublicUrlQR({ url, qrDataUrl, hostelName }: {
  url:        string
  qrDataUrl:  string | null
  hostelName: string
}) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {}
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">Ordering link</CardTitle>
        <CardDescription>Print the code for tables and the counter, or share the link.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col items-center gap-4">
        <div className="rounded-lg border border-border bg-white p-2">
          {qrDataUrl
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={qrDataUrl} alt={`QR code to order at ${hostelName}`} className="size-40" />
            : <div className="flex size-40 items-center justify-center px-4 text-center text-[13px] text-text-tertiary">QR code unavailable</div>}
        </div>
        <div className="flex w-full items-center gap-1 rounded-md border border-border bg-surface-sunken py-1 pl-3 pr-1">
          <span className="min-w-0 flex-1 truncate text-[13px] text-text-secondary" title={url}>{url.replace(/^https?:\/\//, '')}</span>
          <IconButton
            label={copied ? 'Link copied' : 'Copy link'}
            icon={copied ? <Check /> : <Copy />}
            size="sm"
            className="max-md:size-11"
            onClick={copy}
          />
        </div>
        {qrDataUrl && (
          <Button variant="secondary" block leadingIcon={<Download />} asChild>
            <SaveFileLink href={qrDataUrl} filename={`order-qr-${hostelName.replace(/\s+/g, '-').toLowerCase()}.png`}>Download QR code</SaveFileLink>
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
