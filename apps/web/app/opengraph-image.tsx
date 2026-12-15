import { ImageResponse } from 'next/og'
import { SITE_DOMAIN } from '@/lib/brand'
import { B_OUTER, LETTERS, PEACH, PILLOW, SLOT, VIOLET } from '@/components/brand/beddilo-logo'

export const runtime = 'edge'

export const alt =
  'Beddilo — a world of stays. Find your stay. Feel at home. Hotels, student hostels and apartments in one place.'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

const TEAL = '#6240E3'
const IVORY = '#F7F5FB'
const AMBER = '#FDC58A'

export default async function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px 72px',
          background:
            'radial-gradient(circle at 88% 0%, rgba(242,185,90,0.28), transparent 50%),' +
            'radial-gradient(circle at 0% 100%, rgba(234,128,107,0.24), transparent 55%),' +
            `linear-gradient(160deg, #4F2FC6 0%, ${TEAL} 50%, #1A1033 100%)`,
          color: IVORY,
          fontFamily: 'sans-serif',
        }}
      >
        {/* Logo — geometry from components/brand/beddilo-logo.tsx */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <svg width="350" height="95" viewBox="137 98 1929 525">
            <path fill="#FFFFFF" d={SLOT} />
            <path fill={VIOLET} fillRule="evenodd" d={B_OUTER + SLOT} />
            <path fill={PEACH} d={PILLOW} />
            <path fill={IVORY} d={LETTERS} />
          </svg>
          <div style={{ display: 'flex', fontSize: 20, letterSpacing: 8, color: AMBER, fontWeight: 600 }}>
            A WORLD OF STAYS
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', fontSize: 80, lineHeight: 1.05, letterSpacing: -2, fontWeight: 700 }}>
            Find your stay. Feel at home.
          </div>
          <div
            style={{
              display: 'flex',
              marginTop: 24,
              fontSize: 28,
              lineHeight: 1.4,
              color: 'rgba(247,242,233,0.78)',
              maxWidth: 900,
            }}
          >
            Discover hotels, student hostels, apartments and beautiful getaways — all in one place.
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingTop: 28,
            borderTop: '1px solid rgba(247,242,233,0.18)',
          }}
        >
          <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
            <Pill text="Hotels" />
            <Pill text="Student hostels" />
            <Pill text="Apartments" />
          </div>
          <div style={{ display: 'flex', fontSize: 20, color: AMBER, letterSpacing: 2, fontWeight: 600 }}>
            {SITE_DOMAIN}
          </div>
        </div>
      </div>
    ),
    { ...size },
  )
}

function Pill({ text }: { text: string }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        padding: '8px 18px',
        borderRadius: 999,
        border: '1px solid rgba(242,185,90,0.5)',
        background: 'rgba(26,16,51,0.45)',
        fontSize: 20,
        color: IVORY,
      }}
    >
      {text}
    </div>
  )
}
