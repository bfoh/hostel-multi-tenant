/**
 * Transactional email via Brevo (https://www.brevo.com).
 * Gracefully no-ops when BREVO_API_KEY is absent (local dev without email).
 */

const BREVO_API = 'https://api.brevo.com/v3/smtp/email'

interface SendParams {
  to: string | string[]
  subject: string
  html: string
  /** Plain-text version. Made from the HTML when left out. */
  text?: string
  replyTo?: string
  senderName?: string
  /** Files to attach: name with extension, content as base64. */
  attachments?: { name: string; content: string }[]
}

/**
 * Returns `{ ok: true }` on accept, `{ ok: false, error }` on any failure
 * (missing key, network error, Brevo rejection). Errors are also logged
 * to console so they show up in the Vercel function log.
 *
 * Most callers can fire-and-forget by ignoring the result, but invite /
 * credential routes should check `ok` so they don't lie to the dashboard
 * about delivery.
 */
export async function sendEmail(params: SendParams): Promise<{ ok: boolean; error?: string }> {
  const apiKey = process.env.BREVO_API_KEY
  if (!apiKey) {
    console.warn('[email] BREVO_API_KEY missing — email skipped:', params.subject)
    return { ok: false, error: 'BREVO_API_KEY missing' }
  }

  // Verified sender on the platform's sending domain. BREVO_FROM_EMAIL is
  // preferred; RESEND_FROM_EMAIL is honoured as a fallback during migration.
  const address =
    process.env.BREVO_FROM_EMAIL ??
    process.env.RESEND_FROM_EMAIL ??
    'no-reply@updates.gh-hostels.com'

  // Display name is the tenant's property — recipients see the property, not
  // the platform. The sending domain stays the verified platform domain.
  const senderName = params.senderName ?? 'Property Notifications'

  const recipients = (Array.isArray(params.to) ? params.to : [params.to]).map((email) => ({
    email,
  }))

  try {
    const res = await fetch(BREVO_API, {
      method: 'POST',
      headers: {
        'api-key': apiKey,
        'Content-Type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify({
        sender: { name: senderName, email: address },
        to: recipients,
        subject: params.subject,
        htmlContent: params.html,
        // A plain-text part next to the HTML is one of the simplest signals
        // mail providers use to tell real mail from spam.
        textContent: params.text ?? htmlToText(params.html),
        ...(params.replyTo ? { replyTo: { email: params.replyTo } } : {}),
        ...(params.attachments?.length ? { attachment: params.attachments } : {}),
      }),
    })
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      console.error('[email] Brevo rejected:', res.status, text)
      return { ok: false, error: `Brevo ${res.status}: ${text || 'unknown error'}` }
    }
    return { ok: true }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error('[email] network error:', msg)
    return { ok: false, error: msg }
  }
}

/** Readable plain text from one of our HTML emails. */
export function htmlToText(html: string): string {
  return html
    .replace(/<head[\s\S]*?<\/head>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<div class="preheader"[\s\S]*?<\/div>/gi, '')
    .replace(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, (_m, href: string, label: string) => {
      const text = label.replace(/<[^>]+>/g, '').trim()
      if (!text || text === href || href.startsWith('mailto:') || href.startsWith('tel:')) return text || href
      return `${text} (${href})`
    })
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|tr|h[1-6]|li|table)>/gi, '\n')
    .replace(/<\/td>/gi, '  ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&middot;/g, '·')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/* ── Design system ──────────────────────────────────────────────────────────
 * Email clients are 2005-era browsers: tables for layout, inline styles,
 * no flexbox, no web fonts in Gmail. Everything below sticks to that.
 */

const FONT = `'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif`
const INK = '#1C1917'
const BODY = '#44403C'
const MUTED = '#78716C'
const FAINT = '#A8A29E'
const LINE = '#ECE9E4'
const PANEL = '#FAF9F7'
const PAGE = '#F4F2EE'

/** Escape text that came from people (names, notes) before it goes in HTML. */
export function esc(s: string | null | undefined): string {
  return String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;')
}

function hexToRgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return null
  const h = m[1].length === 3 ? m[1].split('').map((c) => c + c).join('') : m[1]
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number]
}

/** A brand colour we can safely use; owners sometimes save odd values. */
function brand(color: string | null | undefined): string {
  return color && hexToRgb(color) ? color : '#173B42'
}

/** White or ink text, whichever reads better on this background. */
function textOn(bg: string): string {
  const rgb = hexToRgb(bg)
  if (!rgb) return '#FFFFFF'
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
  return lum > 0.45 ? INK : '#FFFFFF'
}

/** The brand colour for text on white: darkened when it is too light to read. */
function accentText(color: string): string {
  return textOn(color) === INK ? INK : color
}

function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  return ((words[0]?.[0] ?? '') + (words[1]?.[0] ?? '')).toUpperCase() || 'B'
}

interface LayoutOptions {
  /** Inbox preview line shown next to the subject. */
  preheader?: string
  /** Why this person got the email; shown in the footer. */
  reason?: string
  /** Contact details for the footer. */
  contactPhone?: string | null
  contactEmail?: string | null
  /** Platform email from Beddilo itself (not from a property). */
  platform?: boolean
}

export function baseTemplate(
  hostelName: string,
  primaryColor: string,
  content: string,
  logoUrl?: string | null,
  options: LayoutOptions = {},
) {
  const color = brand(primaryColor)
  const name = esc(hostelName)
  const { preheader, reason, contactPhone, contactEmail, platform } = options

  const mark = logoUrl
    ? `<img src="${esc(logoUrl)}" alt="" width="44" height="44"
            style="display:block;width:44px;height:44px;border-radius:12px;border:1px solid ${LINE};object-fit:contain;background:#ffffff;" />`
    : `<table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse;"><tr>
         <td width="44" height="44" align="center" valign="middle"
             style="width:44px;height:44px;border-radius:12px;background:${color};color:${textOn(color)};font:700 16px ${FONT};letter-spacing:0.02em;">
           ${esc(initials(hostelName))}
         </td></tr></table>`

  const contacts = [
    contactPhone ? `<a href="tel:${esc(contactPhone.replace(/\s+/g, ''))}" style="color:${MUTED};text-decoration:none;">${esc(contactPhone)}</a>` : '',
    contactEmail ? `<a href="mailto:${esc(contactEmail)}" style="color:${MUTED};text-decoration:none;">${esc(contactEmail)}</a>` : '',
  ].filter(Boolean).join('&nbsp;&nbsp;·&nbsp;&nbsp;')

  const footerReason = reason
    ?? (platform
      ? 'You are receiving this email because of your Beddilo account.'
      : `You are receiving this email because of your booking or account with ${name}.`)

  const poweredBy = platform
    ? `Beddilo · Accra, Ghana · <a href="https://beddilo.com" style="color:${FAINT};text-decoration:underline;">beddilo.com</a>`
    : `Sent by ${name} with <a href="https://beddilo.com" style="color:${FAINT};text-decoration:underline;">Beddilo</a>`

  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="x-apple-disable-message-reformatting" />
  <meta name="color-scheme" content="light" />
  <meta name="supported-color-schemes" content="light" />
  <title>${name}</title>
  <style>
    @media only screen and (max-width: 620px) {
      .card { border-radius: 0 !important; border-left: 0 !important; border-right: 0 !important; }
      .pad { padding-left: 24px !important; padding-right: 24px !important; }
      .page { padding: 0 !important; }
      .h1 { font-size: 24px !important; }
      .stack { display: block !important; width: 100% !important; }
      .stack-gap { padding-top: 12px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background:${PAGE};-webkit-text-size-adjust:100%;">
  ${preheader ? `<div class="preheader" style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;mso-hide:all;">${esc(preheader)}${'&nbsp;&zwnj;'.repeat(40)}</div>` : ''}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="page" style="background:${PAGE};padding:40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" class="card"
               style="width:100%;max-width:600px;background:#ffffff;border:1px solid ${LINE};border-radius:20px;overflow:hidden;">
          <tr><td style="height:5px;line-height:5px;font-size:0;background:${color};">&nbsp;</td></tr>
          <tr>
            <td class="pad" style="padding:28px 40px 0;">
              <table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
                <tr>
                  <td valign="middle">${mark}</td>
                  <td valign="middle" style="padding-left:14px;font:700 17px/1.3 ${FONT};color:${INK};letter-spacing:-0.01em;">${name}</td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td class="pad" style="padding:28px 40px 40px;font-family:${FONT};color:${BODY};">
              ${content}
            </td>
          </tr>
          <tr>
            <td class="pad" style="padding:24px 40px 28px;border-top:1px solid ${LINE};background:${PANEL};font-family:${FONT};">
              <p style="margin:0 0 4px;font:600 13px/1.5 ${FONT};color:${BODY};">${name}</p>
              ${contacts ? `<p style="margin:0 0 12px;font:400 13px/1.5 ${FONT};color:${MUTED};">${contacts}</p>` : ''}
              <p style="margin:0;font:400 12px/1.6 ${FONT};color:${FAINT};">${footerReason}<br/>${poweredBy}</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

/* ── Building blocks ─────────────────────────────────────────────────────── */

function eyebrow(text: string, color: string) {
  return `<p style="margin:0 0 10px;font:700 12px/1 ${FONT};letter-spacing:0.12em;text-transform:uppercase;color:${accentText(brand(color))};">${text}</p>`
}

function h1(text: string) {
  return `<h1 class="h1" style="margin:0 0 12px;font:700 28px/1.2 ${FONT};letter-spacing:-0.025em;color:${INK};">${text}</h1>`
}

function lede(html: string) {
  return `<p style="margin:0 0 28px;font:400 16px/1.6 ${FONT};color:${BODY};">${html}</p>`
}

function para(html: string, margin = '0 0 16px') {
  return `<p style="margin:${margin};font:400 15px/1.6 ${FONT};color:${BODY};">${html}</p>`
}

function small(html: string, margin = '20px 0 0') {
  return `<p style="margin:${margin};font:400 13px/1.6 ${FONT};color:${MUTED};">${html}</p>`
}

type Row = { label: string; value: string; strong?: boolean }

/** A card of label/value rows. `total` adds an emphasised last row. */
function details(rows: Row[], total?: { label: string; value: string; note?: string }) {
  const body = rows
    .map((r, i) => `<tr>
      <td style="padding:13px 0;${i ? `border-top:1px solid ${LINE};` : ''}font:400 14px/1.4 ${FONT};color:${MUTED};" valign="top">${r.label}</td>
      <td style="padding:13px 0 13px 16px;${i ? `border-top:1px solid ${LINE};` : ''}font:${r.strong ? 700 : 600} 14px/1.4 ${FONT};color:${INK};text-align:right;" valign="top">${r.value}</td>
    </tr>`)
    .join('')
  const totalRow = total
    ? `<tr>
        <td style="padding:16px 0 2px;border-top:2px solid ${INK};font:600 15px/1.4 ${FONT};color:${INK};" valign="top">${total.label}</td>
        <td style="padding:16px 0 2px 16px;border-top:2px solid ${INK};font:700 20px/1.3 ${FONT};color:${INK};text-align:right;letter-spacing:-0.01em;" valign="top">${total.value}${total.note ? `<br/><span style="font:500 12px/1.6 ${FONT};color:${MUTED};letter-spacing:0;">${total.note}</span>` : ''}</td>
      </tr>`
    : ''
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"
            style="border-collapse:separate;background:${PANEL};border:1px solid ${LINE};border-radius:14px;margin:0 0 24px;">
    <tr><td style="padding:6px 22px 14px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">${body}${totalRow}</table>
    </td></tr>
  </table>`
}

/** Two dates side by side (check-in / check-out), stacked on phones. */
function dates(a: { label: string; value: string }, b: { label: string; value: string }) {
  const cell = (d: { label: string; value: string }, cls = '') => `
    <td class="stack ${cls}" width="48%" valign="top" style="padding:0;width:48%;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;border:1px solid ${LINE};border-radius:14px;">
        <tr><td style="padding:16px 18px;">
          <p style="margin:0 0 6px;font:600 11px/1 ${FONT};letter-spacing:0.1em;text-transform:uppercase;color:${MUTED};">${d.label}</p>
          <p style="margin:0;font:700 16px/1.35 ${FONT};color:${INK};">${d.value}</p>
        </td></tr>
      </table>
    </td>`
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 14px;">
    <tr>${cell(a)}<td class="stack" width="4%" style="width:4%;min-width:12px;font-size:0;line-height:0;">&nbsp;</td>${cell(b, 'stack-gap')}</tr>
  </table>`
}

type Tone = 'success' | 'warning' | 'info' | 'danger'
const TONES: Record<Tone, { bg: string; border: string; text: string }> = {
  success: { bg: '#ECFDF3', border: '#ABEFC6', text: '#085D3A' },
  warning: { bg: '#FFFAEB', border: '#FEDF89', text: '#93370D' },
  info: { bg: PANEL, border: LINE, text: BODY },
  danger: { bg: '#FEF3F2', border: '#FECDCA', text: '#912018' },
}

function callout(html: string, tone: Tone = 'info') {
  const t = TONES[tone]
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"
            style="border-collapse:separate;background:${t.bg};border:1px solid ${t.border};border-radius:12px;margin:0 0 24px;">
    <tr><td style="padding:16px 18px;font:400 14px/1.6 ${FONT};color:${t.text};">${html}</td></tr>
  </table>`
}

function pill(text: string, tone: Tone) {
  const t = TONES[tone]
  return `<span style="display:inline-block;padding:4px 10px;border-radius:999px;background:${t.bg};border:1px solid ${t.border};font:600 12px/1.4 ${FONT};color:${t.text};white-space:nowrap;">${text}</span>`
}

/** A big centred amount, for receipts and pay links. */
function amountHero(amount: string, caption: string) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 24px;">
    <tr><td align="center" style="padding:26px 16px;border:1px solid ${LINE};border-radius:14px;">
      <p style="margin:0 0 6px;font:700 36px/1.1 ${FONT};letter-spacing:-0.03em;color:${INK};">${amount}</p>
      <p style="margin:0;font:500 14px/1.5 ${FONT};color:${MUTED};">${caption}</p>
    </td></tr>
  </table>`
}

/** A one-time code, large and easy to copy. */
function codeBox(label: string, code: string) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 24px;">
    <tr><td align="center" style="padding:22px 16px;background:${PANEL};border:1px solid ${LINE};border-radius:14px;">
      <p style="margin:0 0 8px;font:600 11px/1 ${FONT};letter-spacing:0.12em;text-transform:uppercase;color:${MUTED};">${label}</p>
      <p style="margin:0;font:700 34px/1.2 'SFMono-Regular',Menlo,Consolas,monospace;letter-spacing:10px;color:${INK};">${esc(code)}</p>
    </td></tr>
  </table>`
}

/** Bulletproof button: a table cell, so Outlook draws it too. */
export function button(href: string, text: string, color: string) {
  const bg = brand(color)
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:separate;margin:8px 0 0;">
    <tr><td align="center" bgcolor="${bg}" style="border-radius:12px;background:${bg};">
      <a href="${esc(href)}" target="_blank"
         style="display:inline-block;padding:15px 30px;font:600 15px/1 ${FONT};color:${textOn(bg)};text-decoration:none;border-radius:12px;">${text}</a>
    </td></tr>
  </table>`
}

function linkFallback(url: string) {
  return small(`Button not working? Copy this link into your browser:<br/><a href="${esc(url)}" style="color:${MUTED};word-break:break-all;">${esc(url)}</a>`, '20px 0 0')
}

function contactLine(phone: string | undefined | null, color: string) {
  if (!phone) return ''
  return small(`Questions about your stay? Call <a href="tel:${esc(phone.replace(/\s+/g, ''))}" style="color:${accentText(brand(color))};font-weight:600;text-decoration:none;">${esc(phone)}</a>.`, '24px 0 0')
}

function firstName(full: string) {
  return full.trim().split(/\s+/)[0] || full
}

/* ── Booking confirmation ─────────────────────────────────────────────────── */

export function bookingConfirmationHtml(opts: {
  hostelName: string
  primaryColor: string
  logoUrl?: string | null
  guestName: string
  bookingRef: string
  roomName: string
  checkInDate: string
  checkOutDate: string
  amountGHS: string
  contactPhone?: string
  portalUrl?: string
  /** How this guest pays: online right now, or at the property. */
  paymentMode?: 'online' | 'pay_at_property'
}) {
  const { hostelName, primaryColor, logoUrl, guestName, bookingRef, roomName, checkInDate, checkOutDate, amountGHS, contactPhone, portalUrl, paymentMode } = opts
  const online = paymentMode === 'online'
  const name = esc(hostelName)

  const next = online
    ? callout(`<strong>Almost done.</strong> We are holding your room while you finish paying online. Your receipt arrives as soon as the payment goes through.`, 'info')
    : callout(`<strong>Payment:</strong> pay when you arrive${contactPhone ? `, or call <a href="tel:${esc(contactPhone.replace(/\s+/g, ''))}" style="color:inherit;font-weight:600;">${esc(contactPhone)}</a> to pay by Mobile Money before then` : ''}.`, 'info')

  const content = `
    ${eyebrow(online ? 'Booking received' : 'Booking confirmed', primaryColor)}
    ${h1(online ? `Your room at ${name} is on hold` : `You’re booked at ${name}`)}
    ${lede(`Hi ${esc(firstName(guestName))}, thank you for booking with us. Here are the details of your stay.`)}
    ${dates({ label: 'Check-in', value: esc(checkInDate) }, { label: 'Check-out', value: esc(checkOutDate) })}
    ${details(
      [
        { label: 'Booking reference', value: esc(bookingRef), strong: true },
        { label: 'Room', value: esc(roomName) },
        { label: 'Guest', value: esc(guestName) },
      ],
      { label: 'Total', value: amountGHS, note: online ? 'To pay online now' : 'Due at check-in' },
    )}
    ${next}
    ${para(`Please keep your booking reference <strong style="color:${INK};white-space:nowrap;">${esc(bookingRef)}</strong>. You will need it when you check in.`, '0')}
    ${portalUrl ? `<div style="margin-top:24px;">${button(portalUrl, 'View my booking', primaryColor)}</div>` : ''}
    ${contactLine(contactPhone, primaryColor)}
  `

  return baseTemplate(hostelName, primaryColor, content, logoUrl, {
    preheader: `${online ? 'Room on hold' : 'Booking confirmed'} · ${checkInDate} to ${checkOutDate} · Ref ${bookingRef}`,
    contactPhone,
  })
}

/* ── Group booking confirmation ───────────────────────────────────────────── */

export function groupBookingConfirmationHtml(opts: {
  hostelName: string
  primaryColor: string
  logoUrl?: string | null
  contactName: string
  groupRef: string
  checkInDate: string
  checkOutDate: string
  rooms: Array<{ roomName: string; guestName: string; amountGHS: string }>
  contactPhone?: string
}) {
  const { hostelName, primaryColor, logoUrl, contactName, groupRef, checkInDate, checkOutDate, rooms, contactPhone } = opts
  const n = rooms.length

  const content = `
    ${eyebrow('Group booking confirmed', primaryColor)}
    ${h1(`${n} room${n === 1 ? '' : 's'} booked at ${esc(hostelName)}`)}
    ${lede(`Hi ${esc(firstName(contactName))}, your group booking has been received. Here is everything in one place.`)}
    ${dates({ label: 'Check-in', value: esc(checkInDate) }, { label: 'Check-out', value: esc(checkOutDate) })}
    ${details([
      { label: 'Group reference', value: esc(groupRef), strong: true },
      ...rooms.map((r) => ({ label: esc(r.roomName), value: `${esc(r.guestName)}<br/><span style="font-weight:500;color:${MUTED};">${r.amountGHS}</span>` })),
    ])}
    ${callout(`<strong>Payment:</strong> each room is paid at check-in${contactPhone ? `, or call <a href="tel:${esc(contactPhone.replace(/\s+/g, ''))}" style="color:inherit;font-weight:600;">${esc(contactPhone)}</a> to arrange payment before then` : ''}.`)}
    ${para(`Keep your group reference <strong style="color:${INK};white-space:nowrap;">${esc(groupRef)}</strong>. You will need it when you check in.`, '0')}
    ${contactLine(contactPhone, primaryColor)}
  `

  return baseTemplate(hostelName, primaryColor, content, logoUrl, {
    preheader: `${n} room${n === 1 ? '' : 's'} · ${checkInDate} to ${checkOutDate} · Ref ${groupRef}`,
    contactPhone,
  })
}

/* ── Stay extension (hotels) ──────────────────────────────────────────────── */

export function stayExtensionHtml(opts: {
  hostelName: string
  primaryColor: string
  logoUrl?: string | null
  guestName: string
  bookingRef: string
  roomName: string
  checkOutDate: string
  amountGHS: string
}) {
  const { hostelName, primaryColor, logoUrl, guestName, bookingRef, roomName, checkOutDate, amountGHS } = opts

  const content = `
    ${eyebrow('Stay extended', primaryColor)}
    ${h1('Your stay is now longer')}
    ${lede(`Hi ${esc(firstName(guestName))}, we are glad you are staying a little longer at ${esc(hostelName)}. Here are your updated details.`)}
    ${details(
      [
        { label: 'Booking reference', value: esc(bookingRef), strong: true },
        { label: 'Room', value: esc(roomName) },
        { label: 'New check-out', value: esc(checkOutDate) },
      ],
      { label: 'Additional charge', value: amountGHS },
    )}
    ${para('Enjoy the extra time with us.', '0')}
  `

  return baseTemplate(hostelName, primaryColor, content, logoUrl, {
    preheader: `New check-out ${checkOutDate} · Ref ${bookingRef}`,
  })
}

/* ── Payment receipt ──────────────────────────────────────────────────────── */

export function paymentReceiptHtml(opts: {
  hostelName: string
  primaryColor: string
  logoUrl?: string | null
  guestName: string
  bookingRef: string
  amountGHS: string
  method: string
  paidAt: string
  balance: string
}) {
  const { hostelName, primaryColor, logoUrl, guestName, bookingRef, amountGHS, method, paidAt, balance } = opts
  const owing = parseFloat(balance.replace(/[^0-9.]/g, '')) > 0

  const content = `
    ${eyebrow('Payment receipt', primaryColor)}
    ${h1('Thank you, your payment is in')}
    ${lede(`Hi ${esc(firstName(guestName))}, we have received your payment to ${esc(hostelName)}. Keep this email as your receipt.`)}
    ${amountHero(amountGHS, `Paid by ${esc(method)} · ${esc(paidAt)}`)}
    ${details([
      { label: 'Booking reference', value: esc(bookingRef), strong: true },
      { label: 'Payment method', value: esc(method) },
      { label: 'Date', value: esc(paidAt) },
      { label: 'Balance', value: owing ? `${balance}&nbsp;&nbsp;${pill('Due at check-in', 'warning')}` : pill('Paid in full', 'success') },
    ])}
    ${owing
      ? callout(`The remaining <strong>${balance}</strong> is due when you check in.`, 'warning')
      : callout(`<strong>You are all set.</strong> Your stay is fully paid and we look forward to welcoming you.`, 'success')}
  `

  return baseTemplate(hostelName, primaryColor, content, logoUrl, {
    preheader: `${amountGHS} received · Ref ${bookingRef}${owing ? ` · ${balance} still due` : ' · Paid in full'}`,
  })
}

/* ── Invoice pay link ─────────────────────────────────────────────────────── */

export function invoicePayLinkHtml(opts: {
  hostelName: string
  primaryColor: string
  logoUrl?: string | null
  guestName: string
  invoiceNumber: string
  amountGHS: string
  url: string
}) {
  const { hostelName, primaryColor, logoUrl, guestName, invoiceNumber, amountGHS, url } = opts

  const content = `
    ${eyebrow('Invoice', primaryColor)}
    ${h1(`Invoice ${esc(invoiceNumber)} from ${esc(hostelName)}`)}
    ${lede(`Hi ${esc(firstName(guestName))}, here is your secure payment link. It only takes a minute.`)}
    ${amountHero(amountGHS, 'Amount due')}
    ${details([
      { label: 'Invoice', value: esc(invoiceNumber), strong: true },
      { label: 'Pay with', value: 'Mobile Money, card or bank transfer' },
    ])}
    ${button(url, `Pay ${amountGHS}`, primaryColor)}
    ${linkFallback(url)}
  `

  return baseTemplate(hostelName, primaryColor, content, logoUrl, {
    preheader: `${amountGHS} due · Invoice ${invoiceNumber} · Pay by Mobile Money or card`,
  })
}

/* ── Account access: residents and staff ──────────────────────────────────── */

function credentialsContent(o: {
  primaryColor: string
  hostelName: string
  firstName: string
  email: string
  password: string
  loginUrl: string
  title: string
  intro: string
  showLoginPage: boolean
}) {
  return `
    ${eyebrow('Your account', o.primaryColor)}
    ${h1(o.title)}
    ${lede(o.intro)}
    ${details([
      ...(o.showLoginPage ? [{ label: 'Sign-in page', value: `<a href="${esc(o.loginUrl)}" style="color:${accentText(brand(o.primaryColor))};word-break:break-all;">${esc(o.loginUrl.replace(/^https?:\/\//, ''))}</a>` }] : []),
      { label: 'Email', value: esc(o.email) },
      { label: 'Temporary password', value: `<span style="font:700 16px 'SFMono-Regular',Menlo,Consolas,monospace;letter-spacing:0.06em;color:${INK};">${esc(o.password)}</span>` },
    ])}
    ${callout(`<strong>First time signing in?</strong> You will be asked to choose your own password straight away. The temporary one stops working after that.`, 'warning')}
    ${button(o.loginUrl, 'Sign in and set your password', o.primaryColor)}
    ${small('Never share your password. Staff will never ask you for it.', '24px 0 0')}
  `
}

export function portalCredentialsHtml(opts: {
  hostelName: string
  primaryColor: string
  logoUrl?: string | null
  firstName: string
  email: string
  password: string
  loginUrl: string
  changePasswordUrl: string
}) {
  const content = credentialsContent({
    ...opts,
    title: 'Your resident portal is ready',
    intro: `Hi ${esc(opts.firstName)}, ${esc(opts.hostelName)} has set up your resident portal. Use it to see your booking, pay, and message the front desk.`,
    showLoginPage: true,
  })
  return baseTemplate(opts.hostelName, opts.primaryColor, content, opts.logoUrl, {
    preheader: `Sign in to your ${opts.hostelName} resident portal`,
  })
}

export function staffCredentialsHtml(opts: {
  hostelName: string
  primaryColor: string
  logoUrl?: string | null
  firstName: string
  email: string
  password: string
  loginUrl: string
  changePasswordUrl: string
}) {
  const content = credentialsContent({
    ...opts,
    title: `Welcome to the ${esc(opts.hostelName)} team`,
    intro: `Hi ${esc(opts.firstName)}, your staff account is ready. Sign in with the details below.`,
    showLoginPage: false,
  })
  return baseTemplate(opts.hostelName, opts.primaryColor, content, opts.logoUrl, {
    preheader: `Your staff account at ${opts.hostelName} is ready`,
    reason: `You are receiving this email because ${esc(opts.hostelName)} added you as staff.`,
  })
}

/* ── Invitation (code) ────────────────────────────────────────────────────── */

export function inviteHtml(opts: {
  hostelName: string
  primaryColor: string
  logoUrl?: string | null
  firstName: string
  portalLabel: string // e.g. "staff dashboard" / "resident portal"
  verifyUrl: string // /auth/verify-otp?email=...
  otpCode?: string // 6-digit code from supabase generateLink
}) {
  const { hostelName, primaryColor, logoUrl, firstName: first, portalLabel, verifyUrl, otpCode } = opts

  // Prefer the OTP code over a clickable link because Gmail/Outlook safe-link
  // scanners pre-fetch URLs and burn single-use Supabase magic links before
  // the user can click. Codes are scanner-safe — bots don't type them.
  const content = `
    ${eyebrow('Invitation', primaryColor)}
    ${h1('You’re invited')}
    ${lede(`Hi ${esc(first)}, you have been invited to the ${esc(hostelName)} ${esc(portalLabel)}. Tap the button, then enter your code to finish setting up.`)}
    ${otpCode ? codeBox('Your code', otpCode) : ''}
    ${button(verifyUrl, 'Accept invitation', primaryColor)}
    ${small('The code works for 1 hour. If you were not expecting this invitation, you can ignore this email.', '24px 0 0')}
    ${linkFallback(verifyUrl)}
  `

  return baseTemplate(hostelName, primaryColor, content, logoUrl, {
    preheader: otpCode ? `Your code is ${otpCode}` : `Join the ${hostelName} ${portalLabel}`,
  })
}

/* ── Check-out summary ────────────────────────────────────────────────────── */

export function checkoutSummaryHtml(opts: {
  hostelName: string
  primaryColor: string
  logoUrl?: string | null
  guestName: string
  bookingRef: string
  roomName: string
  checkOutDate: string
  totalPaid: string
  /** One-tap link straight to this guest's pre-filled "Rate your stay" tab. */
  reviewUrl?: string
}) {
  const { hostelName, primaryColor, logoUrl, guestName, bookingRef, roomName, checkOutDate, totalPaid, reviewUrl } = opts

  const content = `
    ${eyebrow('Checked out', primaryColor)}
    ${h1('Thank you for staying with us')}
    ${lede(`Hi ${esc(firstName(guestName))}, we hope you enjoyed your time at ${esc(hostelName)}. Here is a summary of your stay.`)}
    ${details(
      [
        { label: 'Booking reference', value: esc(bookingRef), strong: true },
        { label: 'Room', value: esc(roomName) },
        { label: 'Checked out', value: esc(checkOutDate) },
      ],
      { label: 'Total paid', value: totalPaid },
    )}
    ${reviewUrl
      ? `${para('How was your stay? It takes 30 seconds and helps other guests choose.', '0 0 8px')}${button(reviewUrl, 'Rate your stay', primaryColor)}`
      : ''}
    ${small('We would love to welcome you back. Book your next stay any time on our booking page.', '24px 0 0')}
  `

  return baseTemplate(hostelName, primaryColor, content, logoUrl, {
    preheader: `Thanks for staying at ${hostelName} · Ref ${bookingRef}`,
  })
}

/* ── Check-in confirmation ────────────────────────────────────────────────── */

export function checkInConfirmationHtml(opts: {
  hostelName: string
  primaryColor: string
  logoUrl?: string | null
  guestName: string
  bookingRef: string
  roomName: string
}) {
  const { hostelName, primaryColor, logoUrl, guestName, bookingRef, roomName } = opts

  const content = `
    ${eyebrow('Checked in', primaryColor)}
    ${h1(`Welcome to ${esc(hostelName)}`)}
    ${lede(`Hi ${esc(firstName(guestName))}, you are checked in. We hope you have a wonderful stay.`)}
    ${details([
      { label: 'Booking reference', value: esc(bookingRef), strong: true },
      { label: 'Room', value: esc(roomName) },
    ])}
    ${small('Need anything during your stay? The front desk is happy to help.', '0')}
  `

  return baseTemplate(hostelName, primaryColor, content, logoUrl, {
    preheader: `You are checked in · ${roomName}`,
  })
}

/* ── Booking cancelled ────────────────────────────────────────────────────── */

export function bookingCancelledHtml(opts: {
  hostelName: string
  primaryColor: string
  logoUrl?: string | null
  guestName: string
  bookingRef: string
  reason?: string | null
  hasPayment?: boolean
}) {
  const { hostelName, primaryColor, logoUrl, guestName, bookingRef, reason, hasPayment } = opts

  const content = `
    ${eyebrow('Booking cancelled', primaryColor)}
    ${h1('Your booking has been cancelled')}
    ${lede(`Hi ${esc(firstName(guestName))}, your booking <strong style="color:${INK};white-space:nowrap;">${esc(bookingRef)}</strong> at ${esc(hostelName)} has been cancelled.`)}
    ${reason ? details([{ label: 'Reason', value: esc(reason) }]) : ''}
    ${hasPayment
      ? callout('A payment is recorded on this booking. Please contact the front desk about a refund or your next steps.', 'warning')
      : callout('If you think this is a mistake, or you would still like to stay with us, please contact the front desk.')}
  `

  return baseTemplate(hostelName, primaryColor, content, logoUrl, {
    preheader: `Booking ${bookingRef} has been cancelled`,
  })
}

/* ── Owner / staff alert ──────────────────────────────────────────────────── */

export function adminAlertHtml(opts: {
  hostelName: string
  primaryColor: string
  logoUrl?: string | null
  title: string
  lines: { label: string; value: string }[]
  ctaUrl?: string
  ctaLabel?: string
}) {
  const { hostelName, primaryColor, logoUrl, title, lines, ctaUrl, ctaLabel } = opts

  // Alert values are built by our own code (some already contain links or
  // escaped text), so they go in as given.
  const content = `
    ${eyebrow('For your team', primaryColor)}
    ${h1(title)}
    ${lines.length ? details(lines.map((l) => ({ label: l.label, value: l.value }))) : ''}
    ${ctaUrl ? button(ctaUrl, ctaLabel ?? 'Open dashboard', primaryColor) : ''}
  `

  return baseTemplate(hostelName, primaryColor, content, logoUrl, {
    preheader: lines.slice(0, 2).map((l) => `${l.label}: ${l.value.replace(/<[^>]+>/g, '')}`).join(' · '),
    reason: `You are receiving this alert because you manage ${esc(hostelName)} on Beddilo. Change alerts in Settings → Notifications.`,
  })
}

/* ── Trial: ending soon (owners) ──────────────────────────────────────────── */

export function trialWarningHtml(opts: {
  hostelName: string
  primaryColor: string
  logoUrl?: string | null
  ownerName?: string | null
  daysLeft: number
  trialEndsAt: string
  billingUrl: string
}) {
  const { hostelName, primaryColor, logoUrl, ownerName, daysLeft, trialEndsAt, billingUrl } = opts
  const dayWord = daysLeft === 1 ? 'day' : 'days'

  const content = `
    ${eyebrow('Your Beddilo trial', primaryColor)}
    ${h1(`${daysLeft} ${dayWord} left on your free trial`)}
    ${lede(`Hi${ownerName ? ` ${esc(firstName(ownerName))}` : ''}, the free trial for ${esc(hostelName)} ends on <strong style="color:${INK};">${esc(trialEndsAt)}</strong>. Choose a plan now and bookings, payments and reports keep running without a break.`)}
    ${callout('If the trial ends without a plan, new bookings and payment links pause. Nothing is deleted, and you can pick a plan at any time to carry on.', 'warning')}
    ${button(billingUrl, 'Choose a plan', primaryColor)}
    ${small('Questions? Reply to this email and we will get back to you the same day.', '24px 0 0')}
  `

  return baseTemplate(hostelName, primaryColor, content, logoUrl, {
    preheader: `Your trial ends on ${trialEndsAt}. Choose a plan to keep everything running.`,
    platform: true,
  })
}

/* ── Trial: ended (owners) ────────────────────────────────────────────────── */

export function trialExpiredHtml(opts: {
  hostelName: string
  primaryColor: string
  logoUrl?: string | null
  ownerName?: string | null
  billingUrl: string
}) {
  const { hostelName, primaryColor, logoUrl, ownerName, billingUrl } = opts

  const content = `
    ${eyebrow('Your Beddilo trial', primaryColor)}
    ${h1('Your free trial has ended')}
    ${lede(`Hi${ownerName ? ` ${esc(firstName(ownerName))}` : ''}, the trial for ${esc(hostelName)} ended today, so the account is paused until you choose a plan.`)}
    ${callout('<strong>Nothing is lost.</strong> Your rooms, guests and history are all kept. Choose a plan and carry on exactly where you left off.', 'success')}
    ${button(billingUrl, 'Choose a plan', primaryColor)}
    ${small('Not sure which plan fits? Reply to this email and we will help.', '24px 0 0')}
  `

  return baseTemplate(hostelName, primaryColor, content, logoUrl, {
    preheader: 'Your account is paused. Nothing is lost. Choose a plan to carry on.',
    platform: true,
  })
}

/* ── Internal: new owner signup (Beddilo team) ────────────────────────────── */

export function newTenantLeadHtml(opts: {
  hostelName: string
  ownerEmail: string
  ownerName?: string | null
  slug: string
  customDomain?: string | null
  contactPhone?: string | null
  contactEmail?: string | null
  city?: string | null
  region?: string | null
  tagline?: string | null
  selectedPlan?: string | null
  signupAt: string
  dashboardUrl?: string
}) {
  const { hostelName, ownerEmail, ownerName, slug, customDomain, contactPhone, contactEmail, city, region, tagline, selectedPlan, signupAt, dashboardUrl } = opts

  const location = [city, region].filter(Boolean).join(', ') || '—'
  const planLabel = selectedPlan ? selectedPlan[0].toUpperCase() + selectedPlan.slice(1) : 'Not selected'

  const content = `
    ${eyebrow('New owner', '#6240E3')}
    ${h1(`${esc(hostelName)} just signed up`)}
    ${lede('A new owner finished the first step of setup. Reach out within 30 minutes for the best chance they go live.')}
    ${details([
      { label: 'Property', value: esc(hostelName), strong: true },
      { label: 'Owner', value: esc(ownerName ?? '—') },
      { label: 'Login email', value: esc(ownerEmail) },
      { label: 'Address', value: esc(slug) },
      ...(customDomain ? [{ label: 'Own domain', value: esc(customDomain) }] : []),
      { label: 'Phone', value: esc(contactPhone ?? '—') },
      { label: 'Contact email', value: esc(contactEmail ?? '—') },
      { label: 'Location', value: esc(location) },
      { label: 'Tagline', value: esc(tagline ?? '—') },
      { label: 'Plan picked', value: esc(planLabel) },
      { label: 'Signed up', value: esc(signupAt) },
    ])}
    ${dashboardUrl ? button(dashboardUrl, 'Open in admin', '#6240E3') : ''}
  `

  return baseTemplate('Beddilo', '#6240E3', content, BEDDILO_LOGO, {
    preheader: `${hostelName} · ${location} · ${planLabel}`,
    platform: true,
    reason: 'Internal alert for the Beddilo team.',
  })
}

/* ── Password reset ───────────────────────────────────────────────────────── */

export function passwordResetHtml(opts: {
  hostelName: string
  primaryColor: string
  logoUrl?: string | null
  resetCode: string
  resetUrl: string
}) {
  const { hostelName, primaryColor, logoUrl, resetCode, resetUrl } = opts

  const content = `
    ${eyebrow('Password reset', primaryColor)}
    ${h1('Reset your password')}
    ${lede(`We received a request to reset the password for your ${esc(hostelName)} account. Enter this code on the reset page to choose a new one.`)}
    ${codeBox('Your reset code', resetCode)}
    ${button(resetUrl, 'Open the reset page', primaryColor)}
    ${small('The code works for 1 hour. If you did not ask to reset your password, ignore this email and your password stays the same.', '24px 0 0')}
  `

  return baseTemplate(hostelName, primaryColor, content, logoUrl, {
    preheader: `Your reset code is ${resetCode}`,
  })
}

/* ── Beddilo account: confirm email (new owners) ──────────────────────────── */

export const BEDDILO_LOGO = 'https://beddilo.com/icons/icon-192.png'
const BEDDILO_VIOLET = '#6240E3'

export function confirmAccountHtml(opts: { propertyName: string; confirmUrl: string }) {
  const property = esc(opts.propertyName)

  const content = `
    ${eyebrow('Confirm your email', BEDDILO_VIOLET)}
    ${h1('One tap and you’re in')}
    ${lede(`Welcome to Beddilo. Confirm your email to activate the account for <strong style="color:${INK};">${property}</strong> and start setting up your rooms and booking page.`)}
    ${button(opts.confirmUrl, 'Confirm my email', BEDDILO_VIOLET)}
    ${small('The link works for 24 hours. If you did not sign up for Beddilo, you can ignore this email.', '24px 0 0')}
    ${linkFallback(opts.confirmUrl)}
  `

  return baseTemplate('Beddilo', BEDDILO_VIOLET, content, BEDDILO_LOGO, {
    preheader: `Confirm your email to activate ${opts.propertyName} on Beddilo`,
    platform: true,
    reason: 'You are receiving this email because this address was used to sign up for Beddilo.',
    contactEmail: 'hello@beddilo.com',
  })
}
