/**
 * Signed document links: a PDF address that works without a session.
 *
 * Why: the Beddilo phone app can't show a PDF inside itself, so it hands
 * documents to the phone's browser (Safari, Chrome), which isn't signed in.
 * Guests on the public portal aren't signed in either. A link is made only
 * where the person has already been allowed to see the document (a page or
 * API that checked them), names one exact address, and expires.
 *
 * Web Crypto only, so the same code runs in middleware and in routes.
 */
import type { NextRequest } from 'next/server'

/** Document addresses a signed link may open. Anything else is refused. */
const DOCUMENT_PATHS = [
  /^\/api\/bookings\/[0-9a-f-]{36}\/invoice$/,
  /^\/api\/bookings\/[0-9a-f-]{36}\/lease$/,
  /^\/api\/bookings\/group\/[0-9a-f-]{36}\/invoice$/,
  /^\/api\/invoices\/[0-9a-f-]{36}\/pdf$/,
  /^\/api\/occupant\/invoices\/[0-9a-f-]{36}\/pdf$/,
  /^\/api\/payroll\/[0-9a-f-]{36}\/payslip$/,
  // A CSV export made in the browser, carried inside the link itself.
  /^\/api\/documents\/file$/,
]

export function isDocumentPath(pathname: string): boolean {
  return DOCUMENT_PATHS.some((re) => re.test(pathname))
}

export interface DocumentLink {
  /** The one address this link opens. */
  path: string
  tenantId: string
  /** Set for a resident's own invoice. */
  occupantId?: string
  /** Unix seconds. */
  exp: number
  /** For /api/documents/file: the file itself (gzip, base64url). */
  file?: { name: string; type: string; data: string }
}

const DAY = 24 * 60 * 60
const enc = new TextEncoder()

function secret(): string {
  const s = process.env.DOCUMENT_LINK_SECRET ?? process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!s) throw new Error('No secret for document links (DOCUMENT_LINK_SECRET or SUPABASE_SERVICE_ROLE_KEY)')
  return s
}

function b64url(bytes: Uint8Array): string {
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromB64url(s: string): string {
  const pad = s.length % 4 ? '='.repeat(4 - (s.length % 4)) : ''
  return atob(s.replace(/-/g, '+').replace(/_/g, '/') + pad)
}

async function sign(data: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(`beddilo-document-link:${secret()}`),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  return b64url(new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(data))))
}

function sameString(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

/**
 * The document's address with its signed token, e.g.
 * `/api/bookings/<id>/invoice?t=…`. Relative: the caller decides the host.
 */
export async function signedDocumentPath(
  path: string,
  tenantId: string,
  opts: { occupantId?: string; ttlSeconds?: number; file?: DocumentLink['file'] } = {},
): Promise<string> {
  if (!isDocumentPath(path)) throw new Error(`Not a document path: ${path}`)
  const link: DocumentLink = {
    path,
    tenantId,
    ...(opts.occupantId ? { occupantId: opts.occupantId } : {}),
    ...(opts.file ? { file: opts.file } : {}),
    exp: Math.floor(Date.now() / 1000) + (opts.ttlSeconds ?? DAY),
  }
  const body = b64url(enc.encode(JSON.stringify(link)))
  return `${path}?t=${body}.${await sign(body)}`
}

/** The link a token stands for, if it is genuine, unexpired and for this path. */
export async function verifyDocumentToken(token: string, pathname: string): Promise<DocumentLink | null> {
  const [body, sig] = token.split('.')
  if (!body || !sig) return null
  try {
    if (!sameString(await sign(body), sig)) return null
    const link = JSON.parse(fromB64url(body)) as DocumentLink
    if (link.path !== pathname || !isDocumentPath(pathname)) return null
    if (typeof link.exp !== 'number' || link.exp < Math.floor(Date.now() / 1000)) return null
    if (typeof link.tenantId !== 'string' || !link.tenantId) return null
    return link
  } catch {
    return null
  }
}

/** The signed link on this request, if there is a valid one. */
export async function documentLinkFromRequest(req: NextRequest | Request): Promise<DocumentLink | null> {
  const url = new URL(req.url)
  const token = url.searchParams.get('t')
  if (!token) return null
  return verifyDocumentToken(token, url.pathname)
}
