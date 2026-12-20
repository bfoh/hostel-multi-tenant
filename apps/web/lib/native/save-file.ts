import { DOCUMENT_ORIGIN, isNativeApp } from '@/lib/native/document-origin'

export type SavedFileType = 'text/csv' | 'text/plain' | 'image/png' | 'image/svg+xml'

function typeOf(filename: string, content: string | Blob): SavedFileType {
  if (/\.png$/i.test(filename) || (content instanceof Blob && content.type === 'image/png')) return 'image/png'
  if (/\.svg$/i.test(filename) || (content instanceof Blob && content.type.startsWith('image/svg'))) return 'image/svg+xml'
  if (/\.txt$/i.test(filename)) return 'text/plain'
  return 'text/csv'
}

function base64Of(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}

/**
 * Saves a file: a CSV export, a QR code image.
 * In a browser: the usual download. In the phone apps, which ignore
 * downloads: the file goes to the server, comes back as a signed link, and
 * the app hands that link to the phone's browser, which saves or shares it.
 */
export async function saveFile(filename: string, content: string | Blob, type: SavedFileType = typeOf(filename, content)): Promise<void> {
  const name = type === 'text/csv' && !/\.csv$/i.test(filename) ? `${filename}.csv` : filename

  if (!isNativeApp()) {
    const blob = typeof content === 'string'
      ? new Blob([content], { type: type.startsWith('text/') ? `${type};charset=utf-8` : type })
      : content
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = name
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    return
  }

  const binary = type.startsWith('image/png')
  const payload = typeof content === 'string'
    ? content
    : binary
      ? base64Of(new Uint8Array(await content.arrayBuffer()))
      : await content.text()

  const res = await fetch('/api/documents/file', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: name, content: payload, type, encoding: binary ? 'base64' : 'utf8' }),
  })
  const data = await res.json().catch(() => null)
  if (!res.ok || typeof data?.path !== 'string') {
    throw new Error(typeof data?.error === 'string' ? data.error : 'The file couldn’t be prepared. Try again.')
  }
  // An address outside the app's own: both apps open it in the phone's browser.
  window.location.href = `${DOCUMENT_ORIGIN}${data.path}`
}

/** Saves the file at an address (an API route or a data: URL). */
export async function saveFileFrom(url: string, filename: string): Promise<void> {
  const res = await fetch(url)
  if (!res.ok) throw new Error('The file couldn’t be downloaded. Try again.')
  await saveFile(filename, await res.blob())
}
