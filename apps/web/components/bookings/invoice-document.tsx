import {
  Document, Page, Text, View, StyleSheet, Image,
} from '@react-pdf/renderer'
import { inclusiveTaxBreakdown, chargesTax } from '@/lib/tax/ghana'
import { taxDetailsFromTenant } from '@/lib/tax/settings'

// ISO code (GHS), not the cedi sign: U+20B5 is missing from the built-in PDF
// fonts and prints as a stray glyph. "GHS" is standard on Ghanaian invoices.
const GHS = (p: number) =>
  `GHS ${(p / 100).toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const INK = '#1c1917'
const BODY = '#44403c'
const MUTED = '#78716c'
const LINE = '#e7e5e4'
const PANEL = '#fafaf9'

const s = StyleSheet.create({
  page:        { fontFamily: 'Helvetica', fontSize: 9.5, color: BODY, paddingTop: 44, paddingBottom: 72, paddingHorizontal: 44 },

  header:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  brand:       { flexDirection: 'row', gap: 14, alignItems: 'flex-start', flex: 1, paddingRight: 16 },
  logo:        { width: 64, height: 64, objectFit: 'contain', borderRadius: 6 },
  name:        { fontSize: 18, fontFamily: 'Helvetica-Bold', color: INK, marginBottom: 4 },
  meta:        { fontSize: 8.5, color: MUTED, lineHeight: 1.5 },
  ids:         { fontSize: 8, color: MUTED, marginTop: 3 },
  titleBlock:  { alignItems: 'flex-end' },
  title:       { fontSize: 24, fontFamily: 'Helvetica-Bold', color: INK, letterSpacing: 4 },
  ref:         { fontSize: 10, fontFamily: 'Helvetica-Bold', color: INK, marginTop: 6 },
  dateLine:    { fontSize: 8.5, color: MUTED, marginTop: 2 },
  rule:        { borderBottomWidth: 2, borderBottomColor: INK, marginTop: 18, marginBottom: 18 },

  boxes:       { flexDirection: 'row', gap: 14, marginBottom: 20 },
  box:         { flex: 1, borderWidth: 1, borderColor: LINE, borderTopWidth: 3, padding: 12 },
  boxTitle:    { fontSize: 7.5, fontFamily: 'Helvetica-Bold', letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 8 },
  boxName:     { fontSize: 11, fontFamily: 'Helvetica-Bold', color: INK, marginBottom: 3 },
  kv:          { flexDirection: 'row', marginBottom: 2 },
  k:           { fontFamily: 'Helvetica-Bold', color: INK, width: 58 },

  th:          { flexDirection: 'row', borderTopWidth: 1.5, borderTopColor: INK, borderBottomWidth: 1, borderBottomColor: INK, paddingVertical: 6 },
  thText:      { fontSize: 7.5, fontFamily: 'Helvetica-Bold', color: MUTED, letterSpacing: 1.2, textTransform: 'uppercase' },
  tr:          { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: LINE, paddingVertical: 7 },
  cDesc:       { flex: 3.2, paddingRight: 8 },
  cQty:        { flex: 1.1, textAlign: 'center' },
  cUnit:       { flex: 1.4, textAlign: 'right' },
  cAmt:        { flex: 1.4, textAlign: 'right' },

  lower:       { flexDirection: 'row', gap: 18, marginTop: 16 },
  payBox:      { flex: 1.15, borderWidth: 1, borderColor: LINE, borderTopWidth: 3, padding: 12, alignSelf: 'flex-start' },
  payRow:      { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  totals:      { flex: 1 },
  tRow:        { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3.5 },
  tLabel:      { color: BODY },
  tValue:      { color: INK },
  taxTitle:    { fontSize: 7.5, fontFamily: 'Helvetica-Bold', letterSpacing: 1.5, textTransform: 'uppercase', marginTop: 8, marginBottom: 4, paddingBottom: 3, borderBottomWidth: 1, borderBottomColor: LINE },
  grand:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', borderTopWidth: 2, borderTopColor: INK, marginTop: 6, paddingTop: 8 },
  grandLabel:  { fontSize: 12, fontFamily: 'Helvetica-Bold', color: INK },
  grandValue:  { fontSize: 15, fontFamily: 'Helvetica-Bold', color: INK },
  status:      { marginTop: 10, paddingVertical: 7, paddingHorizontal: 10, borderRadius: 4 },
  note:        { fontSize: 7.5, color: MUTED, marginTop: 8, lineHeight: 1.4 },

  footer:      { position: 'absolute', bottom: 28, left: 44, right: 44, borderTopWidth: 1, borderTopColor: LINE, paddingTop: 8, flexDirection: 'row', justifyContent: 'space-between' },
  thanks:      { fontSize: 10, fontFamily: 'Helvetica-Bold' },
  footMeta:    { fontSize: 7.5, color: MUTED, marginTop: 2 },
})

const METHOD: Record<string, string> = {
  momo_mtn: 'MTN MoMo',
  momo_vodafone: 'Telecel Cash',
  momo_airteltigo: 'AirtelTigo Money',
  cash: 'Cash',
  bank_transfer: 'Bank transfer',
  card: 'Card',
  cheque: 'Cheque',
}

function methodLabel(raw: string | null | undefined): string {
  if (!raw) return 'Payment'
  return METHOD[raw] ?? raw.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

const fmtDate = (d: string | null | undefined) =>
  d ? new Date(d.length === 10 ? `${d}T12:00:00` : d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'

function brandColor(raw: unknown): string {
  const v = typeof raw === 'string' ? raw.replace('#', '') : ''
  return /^[0-9a-fA-F]{6}$/.test(v) ? `#${v}` : '#173B42'
}

interface Props {
  booking: any
  /** The tenants row (select '*'), for contact details and tax settings. */
  tenant: any
}

export function InvoiceDocument({ booking, tenant }: Props) {
  const occ  = Array.isArray(booking.occupants) ? booking.occupants[0] : booking.occupants
  const room = Array.isArray(booking.rooms) ? booking.rooms[0] : booking.rooms
  const cat  = room ? (Array.isArray(room.room_categories) ? room.room_categories[0] : room.room_categories) : null
  const payments = (Array.isArray(booking.booking_payments) ? booking.booking_payments : [])
    .filter((p: any) => p.status === 'success')
  const charges: any[] = Array.isArray(booking.booking_charges) ? booking.booking_charges : []

  const accent = brandColor(tenant?.primary_color)
  const tax = taxDetailsFromTenant(tenant)

  // Room line: the rate × the units it was sold in (nights, months, semesters).
  // Nights come from the dates; other units from the rate. The unit price is
  // the real total over the units, so the line always multiplies out (a
  // seasonal rate or a hand-set total can differ from the room's base rate).
  const roomTotal = Number(booking.total_amount ?? 0)
  const rate = Number(booking.rate_per_unit ?? 0)
  const unitWord = (booking.rate_unit as string | null) ?? 'stay'
  const nights = booking.check_in_date && booking.check_out_date
    ? Math.round((Date.parse(booking.check_out_date) - Date.parse(booking.check_in_date)) / 86_400_000)
    : 0
  const units = unitWord === 'night' && nights > 0
    ? nights
    : rate > 0 ? Math.max(1, Math.round(roomTotal / rate)) : 1
  const unitPrice = Math.round(roomTotal / units)
  const qty = `${units} ${unitWord}${units === 1 ? '' : 's'}`

  const chargesTotal = charges.reduce((sum, c) => sum + Number(c.amount ?? 0), 0)
  const chargesOwed = charges.filter((c) => !c.paid).reduce((sum, c) => sum + Number(c.amount ?? 0), 0)
  const subtotal = Number(booking.total_amount) + chargesTotal
  const discount = Number(booking.discount_amount ?? 0)
  const grandTotal = Number(booking.final_amount) + chargesTotal
  const paid = Number(booking.paid_amount ?? 0) + (chargesTotal - chargesOwed)
  const balance = Math.max(0, grandTotal - paid)

  // Prices include tax; the breakdown shows what part of the total is tax.
  const showTax = chargesTax(tax) && grandTotal > 0
  const b = inclusiveTaxBreakdown(grandTotal, tax)

  const address = [tenant?.address_line1, tenant?.address_city, tenant?.address_region].filter(Boolean).join(', ')
  const contact = [tenant?.contact_phone ? `Tel: ${tenant.contact_phone}` : null, tenant?.contact_email].filter(Boolean).join('   ·   ')
  const ids = [
    tax.tin ? `TIN: ${tax.tin}` : null,
    tax.vatRegistered && tax.vatNumber ? `VAT No: ${tax.vatNumber}` : null,
    tax.tourismLevy && tax.gtaLicence ? `GTA Licence: ${tax.gtaLicence}` : null,
  ].filter(Boolean).join('   ·   ')
  const guestName = occ ? [occ.first_name, occ.other_names, occ.last_name].filter(Boolean).join(' ') : 'Guest'
  const name = tenant?.name ?? 'Your property'

  return (
    <Document title={`Invoice ${booking.booking_ref}`} author={name}>
      <Page size="A4" style={s.page}>
        {/* Header */}
        <View style={s.header}>
          <View style={s.brand}>
            {tenant?.logo_url ? <Image src={tenant.logo_url} style={s.logo} /> : null}
            <View style={{ flex: 1 }}>
              <Text style={s.name}>{name}</Text>
              {address ? <Text style={s.meta}>{address}</Text> : null}
              {contact ? <Text style={s.meta}>{contact}</Text> : null}
              {ids ? <Text style={s.ids}>{ids}</Text> : null}
            </View>
          </View>
          <View style={s.titleBlock}>
            <Text style={s.title}>INVOICE</Text>
            <Text style={s.ref}>{booking.booking_ref}</Text>
            <Text style={s.dateLine}>Date: {fmtDate(booking.created_at)}</Text>
            {balance > 0 ? <Text style={s.dateLine}>Due: {fmtDate(booking.check_in_date)}</Text> : null}
          </View>
        </View>

        <View style={s.rule} />

        {/* Bill to + stay */}
        <View style={s.boxes}>
          <View style={[s.box, { borderTopColor: accent }]}>
            <Text style={[s.boxTitle, { color: accent }]}>Bill to</Text>
            <Text style={s.boxName}>{guestName}</Text>
            {occ?.phone ? <Text style={s.meta}>{occ.phone}</Text> : null}
            {occ?.email ? <Text style={s.meta}>{occ.email}</Text> : null}
            {occ?.student_id ? <Text style={s.meta}>Student ID: {occ.student_id}</Text> : null}
            {occ?.institution ? <Text style={s.meta}>{occ.institution}</Text> : null}
          </View>
          <View style={[s.box, { borderTopColor: accent }]}>
            <Text style={[s.boxTitle, { color: accent }]}>Stay details</Text>
            {room ? (
              <View style={s.kv}>
                <Text style={s.k}>Room</Text>
                <Text>{room.room_number}{room.block ? ` · Block ${room.block}` : ''}{cat?.name ? `  ·  ${cat.name}` : ''}</Text>
              </View>
            ) : null}
            <View style={s.kv}><Text style={s.k}>Check-in</Text><Text>{fmtDate(booking.check_in_date)}</Text></View>
            <View style={s.kv}><Text style={s.k}>Check-out</Text><Text>{booking.check_out_date ? fmtDate(booking.check_out_date) : 'Open'}</Text></View>
            <View style={s.kv}><Text style={s.k}>Stay</Text><Text>{qty}</Text></View>
            {booking.semester ? <View style={s.kv}><Text style={s.k}>Semester</Text><Text>{booking.semester}{booking.academic_year ? ` ${booking.academic_year}` : ''}</Text></View> : null}
          </View>
        </View>

        {/* Lines */}
        <View style={s.th}>
          <Text style={[s.thText, s.cDesc]}>Description</Text>
          <Text style={[s.thText, s.cQty]}>Qty</Text>
          <Text style={[s.thText, s.cUnit]}>Unit price</Text>
          <Text style={[s.thText, s.cAmt]}>Amount</Text>
        </View>
        <View style={s.tr}>
          <Text style={s.cDesc}>{room ? `Room ${room.room_number}` : 'Accommodation'}{cat?.name ? ` — ${cat.name}` : ''}</Text>
          <Text style={s.cQty}>{qty}</Text>
          <Text style={s.cUnit}>{unitPrice * units === roomTotal ? GHS(unitPrice) : '—'}</Text>
          <Text style={[s.cAmt, { fontFamily: 'Helvetica-Bold', color: INK }]}>{GHS(booking.total_amount)}</Text>
        </View>
        {charges.map((c) => (
          <View key={c.id} style={s.tr}>
            <Text style={s.cDesc}>{c.description}{!c.paid ? '  (unpaid)' : ''}</Text>
            <Text style={s.cQty}>{c.quantity}</Text>
            <Text style={s.cUnit}>{GHS(c.unit_price)}</Text>
            <Text style={[s.cAmt, { fontFamily: 'Helvetica-Bold', color: INK }]}>{GHS(c.amount)}</Text>
          </View>
        ))}

        {/* Payments + totals */}
        <View style={s.lower}>
          <View style={[s.payBox, { borderTopColor: accent }]}>
            <Text style={[s.boxTitle, { color: accent }]}>Payments received</Text>
            {payments.length === 0 ? (
              <Text style={s.meta}>No payment yet.</Text>
            ) : (
              payments.map((p: any, i: number) => (
                <View key={i} style={s.payRow}>
                  <View>
                    <Text style={{ color: INK }}>{methodLabel(p.method)}</Text>
                    <Text style={{ fontSize: 7.5, color: MUTED }}>
                      {fmtDate(p.paid_at)}{p.reference ? `  ·  Ref ${p.reference}` : ''}
                    </Text>
                  </View>
                  <Text style={{ fontFamily: 'Helvetica-Bold', color: INK }}>{GHS(p.amount)}</Text>
                </View>
              ))
            )}
            <Text style={s.note}>Please keep this invoice for your records.</Text>
          </View>

          <View style={s.totals}>
            {(discount > 0 || chargesTotal > 0) && (
              <View style={s.tRow}><Text style={s.tLabel}>Subtotal</Text><Text style={s.tValue}>{GHS(subtotal)}</Text></View>
            )}
            {discount > 0 && (
              <View style={s.tRow}>
                <Text style={{ color: '#b91c1c' }}>Discount{booking.discount_reason ? ` (${booking.discount_reason})` : ''}</Text>
                <Text style={{ color: '#b91c1c' }}>– {GHS(discount)}</Text>
              </View>
            )}

            {showTax && (
              <>
                <Text style={[s.taxTitle, { color: accent }]}>Tax breakdown</Text>
                <View style={s.tRow}><Text style={s.tLabel}>Price before tax</Text><Text style={s.tValue}>{GHS(b.net)}</Text></View>
                {tax.vatRegistered && (
                  <>
                    <View style={s.tRow}><Text style={s.tLabel}>NHIL (2.5%)</Text><Text style={s.tValue}>{GHS(b.nhil)}</Text></View>
                    <View style={s.tRow}><Text style={s.tLabel}>GETFund Levy (2.5%)</Text><Text style={s.tValue}>{GHS(b.getfund)}</Text></View>
                    <View style={s.tRow}><Text style={s.tLabel}>VAT (15%)</Text><Text style={s.tValue}>{GHS(b.vat)}</Text></View>
                  </>
                )}
                {tax.tourismLevy && (
                  <View style={s.tRow}><Text style={s.tLabel}>Tourism Levy (1%)</Text><Text style={s.tValue}>{GHS(b.tourismLevy)}</Text></View>
                )}
                <View style={[s.tRow, { borderTopWidth: 1, borderTopColor: LINE, marginTop: 2 }]}>
                  <Text style={{ fontFamily: 'Helvetica-Bold', color: INK }}>Total tax</Text>
                  <Text style={{ fontFamily: 'Helvetica-Bold', color: INK }}>{GHS(b.totalTax)}</Text>
                </View>
              </>
            )}

            <View style={s.grand}>
              <Text style={s.grandLabel}>Grand total</Text>
              <Text style={s.grandValue}>{GHS(grandTotal)}</Text>
            </View>
            <View style={s.tRow}><Text style={s.tLabel}>Paid</Text><Text style={s.tValue}>{GHS(Math.min(paid, grandTotal))}</Text></View>

            <View style={[s.status, { backgroundColor: balance > 0 ? '#fef2f2' : '#f0fdf4' }]}>
              {balance > 0 ? (
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ fontFamily: 'Helvetica-Bold', color: '#b91c1c' }}>Balance due</Text>
                  <Text style={{ fontFamily: 'Helvetica-Bold', color: '#b91c1c' }}>{GHS(balance)}</Text>
                </View>
              ) : (
                <Text style={{ fontFamily: 'Helvetica-Bold', color: '#15803d', textAlign: 'center' }}>Paid in full</Text>
              )}
            </View>

            {showTax && (
              <Text style={s.note}>
                Prices include {tax.vatRegistered ? 'VAT, NHIL and GETFund Levy' : ''}{tax.vatRegistered && tax.tourismLevy ? ' and the ' : tax.tourismLevy ? 'the ' : ''}{tax.tourismLevy ? 'Tourism Levy' : ''}, each worked out on the price before tax.
              </Text>
            )}
          </View>
        </View>

        {/* Footer */}
        <View style={s.footer} fixed>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={[s.thanks, { color: accent }]}>Thank you for choosing {name}!</Text>
            {address ? <Text style={s.footMeta}>{address}</Text> : null}
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            {tax.tin ? <Text style={s.footMeta}>TIN: {tax.tin}</Text> : null}
            <Text style={s.footMeta}>Invoice made with Beddilo</Text>
          </View>
        </View>
      </Page>
    </Document>
  )
}
