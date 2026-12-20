'use client'

import { useEffect, useState } from 'react'
import { Download, Printer } from 'lucide-react'
import QRCode from 'qrcode'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/feedback'
import { CopyField } from '@/components/settings/copy-field'
import { GuideSteps } from '@/components/settings/settings-guide'
import { saveFileFrom } from '@/lib/native/save-file'
import { toast } from '@/components/ui/toaster'
import { useIsNativeApp } from '@/components/documents/document-link'

interface Props {
  checkinUrl: string
  hostelName: string
  logoUrl?: string | null
  primaryColor?: string | null
  contactPhone?: string | null
}

export function SelfCheckinQR({
  checkinUrl,
  hostelName,
  logoUrl,
  primaryColor,
  contactPhone,
}: Props) {
  const [dataUrl, setDataUrl] = useState<string>('')
  const native = useIsNativeApp()

  useEffect(() => {
    QRCode.toDataURL(checkinUrl, { width: 800, margin: 2, errorCorrectionLevel: 'H' })
      .then(setDataUrl)
      .catch(() => setDataUrl(''))
  }, [checkinUrl])

  function downloadPng() {
    if (!dataUrl) return
    saveFileFrom(dataUrl, `self-checkin-qr-${hostelName.replace(/\s+/g, '-').toLowerCase()}.png`).catch((e) =>
      toast.error('Download failed', e instanceof Error ? e.message : 'Try again in a moment.'),
    )
  }

  function printPoster() {
    const w = window.open('', '_blank', 'width=900,height=1200')
    if (!w) return
    const color = primaryColor ?? '#173B42'
    w.document.write(`<!doctype html>
<html>
<head>
<title>Self Check-in — ${hostelName}</title>
<style>
  @page { size: A4; margin: 1cm; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, system-ui, sans-serif; margin: 0; color: #111; }
  .poster { padding: 2rem; text-align: center; }
  .brand { display: flex; align-items: center; justify-content: center; gap: 1rem; margin-bottom: 1.5rem; }
  .brand img { width: 64px; height: 64px; border-radius: 50%; object-fit: cover; }
  .brand-fallback { width: 64px; height: 64px; border-radius: 50%; background: ${color}; }
  h1 { font-size: 2rem; margin: 0; color: #111; }
  h2 { font-size: 1.5rem; margin: 0.5rem 0 2rem 0; color: ${color}; font-weight: 600; }
  .qr { display: inline-block; padding: 1rem; background: #fff; border: 2px solid ${color}; border-radius: 1rem; }
  .qr img { display: block; width: 480px; height: 480px; }
  .scan-hint { font-size: 1.5rem; margin-top: 2rem; font-weight: 700; color: #111; }
  ol { text-align: left; max-width: 480px; margin: 1.5rem auto; font-size: 1rem; color: #333; line-height: 1.6; }
  .url { font-family: monospace; font-size: 0.9rem; margin-top: 2rem; color: #555; word-break: break-all; }
  .contact { margin-top: 1.5rem; font-size: 1rem; color: #444; }
</style>
</head>
<body>
  <div class="poster">
    <div class="brand">
      ${logoUrl
        ? `<img src="${logoUrl}" alt="" />`
        : `<div class="brand-fallback"></div>`}
      <h1>${escapeHtml(hostelName)}</h1>
    </div>
    <h2>Self Check-in</h2>
    <div class="qr">
      <img src="${dataUrl}" alt="Self check-in QR code" />
    </div>
    <p class="scan-hint">Scan to check in</p>
    <ol>
      <li>Open your phone camera and scan the QR code above</li>
      <li>Fill in your details and select a room</li>
      <li>Capture both sides of your Ghana Card</li>
      <li>Pay online and show the booking code to staff</li>
    </ol>
    ${contactPhone ? `<p class="contact">Need help? Call <strong>${escapeHtml(contactPhone)}</strong></p>` : ''}
    <p class="url">${escapeHtml(checkinUrl)}</p>
  </div>
  <script>window.onload = () => window.print();</script>
</body>
</html>`)
    w.document.close()
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
      <Card>
        <CardContent className="flex flex-col items-center gap-4">
          <div className="w-full max-w-[280px] rounded-md border border-border bg-white p-3">
            {dataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={dataUrl} alt="Self check-in QR code" className="block aspect-square w-full" />
            ) : (
              <Skeleton className="aspect-square w-full" />
            )}
          </div>
          <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
            {/* The phone app can't print; the PNG can be printed from the phone's photos. */}
            {!native && <Button leadingIcon={<Printer />} onClick={printPoster} disabled={!dataUrl}>Print poster</Button>}
            <Button variant="secondary" leadingIcon={<Download />} onClick={downloadPng} disabled={!dataUrl}>Download PNG</Button>
          </div>
        </CardContent>
      </Card>

      <div className="flex min-w-0 flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle as="h2">Check-in link</CardTitle>
            <CardDescription>Anyone with this link or QR code can send you a check-in request.</CardDescription>
          </CardHeader>
          <CardContent>
            <CopyField value={checkinUrl} label="Copy link" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle as="h2">What guests do</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-text-secondary">
            <GuideSteps
              steps={[
                'Scan the QR code at the front desk.',
                'Enter their name, phone and school, and pick a room.',
                'Photograph both sides of their Ghana Card.',
                'Pay online with card or mobile money.',
                <>The booking appears in <span className="font-medium text-text-primary">Bookings → Self check-ins</span>, waiting for you.</>,
                'Staff check the Ghana Card and confirm the booking.',
              ]}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function escapeHtml(s: string) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}
