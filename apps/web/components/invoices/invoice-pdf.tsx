import {
  Document, Page, Text, View, StyleSheet, Image,
} from '@react-pdf/renderer'
import { inclusiveTaxBreakdown, chargesTax } from '@/lib/tax/ghana'

/* ── Styles ─────────────────────────────────────────────────────────── */

const s = StyleSheet.create({
  page: {
    fontFamily: 'Helvetica',
    fontSize: 10,
    color: '#1a202c',
    paddingTop: 44,
    paddingBottom: 56,
    paddingHorizontal: 50,
    backgroundColor: '#ffffff',
  },

  /* Header */
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 },
  logo: { width: 52, height: 52, objectFit: 'contain' },
  logoBox: {
    width: 52, height: 52,
    backgroundColor: '#1B4F72', borderRadius: 8,
    justifyContent: 'center', alignItems: 'center',
  },
  logoLetter: { color: '#fff', fontSize: 22, fontFamily: 'Helvetica-Bold' },
  hostelName: { fontSize: 16, fontFamily: 'Helvetica-Bold', color: '#1B4F72', marginTop: 8 },
  hostelSub: { fontSize: 8.5, color: '#718096', marginTop: 1.5 },
  tinText: { fontSize: 8, color: '#a0aec0', marginTop: 3 },

  invoiceTag: { textAlign: 'right' },
  invoiceType: { fontSize: 8, color: '#718096', textTransform: 'uppercase', letterSpacing: 1.2 },
  invoiceRef: { fontSize: 14, fontFamily: 'Helvetica-Bold', marginTop: 2 },
  invoiceDate: { fontSize: 8.5, color: '#718096', marginTop: 2 },
  badge: { marginTop: 6, borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-end' },
  badgeText: { fontSize: 8, fontFamily: 'Helvetica-Bold', textTransform: 'capitalize' },

  divider: { borderBottom: '1pt solid #e2e8f0', marginVertical: 18 },
  thinDivider: { borderBottom: '0.5pt solid #f0f0f0', marginVertical: 4 },

  /* Bill to / Room grid */
  grid2: { flexDirection: 'row', gap: 24 },
  col: { flex: 1 },
  sectionLabel: {
    fontSize: 7.5, color: '#a0aec0',
    textTransform: 'uppercase', letterSpacing: 1,
    marginBottom: 5,
  },
  bold: { fontFamily: 'Helvetica-Bold', fontSize: 10 },
  muted: { color: '#718096', fontSize: 9, marginTop: 1.5 },

  /* Line items */
  table: { marginTop: 24 },
  tableHeader: { flexDirection: 'row', borderBottom: '1pt solid #e2e8f0', paddingBottom: 5, marginBottom: 2 },
  tableHeaderCell: { fontSize: 7.5, color: '#a0aec0', textTransform: 'uppercase', letterSpacing: 0.8 },
  tableRow: { flexDirection: 'row', paddingVertical: 8, borderBottom: '0.5pt solid #f0f0f0' },
  colDesc: { flex: 1 },
  colAmt: { width: 88, textAlign: 'right' },

  /* Tax breakdown box */
  taxBox: {
    marginTop: 16,
    marginLeft: 'auto',
    width: 240,
    backgroundColor: '#f7fafc',
    borderRadius: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderLeft: '3pt solid #e2e8f0',
  },
  taxRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 3 },
  taxLabel: { color: '#718096', fontSize: 9 },
  taxValue: { fontSize: 9 },
  taxSeparator: { borderBottom: '0.5pt solid #e2e8f0', marginVertical: 4 },

  /* Totals */
  totalRow: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 4 },
  totalLabel: { width: 150, textAlign: 'right', color: '#718096' },
  totalValue: { width: 88, textAlign: 'right' },
  grandLabel: { width: 150, textAlign: 'right', fontFamily: 'Helvetica-Bold', fontSize: 11 },
  grandValue: { width: 88, textAlign: 'right', fontFamily: 'Helvetica-Bold', fontSize: 11 },
  balanceLabel: { width: 150, textAlign: 'right', fontFamily: 'Helvetica-Bold', color: '#e53e3e' },
  balanceValue: { width: 88, textAlign: 'right', fontFamily: 'Helvetica-Bold', color: '#e53e3e' },

  /* Payment history */
  pmtSection: { marginTop: 24, paddingTop: 14, borderTop: '1pt solid #e2e8f0' },
  pmtRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 5, fontSize: 9 },

  /* GRA compliance */
  graBox: {
    marginTop: 20,
    padding: 10,
    backgroundColor: '#f7fafc',
    borderRadius: 6,
    borderLeft: '2pt solid #bee3f8',
  },
  graText: { fontSize: 8, color: '#4a5568', lineHeight: 1.6 },

  /* Footer */
  footer: {
    position: 'absolute', bottom: 28, left: 50, right: 50,
    flexDirection: 'row', justifyContent: 'space-between',
    fontSize: 7.5, color: '#a0aec0',
    borderTop: '0.5pt solid #e2e8f0', paddingTop: 6,
  },
})

/* ── Helpers ──────────────────────────────────────────────────────────── */

// ISO 4217 code (GHS) — the U+20B5 cedi sign is not in @react-pdf's
// standard fonts (Helvetica/Times/Courier) and renders as a fallback
// glyph (e.g. "GHµ ..."). Plain "GHS" is the standard form on Ghana
// commercial invoices.
function ghs(p: number) {
  return `GHS ${(p / 100).toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function dt(d: string) {
  return new Date(d).toLocaleDateString('en-GH', { day: '2-digit', month: 'short', year: 'numeric' })
}

const METHOD: Record<string, string> = {
  momo_mtn:        'MTN Mobile Money',
  momo_vodafone:   'Telecel Cash',
  momo_airteltigo: 'AirtelTigo Money',
  cash:            'Cash',
  bank_transfer:   'Bank Transfer',
  card:            'Card',
  cheque:          'Cheque',
}

function methodLabel(raw: string | null | undefined): string {
  if (!raw) return 'Payment'
  return METHOD[raw] ?? raw.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

const BADGE: Record<string, { bg: string; text: string }> = {
  unpaid:  { bg: '#FFF5F5', text: '#e53e3e' },
  partial: { bg: '#FFFAF0', text: '#d69e2e' },
  paid:    { bg: '#F0FFF4', text: '#276749' },
  refunded:{ bg: '#F7FAFC', text: '#718096' },
}

/* ── Props ───────────────────────────────────────────────────────────── */

export interface InvoicePDFProps {
  inv: {
    booking_ref:    string
    invoice_number: string | null
    created_at:     string
    payment_status: string
    check_in_date:  string
    check_out_date: string
    semester:       string | null
    total_amount:   number
    discount_amount:number
    discount_reason:string | null
    tax_amount:     number
    vat_amount:     number
    nhil_amount:    number
    getfund_amount: number
    final_amount:   number
    paid_amount:    number
  }
  occupant: {
    first_name: string; last_name: string; other_names?: string | null
    student_id?: string | null; institution?: string | null
    programme?: string | null; phone?: string | null; email?: string | null
  } | null
  room: { room_number: string; block?: string | null; floor?: number | null } | null
  categoryName:  string
  payments: { id: string; amount: number; method: string; reference?: string | null; paid_at?: string | null }[]
  charges?: { id: string; description: string; quantity: number; unit_price: number; amount: number; paid: boolean }[]
  hostelName:    string
  hostelTagline?: string | null
  hostelAddress?: string | null
  hostelPhone?:   string | null
  hostelEmail?:   string | null
  logoUrl?:       string | null
  tin?:           string | null
  vatRegNumber?:  string | null
  isVatRegistered?: boolean
  /** Registered with the Ghana Tourism Authority: show the 1% Tourism Levy. */
  chargesTourismLevy?: boolean
  gtaLicence?:    string | null
}

/* ── Document ─────────────────────────────────────────────────────────── */

export function InvoicePDF({
  inv, occupant, room, categoryName, payments, charges = [],
  hostelName, hostelTagline, hostelAddress, hostelPhone, hostelEmail, logoUrl,
  tin, vatRegNumber, isVatRegistered, chargesTourismLevy, gtaLicence,
}: InvoicePDFProps) {
  const chargesAmount = charges.reduce((sum, charge) => sum + charge.amount, 0)
  const paidCharges = charges.reduce((sum, charge) => sum + (charge.paid ? charge.amount : 0), 0)
  const invoiceTotal = inv.final_amount + chargesAmount
  const amountPaid = Math.min(inv.paid_amount, inv.final_amount) + paidCharges
  const balance = Math.max(0, inv.final_amount - inv.paid_amount) + chargesAmount - paidCharges
  const paymentStatus = balance === 0 ? 'paid' : amountPaid === 0 ? 'unpaid' : 'partial'
  const badge           = BADGE[paymentStatus] ?? { bg: '#F7FAFC', text: '#718096' }
  const paidPayments    = payments.filter((p) => p.paid_at)
  const invoiceNumber   = inv.invoice_number ?? inv.booking_ref
  // Prices include tax (VAT Act 2025: VAT, NHIL and GETFund on the same
  // pre-tax value; Tourism Levy 1% of it). Shown only if the property is registered.
  const taxSettings = { vatRegistered: !!isVatRegistered, tourismLevy: !!chargesTourismLevy }
  const hasTax      = chargesTax(taxSettings) && invoiceTotal > 0
  const tax         = inclusiveTaxBreakdown(invoiceTotal, taxSettings)

  return (
    <Document title={`Invoice ${invoiceNumber}`} author={hostelName}>
      <Page size="A4" style={s.page}>

        {/* ── Header ── */}
        <View style={s.header}>
          <View>
            {logoUrl ? (
              <Image src={logoUrl} style={s.logo} />
            ) : (
              <View style={s.logoBox}>
                <Text style={s.logoLetter}>{hostelName.charAt(0)}</Text>
              </View>
            )}
            <Text style={s.hostelName}>{hostelName}</Text>
            {hostelTagline  && <Text style={s.hostelSub}>{hostelTagline}</Text>}
            {hostelAddress  && <Text style={s.hostelSub}>{hostelAddress}</Text>}
            {hostelPhone    && <Text style={s.hostelSub}>{hostelPhone}</Text>}
            {hostelEmail    && <Text style={s.hostelSub}>{hostelEmail}</Text>}
            {tin && <Text style={s.tinText}>TIN: {tin}</Text>}
            {isVatRegistered && vatRegNumber && (
              <Text style={s.tinText}>VAT Reg: {vatRegNumber}</Text>
            )}
          </View>

          <View style={s.invoiceTag}>
            <Text style={s.invoiceType}>{isVatRegistered ? 'VAT Invoice' : 'Invoice'}</Text>
            <Text style={s.invoiceRef}>{invoiceNumber}</Text>
            <Text style={s.invoiceDate}>Issued: {dt(inv.created_at)}</Text>
            <View style={[s.badge, { backgroundColor: badge.bg }]}>
              <Text style={[s.badgeText, { color: badge.text }]}>{paymentStatus}</Text>
            </View>
          </View>
        </View>

        <View style={s.divider} />

        {/* ── Bill to / Room grid ── */}
        <View style={s.grid2}>
          <View style={s.col}>
            <Text style={s.sectionLabel}>Bill To</Text>
            <Text style={s.bold}>
              {occupant?.first_name} {occupant?.last_name}
              {occupant?.other_names ? ` ${occupant.other_names}` : ''}
            </Text>
            {occupant?.student_id  && <Text style={s.muted}>ID: {occupant.student_id}</Text>}
            {occupant?.institution && <Text style={s.muted}>{occupant.institution}</Text>}
            {occupant?.programme   && <Text style={s.muted}>{occupant.programme}</Text>}
            {occupant?.phone       && <Text style={[s.muted, { marginTop: 4 }]}>{occupant.phone}</Text>}
            {occupant?.email       && <Text style={s.muted}>{occupant.email}</Text>}
          </View>

          <View style={s.col}>
            <Text style={s.sectionLabel}>Room Details</Text>
            <Text style={s.bold}>
              Room {room?.room_number}
              {room?.block ? ` — Block ${room.block}` : ''}
              {room?.floor != null ? `, Floor ${room.floor}` : ''}
            </Text>
            <Text style={s.muted}>{categoryName}</Text>
            <Text style={[s.muted, { marginTop: 4 }]}>Check-in:  {dt(inv.check_in_date)}</Text>
            <Text style={s.muted}>Check-out: {dt(inv.check_out_date)}</Text>
            {inv.semester && <Text style={s.muted}>Semester: {inv.semester}</Text>}
          </View>
        </View>

        {/* ── Line items ── */}
        <View style={s.table}>
          <View style={s.tableHeader}>
            <Text style={[s.tableHeaderCell, s.colDesc]}>Description</Text>
            <Text style={[s.tableHeaderCell, s.colAmt]}>Amount (GHS)</Text>
          </View>

          <View style={s.tableRow}>
            <View style={s.colDesc}>
              <Text>Room accommodation — {categoryName}</Text>
              <Text style={{ fontSize: 8, color: '#a0aec0', marginTop: 2 }}>
                {dt(inv.check_in_date)} – {dt(inv.check_out_date)}
              </Text>
            </View>
            <Text style={s.colAmt}>{ghs(inv.total_amount)}</Text>
          </View>

          {inv.discount_amount > 0 && (
            <View style={s.tableRow}>
              <Text style={[s.colDesc, { color: '#718096' }]}>
                Discount{inv.discount_reason ? ` — ${inv.discount_reason}` : ''}
              </Text>
              <Text style={[s.colAmt, { color: '#276749' }]}>−{ghs(inv.discount_amount)}</Text>
            </View>
          )}
          {charges.map((charge) => (
            <View key={charge.id} style={s.tableRow}>
              <View style={s.colDesc}>
                <Text>{charge.description}</Text>
                <Text style={{ fontSize: 8, color: '#a0aec0', marginTop: 2 }}>
                  {charge.quantity} × {ghs(charge.unit_price)}{charge.paid ? ' · paid' : ''}
                </Text>
              </View>
              <Text style={s.colAmt}>{ghs(charge.amount)}</Text>
            </View>
          ))}
        </View>

        {/* ── Totals and tax breakdown (GRA: a line for each tax, and their total) ── */}
        {hasTax && (
          <View style={s.taxBox}>
            <View style={s.taxRow}>
              <Text style={s.taxLabel}>Price before tax</Text>
              <Text style={s.taxValue}>{ghs(tax.net)}</Text>
            </View>
            <View style={s.taxSeparator} />
            {taxSettings.vatRegistered && (
              <>
                <View style={s.taxRow}>
                  <Text style={s.taxLabel}>NHIL (2.5%)</Text>
                  <Text style={s.taxValue}>{ghs(tax.nhil)}</Text>
                </View>
                <View style={s.taxRow}>
                  <Text style={s.taxLabel}>GETFund Levy (2.5%)</Text>
                  <Text style={s.taxValue}>{ghs(tax.getfund)}</Text>
                </View>
                <View style={s.taxRow}>
                  <Text style={s.taxLabel}>VAT (15%)</Text>
                  <Text style={s.taxValue}>{ghs(tax.vat)}</Text>
                </View>
              </>
            )}
            {taxSettings.tourismLevy && (
              <View style={s.taxRow}>
                <Text style={s.taxLabel}>Tourism Levy (1%)</Text>
                <Text style={s.taxValue}>{ghs(tax.tourismLevy)}</Text>
              </View>
            )}
            <View style={s.taxSeparator} />
            <View style={s.taxRow}>
              <Text style={[s.taxLabel, { fontFamily: 'Helvetica-Bold', color: '#1a202c' }]}>Total tax</Text>
              <Text style={[s.taxValue, { fontFamily: 'Helvetica-Bold' }]}>{ghs(tax.totalTax)}</Text>
            </View>
          </View>
        )}

        {/* Paid / Balance */}
        <View style={{ marginTop: 6 }}>
          <View style={[s.totalRow, { borderTop: '1.5pt solid #1a202c', paddingTop: 6, marginTop: 6 }]}>
            <Text style={s.grandLabel}>Grand total</Text>
            <Text style={s.grandValue}>{ghs(invoiceTotal)}</Text>
          </View>
          <View style={s.totalRow}>
            <Text style={[s.totalLabel, { color: '#276749' }]}>Amount paid</Text>
            <Text style={[s.totalValue, { color: '#276749' }]}>{ghs(amountPaid)}</Text>
          </View>
          {balance > 0 && (
            <View style={s.totalRow}>
              <Text style={s.balanceLabel}>Balance due</Text>
              <Text style={s.balanceValue}>{ghs(balance)}</Text>
            </View>
          )}
        </View>

        {/* ── Payment history ── */}
        {paidPayments.length > 0 && (
          <View style={s.pmtSection}>
            <Text style={s.sectionLabel}>Payment History</Text>
            {paidPayments.map((p) => (
              <View key={p.id} style={s.pmtRow}>
                <Text style={{ color: '#718096' }}>{p.paid_at ? dt(p.paid_at) : '—'}</Text>
                <Text>{methodLabel(p.method)}</Text>
                {p.reference
                  ? <Text style={{ color: '#a0aec0', fontSize: 8 }}>Ref: {p.reference}</Text>
                  : <Text> </Text>}
                <Text style={{ fontFamily: 'Helvetica-Bold', color: '#276749' }}>{ghs(p.amount)}</Text>
              </View>
            ))}
          </View>
        )}

        {/* ── GRA compliance notice ── */}
        <View style={s.graBox} wrap={false}>
          <Text style={s.graText}>
            {hasTax
              ? `Prices include ${[
                  taxSettings.vatRegistered ? 'VAT (15%), NHIL (2.5%) and GETFund Levy (2.5%) under the Value Added Tax Act, 2025 (Act 1151)' : null,
                  taxSettings.tourismLevy ? 'the Tourism Levy (1%) under the Tourism Act, 2011 (Act 817)' : null,
                ].filter(Boolean).join(', and ')}, each worked out on the price before tax. `
              : 'No VAT or levies are charged on this invoice. '}
            {[tin ? `TIN: ${tin}.` : null, isVatRegistered && vatRegNumber ? `VAT Reg. No: ${vatRegNumber}.` : null, chargesTourismLevy && gtaLicence ? `GTA Licence: ${gtaLicence}.` : null].filter(Boolean).join(' ')}
            {' '}This is a computer-generated document and does not require a signature.
          </Text>
        </View>

        {/* ── Footer ── */}
        <View style={s.footer} fixed>
          <Text>{hostelName} — Confidential</Text>
          <Text>{invoiceNumber}</Text>
          <Text>Thank you for your payment.</Text>
        </View>

      </Page>
    </Document>
  )
}
