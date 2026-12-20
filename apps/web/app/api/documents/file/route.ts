import { NextResponse, type NextRequest } from 'next/server'
import { gzipSync, gunzipSync } from 'node:zlib'
import { headers } from 'next/headers'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { documentLinkFromRequest, signedDocumentPath } from '@/lib/documents/link'
import { invalidRequest } from '@/lib/api/invalid'

/**
 * Files made in the browser (CSV exports) for the phone apps, which can't
 * save a file themselves. POST (signed in): the file goes into a signed,
 * ten-minute link. GET with that link: the file, as a download, in the
 * phone's browser. Nothing is stored.
 */

const MAX_CHARS = 2_000_000
const MAX_LINK = 400_000

const TYPES = ['text/csv', 'text/plain', 'image/png', 'image/svg+xml'] as const

const body = z.object({
  filename: z.string().trim().min(1).max(120),
  content: z.string().max(MAX_CHARS),
  type: z.enum(TYPES).default('text/csv'),
  /** Images arrive as base64; text as it is. */
  encoding: z.enum(['utf8', 'base64']).default('utf8'),
})

function safeName(name: string): string {
  return name.replace(/[^\w.\- ]+/g, '_').slice(0, 120) || 'export.csv'
}

export async function POST(req: NextRequest) {
  const tenantId = (await headers()).get('x-tenant-id')
  const { data: { user } } = await (await createClient()).auth.getUser()
  if (!user || !tenantId) return NextResponse.json({ error: 'Please sign in again.' }, { status: 401 })

  const parsed = body.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return invalidRequest(parsed.error)

  const { filename, content, type, encoding } = parsed.data
  const data = gzipSync(Buffer.from(content, encoding)).toString('base64url')
  const path = await signedDocumentPath('/api/documents/file', tenantId, {
    ttlSeconds: 600,
    file: { name: safeName(filename), type, data },
  })
  if (path.length > MAX_LINK) {
    return NextResponse.json(
      { error: 'This export is too big for the phone app. Pick a shorter date range, or export it on a computer.' },
      { status: 413 },
    )
  }
  return NextResponse.json({ path })
}

export async function GET(req: NextRequest) {
  const link = await documentLinkFromRequest(req)
  if (!link?.file) {
    return NextResponse.json({ error: 'This link isn’t valid or has expired. Export the file again from Beddilo.' }, { status: 401 })
  }
  const bytes = gunzipSync(Buffer.from(link.file.data, 'base64url'))
  // A byte-order mark so Excel reads the cedi sign and accents correctly.
  const bom = link.file.type === 'text/csv' ? Buffer.from([0xef, 0xbb, 0xbf]) : Buffer.alloc(0)
  return new NextResponse(new Uint8Array(Buffer.concat([bom, bytes])), {
    headers: {
      'Content-Type': link.file.type.startsWith('text/') ? `${link.file.type}; charset=utf-8` : link.file.type,
      'Content-Disposition': `attachment; filename="${safeName(link.file.name)}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
  })
}
