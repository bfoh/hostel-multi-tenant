/**
 * "Hostels near <campus>" guides: what students actually pay, from public
 * sources only. Every figure here was read on its source page on
 * 2026-12-19 (university fee schedules, operators' own statements, news
 * reports). Rules for editing:
 *   - No estimates. A price goes in only with a source a reader can open.
 *   - Say the period (year or semester) only when the source does.
 *   - Listing-site prices (sites that don't say where prices come from)
 *     are left out.
 *   - When sources disagree, give the operator's own figure and say so.
 * Update CHECKED when the figures are checked again.
 */

export const GUIDES_CHECKED = '2026-12-19'

export type Period = 'year' | 'semester' | 'unstated'

export type GuideSource = {
  id: string
  publisher: string
  title: string
  /** ISO date the source was published or dated. */
  date: string
  url: string
}

export type GuidePrice = {
  room: string
  /** Cedis. A range is [low, high]. */
  ghs: number | [number, number]
  period: Period
}

export type GuideProperty = {
  name: string
  /** Where it is, as the source or common use puts it. */
  where?: string
  /** What the price covers or who stated it, when the source says. */
  note?: string
  prices: GuidePrice[]
  source: string
}

export type CampusGuide = {
  slug: string
  /** Short name used in headings, e.g. "KNUST". */
  campus: string
  /** Full name, for the first mention and structured data. */
  university: string
  city: string
  region: string
  title: string
  description: string
  lead: string
  /** Three numbers that answer "how much?" at a glance. */
  glance: Array<{ label: string; value: string; detail: string }>
  official: { intro: string; rows: GuideProperty[] } | { missing: string }
  private: { intro: string; rows: GuideProperty[] }
  /** Neighbourhoods students live in. */
  areas: string[]
  /** Towns whose Beddilo hostels count as near this campus. */
  towns: string[]
  faqs: Array<{ q: string; a: string }>
  /** Other guides worth a look from this one. */
  related: string[]
  sources: GuideSource[]
}

const SOURCES = {
  graphicFreeze: {
    id: 'graphic-freeze',
    publisher: 'Graphic Online',
    title: 'Suspend hostel fee hikes now, Rent Commissioner directs tertiary school operators',
    date: '2026-05-21',
    url: 'https://www.graphic.com.gh/news/general-news/ghana-news-suspend-hostel-fee-hikes-now-rent-commissioner-directs-tertiary-school-operators.html',
  },
  yenFreshers: {
    id: 'yen-freshers',
    publisher: 'YEN',
    title: 'Hostel prices at KNUST and UG: what freshers’ parents should expect',
    date: '2026-09-17',
    url: 'https://yen.com.gh/education/312114-hostel-prices-knust-ug-freshers-parents-expect/',
  },
  starrKnust: {
    id: 'starr-knust',
    publisher: 'Starr FM',
    title: 'Rent Control Commission inspects KNUST hostels',
    date: '2026-05-09',
    url: 'https://starrfm.com.gh/rent-control-commission-knust-hostel-fees/',
  },
  knustFees: {
    id: 'knust-fees',
    publisher: 'KNUST',
    title: 'Fees for the 2025/2026 academic year (provisional): undergraduate regular freshmen',
    date: '2025-11-01',
    url: 'https://www.knust.edu.gh/sites/default/files/2025-11/UNDERGRADUATES%20REGULAR%20FRESHERS.pdf',
  },
  ugHalls: {
    id: 'ug-halls',
    publisher: 'University of Ghana',
    title: 'Provisional schedule of residential fees, 2025–2026 academic year',
    date: '2025-12-01',
    url: 'https://www.ug.edu.gh/aad/sites/academic.ug.edu.gh/files/2025-12/2025_26%20TRADITIONAL%20HALLS%20Fees.pdf',
  },
  ugel: {
    id: 'ugel',
    publisher: 'University of Ghana Enterprises Ltd (UGEL)',
    title: 'Schedule of fees for the 2026/2027 academic year',
    date: '2026-10-01',
    url: 'https://www.ug.edu.gh/aad/sites/academic.ug.edu.gh/files/2026-10/2026-27_UGEL_HOSTELS_Fees.pdf',
  },
  ghl: {
    id: 'ghl',
    publisher: 'Ghana Hostels Limited',
    title: 'Media release: response to the Acting Rent Commissioner',
    date: '2026-05-13',
    url: 'https://www.adomonline.com/wp-content/uploads/2026/05/Media-Release-GHL.pdf',
  },
  upsa: {
    id: 'upsa',
    publisher: 'UPSA',
    title: 'Hostel fees per semester stay (2nd semester, 2025/2026)',
    date: '2025-12-04',
    url: 'https://upsa.edu.gh/?p=27146',
  },
} satisfies Record<string, GuideSource>

const FREEZE_FAQ = {
  q: 'Can hostels raise fees for 2026/27?',
  a: 'In May 2026 the Rent Commissioner and the Rent Control Department asked hostel operators to put a temporary hold on increases for the 2026/2027 academic year until further notice (Graphic Online, 21 May 2026). If a hostel asks for more than last year, ask why, and you can report it to the Rent Control Department.',
}

export const CAMPUS_GUIDES: CampusGuide[] = [
  {
    slug: 'hostels-near-knust',
    campus: 'KNUST',
    university: 'Kwame Nkrumah University of Science and Technology',
    city: 'Kumasi',
    region: 'Ashanti',
    title: 'Hostels near KNUST: prices and areas (2026)',
    description: 'What students pay near KNUST: hall fees from KNUST’s own schedule, private hostel prices from published reports, and the areas students live in.',
    lead: 'A room in a KNUST hall costs about GH₵2,200 a year. Private hostels in Ayeduase, Kotei and Bomso charge from about GH₵4,600 to GH₵20,000 a year, depending on how many share a room.',
    glance: [
      { label: 'KNUST hall, freshers', value: 'GH₵2,168', detail: 'a year, all residential fees (2025/26)' },
      { label: 'Private, 4 in a room', value: 'GH₵4,600–9,000', detail: 'per student, as reported in 2026' },
      { label: 'Private, own room', value: 'GH₵7,300–20,000', detail: 'per student, as reported in 2026' },
    ],
    official: {
      intro: 'KNUST’s halls are the cheapest option, but places are limited. For freshers in 2025/26 the residential fees came to GH₵2,168 for the year.',
      rows: [
        {
          name: 'KNUST halls of residence (freshers)',
          where: 'On campus',
          note: 'Residential facility user fee GH₵1,844, hall dues GH₵78, hall development fund GH₵60, generator fuel GH₵100 and hall ICT fee GH₵85. Provisional fees for the 2025/26 academic year.',
          prices: [{ room: 'Total residential fees', ghs: 2168, period: 'year' }],
          source: SOURCES.knustFees.id,
        },
      ],
    },
    private: {
      intro: 'Few KNUST-area hostels publish their prices. These are the figures we could find in published reports. Graphic Online put off-campus rooms for four at more than GH₵5,000 per student.',
      rows: [
        {
          name: 'A private hostel in Ayeduase',
          where: 'Ayeduase',
          note: 'Rate card for 2026/27 reported by YEN; the hostel is not named.',
          prices: [
            { room: '4 in a room', ghs: 4600, period: 'year' },
            { room: '3 in a room', ghs: 5600, period: 'year' },
            { room: '2 in a room', ghs: 6800, period: 'year' },
            { room: 'Own room, no kitchen', ghs: 7300, period: 'year' },
            { room: 'Own room with kitchen', ghs: 9800, period: 'year' },
          ],
          source: SOURCES.yenFreshers.id,
        },
        {
          name: 'Victory Towers Hostel',
          note: 'What students told Rent Control inspectors they pay. The report doesn’t give the academic year.',
          prices: [
            { room: '4 in a room', ghs: 9000, period: 'unstated' },
            { room: '3 in a room', ghs: 10000, period: 'unstated' },
            { room: '2 in a room', ghs: 14000, period: 'unstated' },
            { room: 'Own room', ghs: 20000, period: 'unstated' },
          ],
          source: SOURCES.starrKnust.id,
        },
        {
          name: 'Liendavel Hot Hostel',
          note: 'What students told Rent Control inspectors they pay. The report doesn’t give the academic year.',
          prices: [
            { room: '3 in a room', ghs: 9500, period: 'unstated' },
            { room: '2 in a room', ghs: 13000, period: 'unstated' },
            { room: 'Own room', ghs: 20000, period: 'unstated' },
          ],
          source: SOURCES.starrKnust.id,
        },
      ],
    },
    areas: ['Ayeduase', 'Ayeduase New Site', 'Kotei', 'Bomso', 'Ayigya', 'Kentinkrono', 'Boadi', 'Twumduase', 'Ahinsan'],
    towns: ['Kumasi', 'Ayeduase', 'Kotei', 'Bomso', 'Ayigya', 'Kentinkrono', 'Boadi', 'Twumduase', 'Ahinsan'],
    faqs: [
      {
        q: 'How much is a hostel near KNUST?',
        a: 'In published 2026 reports, private hostels near KNUST charge about GH₵4,600 to GH₵9,000 per student for a room shared by four, and GH₵7,300 to GH₵20,000 for your own room, usually for the academic year. A KNUST hall costs much less: GH₵2,168 in residential fees for freshers in 2025/26.',
      },
      {
        q: 'Which areas near KNUST do students live in?',
        a: 'Most private hostels are in Ayeduase and Ayeduase New Site, Kotei, Bomso and Ayigya, close to the university’s gates. Kentinkrono, Boadi and Twumduase are further out and often cheaper.',
      },
      FREEZE_FAQ,
    ],
    related: ['hostels-near-legon', 'hostels-near-ucc'],
    sources: [SOURCES.knustFees, SOURCES.yenFreshers, SOURCES.starrKnust, SOURCES.graphicFreeze],
  },
  {
    slug: 'hostels-near-legon',
    campus: 'Legon',
    university: 'University of Ghana',
    city: 'Accra',
    region: 'Greater Accra',
    title: 'Hostels near Legon (UG): prices and areas (2026)',
    description: 'What students pay at and near the University of Ghana, Legon: hall and UGEL hostel fees from UG’s schedules, Pentagon’s own prices, and nearby areas.',
    lead: 'A bed in a University of Ghana traditional hall costs GH₵2,250 a year (GH₵2,500 for freshers). Hostels run by UG Enterprises charge undergraduates GH₵5,060 to GH₵10,782, and the private hostels in 2026 reports charge from GH₵5,500 to GH₵20,000.',
    glance: [
      { label: 'Traditional hall', value: 'GH₵2,250', detail: 'a year, continuing students (2025/26)' },
      { label: 'Diaspora halls (UGEL)', value: 'GH₵8,050', detail: 'a year, undergraduates (2026/27)' },
      { label: 'Pentagon, 4 in a room', value: 'GH₵7,392–8,876', detail: 'a year, Old and New Pentagon' },
    ],
    official: {
      intro: 'University of Ghana halls and the hostels run by UG Enterprises (UGEL) publish their fees. All prices below are for local students, per academic year.',
      rows: [
        {
          name: 'Traditional halls',
          where: 'Legon, Akuafo, Commonwealth, Volta and Mensah Sarbah halls',
          note: 'Provisional 2025/26 fees. Ghanaian freshers also pay a one-off GH₵100 generator levy and a one-off GH₵300 electronic access fee.',
          prices: [
            { room: 'Continuing students', ghs: 2250, period: 'year' },
            { room: 'Freshers', ghs: 2500, period: 'year' },
          ],
          source: SOURCES.ugHalls.id,
        },
        {
          name: 'Diaspora halls',
          where: 'Alex Adum Kwapong, Hilla Limann, Jean Nelson Aka and Elizabeth F. Sey halls',
          note: 'Self-contained rooms, 2026/27. Graduate students pay GH₵16,100.',
          prices: [{ room: 'Undergraduates', ghs: 8050, period: 'year' }],
          source: SOURCES.ugel.id,
        },
        {
          name: 'Diamond Jubilee Hall',
          note: 'Residential facility user fee, 2026/27.',
          prices: [
            { room: '4 in a room', ghs: 6952, period: 'year' },
            { room: '2 in a room, en-suite', ghs: 11594, period: 'year' },
            { room: 'Own room, shared bathroom', ghs: 18468, period: 'year' },
            { room: 'Own room, en-suite', ghs: 19800, period: 'year' },
          ],
          source: SOURCES.ugel.id,
        },
        {
          name: 'Other UGEL hostels',
          note: '2026/27, undergraduates.',
          prices: [
            { room: 'Jubilee Hall, shared facilities', ghs: 5176, period: 'year' },
            { room: 'Mensah Sarbah Hall C/D, Akuafo Annex C', ghs: 5060, period: 'year' },
            { room: 'International Students Hostel, double', ghs: 7068, period: 'year' },
            { room: 'International Students Hostel, single', ghs: 10782, period: 'year' },
          ],
          source: SOURCES.ugel.id,
        },
      ],
    },
    private: {
      intro: 'Private hostels on and around campus. Pentagon’s prices are the operator’s own; the others are from a Graphic Online report that doesn’t say which academic year they apply to.',
      rows: [
        {
          name: 'Pentagon Hostel',
          where: 'On campus (run by Ghana Hostels Ltd)',
          note: 'Includes water, an electricity quota and GH₵100 JCR dues, says the operator. Graphic Online reported lower figures (GH₵5,599 Old, GH₵6,663 New); the operator’s own figures are shown.',
          prices: [
            { room: '4 in a room, Old Pentagon', ghs: 7392, period: 'year' },
            { room: '4 in a room, New Pentagon', ghs: 8876, period: 'year' },
          ],
          source: SOURCES.ghl.id,
        },
        {
          name: 'Bani Hostel',
          prices: [{ room: '4 in a self-contained room', ghs: 5500, period: 'unstated' }],
          source: SOURCES.graphicFreeze.id,
        },
        {
          name: 'James Topp Nelson Yankah Hall',
          prices: [{ room: '4 in a self-contained room', ghs: 8260, period: 'unstated' }],
          source: SOURCES.graphicFreeze.id,
        },
        {
          name: 'Evandy Hostel',
          prices: [{ room: 'Depending on the room', ghs: [7800, 20000], period: 'unstated' }],
          source: SOURCES.graphicFreeze.id,
        },
      ],
    },
    areas: ['East Legon', 'West Legon', 'North Legon', 'Okponglo', 'Bawaleshie', 'Haatso', 'Atomic', 'Madina', 'Kwabenya', 'Adenta'],
    towns: ['Legon', 'East Legon', 'West Legon', 'North Legon', 'Okponglo', 'Bawaleshie', 'Haatso', 'Atomic', 'Madina', 'Kwabenya', 'Adenta'],
    faqs: [
      {
        q: 'How much does a hall at the University of Ghana cost?',
        a: 'A traditional hall (Legon, Akuafo, Commonwealth, Volta or Mensah Sarbah) costs GH₵2,250 a year for continuing students and GH₵2,500 for freshers (provisional 2025/26 fees). UGEL’s Diaspora halls cost GH₵8,050 a year for undergraduates in 2026/27.',
      },
      {
        q: 'How much is Pentagon Hostel?',
        a: 'Ghana Hostels Ltd, which runs Pentagon, says a place in a room for four costs GH₵7,392 a year at Old Pentagon and GH₵8,876 at New Pentagon, including water, an electricity quota and GH₵100 JCR dues (media release, 13 May 2026).',
      },
      {
        q: 'Which areas near Legon do students live in?',
        a: 'Off campus, students live in East, West and North Legon, Okponglo and Bawaleshie, and further out in Haatso, Atomic, Madina, Kwabenya and Adenta, where rooms are often cheaper but the trip is longer.',
      },
      FREEZE_FAQ,
    ],
    related: ['hostels-near-upsa', 'hostels-near-knust'],
    sources: [SOURCES.ugHalls, SOURCES.ugel, SOURCES.ghl, SOURCES.graphicFreeze],
  },
  {
    slug: 'hostels-near-ucc',
    campus: 'UCC',
    university: 'University of Cape Coast',
    city: 'Cape Coast',
    region: 'Central',
    title: 'Hostels near UCC Cape Coast: prices and areas',
    description: 'What students pay for hostels at and near the University of Cape Coast, from published 2026 reports, and the areas around campus students live in.',
    lead: 'Private hostels near the University of Cape Coast charge between GH₵4,000 and GH₵7,000 for the year, according to a 2026 Graphic Online report. At the Superannuation Hostel, a place in a room for four was GH₵4,500 for the year.',
    glance: [
      { label: 'Private hostels, typical', value: 'GH₵4,000–7,000', detail: 'for the year, as reported in 2026' },
      { label: 'Superannuation, 4 in a room', value: 'GH₵4,500', detail: 'for the year, as reported in 2026' },
      { label: 'Ghana Hostels UCC, 2 in a room', value: 'GH₵6,999', detail: 'for the academic year, as reported in 2026' },
    ],
    official: {
      missing: 'We couldn’t find UCC’s hall fees on a public page. Students see them in the UCC student portal, so check there before comparing with private hostels.',
    },
    private: {
      intro: 'Prices reported by Graphic Online in May 2026. The report doesn’t name the academic year they apply to.',
      rows: [
        {
          name: 'Superannuation (SSNIT) Hostel',
          where: 'At UCC',
          prices: [
            { room: '4 in a room', ghs: 4500, period: 'year' },
            { room: '2 in a room', ghs: 9000, period: 'unstated' },
          ],
          source: SOURCES.graphicFreeze.id,
        },
        {
          name: 'Ghana Hostels, UCC',
          where: 'At UCC',
          prices: [{ room: '2 in a room', ghs: 6999, period: 'year' }],
          source: SOURCES.graphicFreeze.id,
        },
        {
          name: 'Other private hostels near UCC',
          prices: [{ room: 'Typical range', ghs: [4000, 7000], period: 'year' }],
          source: SOURCES.graphicFreeze.id,
        },
      ],
    },
    areas: ['Amamoma', 'Kwaprow', 'Apewosika', 'Ayensu', 'Pedu', 'Abura', 'Science (New Site)'],
    towns: ['Cape Coast', 'Amamoma', 'Kwaprow', 'Apewosika', 'Ayensu', 'Pedu', 'Abura'],
    faqs: [
      {
        q: 'How much is a hostel near UCC?',
        a: 'Graphic Online reported in May 2026 that private hostels near the University of Cape Coast charge between GH₵4,000 and GH₵7,000 for the year. At UCC, the Superannuation Hostel charged GH₵4,500 for the year for a room shared by four and GH₵9,000 for a room shared by two, and Ghana Hostels charged GH₵6,999 for the academic year for a room shared by two.',
      },
      {
        q: 'Which areas near UCC do students live in?',
        a: 'Most private hostels are in Amamoma, Kwaprow and Apewosika, next to the campus, and in Ayensu, Pedu and Abura a little further away.',
      },
      FREEZE_FAQ,
    ],
    related: ['hostels-near-knust', 'hostels-near-legon'],
    sources: [SOURCES.graphicFreeze],
  },
  {
    slug: 'hostels-near-upsa',
    campus: 'UPSA',
    university: 'University of Professional Studies, Accra',
    city: 'Accra',
    region: 'Greater Accra',
    title: 'Hostels near UPSA: hostel fees and areas (2026)',
    description: 'UPSA’s own hostel fees per semester from the university’s notices, and the areas near UPSA in Accra where students rent private rooms.',
    lead: 'UPSA’s own hostels charge from GH₵2,070 a semester for a room shared by four, including a refundable deposit and hall dues. Private rooms nearby are in Okponglo, East Legon and Madina.',
    glance: [
      { label: 'UPSA Hostel A, 4 in a room', value: 'GH₵2,070', detail: 'a semester, all charges (2025/26)' },
      { label: 'UPSA hostels, 2 in a room', value: 'GH₵5,700–7,105', detail: 'a semester, all charges (2025/26)' },
      { label: 'Included in those totals', value: 'GH₵260', detail: 'GH₵200 refundable deposit and GH₵60 hall dues' },
    ],
    official: {
      intro: 'UPSA prices its hostels per semester. These are the totals for continuing students (levels 200–400) for the second semester of 2025/26, each including a GH₵200 refundable damage deposit and GH₵60 hall dues.',
      rows: [
        {
          name: 'UPSA Hostel A',
          prices: [
            { room: '4 in a room', ghs: 2070, period: 'semester' },
            { room: '2 in a room', ghs: 5700, period: 'semester' },
          ],
          source: SOURCES.upsa.id,
        },
        {
          name: 'Matthew Opoku Prempeh Hostel',
          prices: [
            { room: '4 in a room', ghs: 2510, period: 'semester' },
            { room: '2 in a room', ghs: 6995, period: 'semester' },
          ],
          source: SOURCES.upsa.id,
        },
        {
          name: 'Amon Kotei Hostel',
          prices: [
            { room: '4 in a room', ghs: 2620, period: 'semester' },
            { room: '2 in a room', ghs: 7105, period: 'semester' },
          ],
          source: SOURCES.upsa.id,
        },
      ],
    },
    private: {
      intro: 'We didn’t find private hostel prices near UPSA from a source we could check, so none are listed here. UPSA is next to the University of Ghana, and many students rent in the same areas: see the Legon guide for prices there.',
      rows: [],
    },
    areas: ['Okponglo', 'East Legon', 'Bawaleshie', 'Madina', 'Haatso', 'Atomic', 'Adenta'],
    towns: ['Okponglo', 'East Legon', 'Bawaleshie', 'Legon', 'Madina', 'Haatso', 'Atomic', 'Adenta'],
    faqs: [
      {
        q: 'How much are UPSA hostel fees?',
        a: 'For the second semester of 2025/26, UPSA charged continuing students GH₵2,070 (Hostel A), GH₵2,510 (Matthew Opoku Prempeh) or GH₵2,620 (Amon Kotei) for a room shared by four, and GH₵5,700 to GH₵7,105 for a room shared by two. Each total includes a GH₵200 refundable deposit and GH₵60 hall dues.',
      },
      {
        q: 'Are UPSA hostel fees per semester or per year?',
        a: 'Per semester. UPSA’s notices give the charge for one semester’s stay, so a full year costs about twice as much.',
      },
      FREEZE_FAQ,
    ],
    related: ['hostels-near-legon', 'hostels-near-knust'],
    sources: [SOURCES.upsa, SOURCES.graphicFreeze],
  },
]

export function guideBySlug(slug: string): CampusGuide | undefined {
  return CAMPUS_GUIDES.find((g) => g.slug === slug)
}

export function formatCedis(ghs: number | [number, number]): string {
  const f = (n: number) => `GH₵${n.toLocaleString('en-GH')}`
  return Array.isArray(ghs) ? `${f(ghs[0])}–${ghs[1].toLocaleString('en-GH')}` : f(ghs)
}

export const PERIOD_LABEL: Record<Period, string> = {
  year: 'a year',
  semester: 'a semester',
  unstated: 'period not stated',
}

/** Whether a Beddilo listing's town counts as near a guide's campus. */
export function nearCampus(guide: CampusGuide, town: string | null | undefined): boolean {
  const t = (town ?? '').trim().toLowerCase()
  return !!t && guide.towns.some((g) => g.toLowerCase() === t)
}

/** "University of Ghana, Accra", without repeating a city the name already has. */
export function universityAndCity(guide: Pick<CampusGuide, 'university' | 'city'>): string {
  return guide.university.endsWith(guide.city) ? guide.university : `${guide.university}, ${guide.city}`
}
