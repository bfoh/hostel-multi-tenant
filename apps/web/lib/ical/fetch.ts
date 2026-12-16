import https from 'node:https'
import dns from 'node:dns'
import net from 'node:net'
import { ICalError } from '@/lib/ical/parse'

/**
 * Fetches a calendar link an owner pasted. The link is someone else's
 * server, so the fetch is fenced in: HTTPS only, no addresses on private
 * or internal networks (checked on the address actually connected to, so
 * a DNS answer can't be swapped after the check), 10 seconds, 2 MB, and at
 * most 3 redirects, each checked again.
 */

export const FETCH_TIMEOUT_MS = 10_000
export const MAX_BYTES = 2 * 1024 * 1024
const MAX_REDIRECTS = 3

/** Whether an IP address is on a private, local or otherwise internal network. */
export function isPrivateAddress(address: string): boolean {
  const v = net.isIP(address)
  if (v === 4) {
    const [a, b] = address.split('.').map(Number)
    return (
      a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||   // carrier-grade NAT
      (a === 169 && b === 254) ||             // link-local, cloud metadata
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0) ||
      (a === 198 && (b === 18 || b === 19))
    )
  }
  if (v === 6) {
    const x = address.toLowerCase()
    if (x === '::' || x === '::1') return true
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(x)
    if (mapped) return isPrivateAddress(mapped[1])
    return /^(fc|fd|fe8|fe9|fea|feb|ff)/.test(x) || x.startsWith('64:ff9b:') || x.startsWith('2001:db8')
  }
  return true
}

/** Why a pasted link can't be used, or null when it can. */
export function checkCalendarUrl(raw: string): string | null {
  let url: URL
  try {
    url = new URL(raw.trim())
  } catch {
    return 'That isn’t a web link. Copy the full iCal link, starting with https://.'
  }
  if (url.protocol === 'webcal:') return null
  if (url.protocol !== 'https:') return 'Use the https:// link. Calendar links that aren’t secure aren’t accepted.'
  if (url.username || url.password) return 'Use the link without a username or password in it.'
  const host = url.hostname.replace(/^\[|\]$/g, '')
  if (net.isIP(host) || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal') || !host.includes('.')) {
    return 'Use the calendar link from the other site, with its normal web address.'
  }
  if (url.port && url.port !== '443') return 'Use the calendar link from the other site, with its normal web address.'
  return null
}

/** webcal:// is the same link over https. */
export function normaliseCalendarUrl(raw: string): string {
  const url = new URL(raw.trim())
  if (url.protocol === 'webcal:') return `https://${url.host}${url.pathname}${url.search}`
  return url.toString()
}

type Lookup = NonNullable<https.RequestOptions['lookup']>

/** dns.lookup that refuses private addresses, for the connection itself. */
const safeLookup: Lookup = (hostname, options, callback) => {
  dns.lookup(hostname, { ...(options as dns.LookupOptions), all: true }, (err, addresses) => {
    if (err) return (callback as any)(err)
    const list = (addresses as unknown as dns.LookupAddress[]) ?? []
    const ok = list.filter((a) => !isPrivateAddress(a.address))
    if (ok.length === 0 || ok.length !== list.length) {
      return (callback as any)(Object.assign(new Error('blocked address'), { code: 'EBLOCKED' }))
    }
    if ((options as dns.LookupOptions).all) return (callback as any)(null, ok)
    return (callback as any)(null, ok[0].address, ok[0].family)
  })
}

function getOnce(url: string): Promise<{ status: number; location?: string; body?: string }> {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      {
        lookup: safeLookup,
        timeout: FETCH_TIMEOUT_MS,
        headers: {
          'User-Agent': 'Beddilo-Calendar-Sync/1.0 (+https://gh-hostels.com/developers/connect)',
          Accept: 'text/calendar, text/plain;q=0.9, */*;q=0.1',
          'Accept-Encoding': 'identity',
        },
      },
      (res) => {
        const status = res.statusCode ?? 0
        if (status >= 300 && status < 400) {
          res.resume()
          return resolve({ status, location: res.headers.location })
        }
        if (status !== 200) {
          res.resume()
          return resolve({ status })
        }
        const chunks: Buffer[] = []
        let size = 0
        res.on('data', (chunk: Buffer) => {
          size += chunk.length
          if (size > MAX_BYTES) {
            req.destroy(new ICalError('This calendar is too large (over 2 MB).'))
            return
          }
          chunks.push(chunk)
        })
        res.on('end', () => resolve({ status, body: Buffer.concat(chunks).toString('utf8') }))
        res.on('error', reject)
      },
    )
    req.on('timeout', () => req.destroy(new ICalError('The other site took too long to answer. Beddilo will try again.')))
    req.on('error', reject)
  })
}

/** The calendar text at a link, or an ICalError with a message for the owner. */
export async function fetchCalendar(rawUrl: string): Promise<string> {
  const problem = checkCalendarUrl(rawUrl)
  if (problem) throw new ICalError(problem)
  let url = normaliseCalendarUrl(rawUrl)

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    let res: Awaited<ReturnType<typeof getOnce>>
    try {
      res = await getOnce(url)
    } catch (err) {
      if (err instanceof ICalError) throw err
      const code = (err as { code?: string }).code
      if (code === 'EBLOCKED') throw new ICalError('This link points to a private network address, so Beddilo can’t use it.')
      if (code === 'ENOTFOUND') throw new ICalError('That web address doesn’t exist. Check the link.')
      throw new ICalError('Couldn’t reach the other site. Beddilo will try again.')
    }
    if (res.location) {
      const next = new URL(res.location, url).toString()
      const problemNext = checkCalendarUrl(next)
      if (problemNext) throw new ICalError('The link redirects somewhere Beddilo can’t follow.')
      url = next
      continue
    }
    if (res.status === 404 || res.status === 410) throw new ICalError('The other site says this calendar doesn’t exist (it may have been reset). Copy the link again.')
    if (res.status === 401 || res.status === 403) throw new ICalError('The other site refused access to this calendar. Copy the link again.')
    if (res.status !== 200 || res.body === undefined) throw new ICalError(`The other site answered with an error (${res.status}). Beddilo will try again.`)
    return res.body
  }
  throw new ICalError('The link redirects too many times.')
}
