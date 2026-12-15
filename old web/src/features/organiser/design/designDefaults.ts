import type { EventItem } from '../../../types'

export const TITLE_FONTS = [
  { label: 'Abril Fatface (bold display)', value: "'Abril Fatface', serif" },
  { label: 'Playfair Display', value: "'Playfair Display', serif" },
  { label: 'Cinzel (classic capitals)', value: "'Cinzel', serif" },
  { label: 'Cormorant Garamond', value: "'Cormorant Garamond', serif" },
  { label: 'Lobster', value: "'Lobster', cursive" },
  { label: 'Montserrat', value: "'Montserrat', sans-serif" },
]
export const SCRIPT_FONTS = [
  { label: 'Parisienne', value: "'Parisienne', cursive" },
  { label: 'Great Vibes', value: "'Great Vibes', cursive" },
  { label: 'Allura', value: "'Allura', cursive" },
  { label: 'Dancing Script', value: "'Dancing Script', cursive" },
  { label: 'Lobster', value: "'Lobster', cursive" },
]
export const NAME_FONTS = [
  { label: 'Montserrat (bold)', value: "'Montserrat', sans-serif" },
  { label: 'Poppins (bold)', value: "'Poppins', sans-serif" },
  { label: 'Playfair Display', value: "'Playfair Display', serif" },
  { label: 'Cinzel', value: "'Cinzel', serif" },
  { label: 'Abril Fatface', value: "'Abril Fatface', serif" },
]
export const BODY_FONTS = [
  { label: 'Cormorant Garamond', value: "'Cormorant Garamond', serif" },
  { label: 'Playfair Display', value: "'Playfair Display', serif" },
  { label: 'Montserrat', value: "'Montserrat', sans-serif" },
  { label: 'Poppins', value: "'Poppins', sans-serif" },
]

export interface Preset { id: string; name: string; panel: string; wine: string; gold: string; paper: string }
export const PRESETS: Preset[] = [
  { id: 'wine_gold', name: 'Wine and gold', panel: '#7a1236', wine: '#a50f4e', gold: '#a67c1e', paper: '#fffcf0' },
  { id: 'navy_gold', name: 'Navy and gold', panel: '#14275a', wine: '#1e3a8a', gold: '#b8902f', paper: '#fbfaf5' },
  { id: 'emerald_gold', name: 'Emerald and gold', panel: '#0f4d3a', wine: '#146c4f', gold: '#b08a2e', paper: '#fbfdf7' },
  { id: 'blush_rose', name: 'Blush and rose gold', panel: '#9d3b54', wine: '#c0476b', gold: '#b7855a', paper: '#fff8f6' },
  { id: 'black_gold', name: 'Black and gold', panel: '#1c1c1f', wine: '#2b2b30', gold: '#c49a35', paper: '#fffdf8' },
]

export interface CardTexts {
  monogram: string; year: string; familiesLabel: string; familyA: string; familyB: string
  invite: string; title: string; childrenLabel: string
  groomSub: string; groomName: string; brideSub: string; brideName: string
  dateDay: string; dateText: string; dateYear: string; time: string; venue: string
  rsvpTitle: string; rsvp: string; colorTitle: string; colors: string; quote: string; hashtag: string
}
export interface CardStyle {
  preset: string; panel: string; wine: string; gold: string; paper: string
  fonts: { title: string; script: string; names: string; body: string }
}
export interface CardDesign { texts: CardTexts; style: CardStyle }

const ordinal = (n: number) => {
  const s = ['th', 'st', 'nd', 'rd'], v = n % 100
  return n + (s[(v - 20) % 10] || s[v] || s[0])
}
const time12 = (t: string | null) => {
  if (!t) return ''
  const [h, m] = t.split(':').map(Number)
  return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''}${h < 12 ? 'AM' : 'PM'}`
}

/** Starting card, pre-filled from the event the organiser already created. */
export function defaultDesign(e?: EventItem): CardDesign {
  const d = e?.date ? new Date(e.date + 'T00:00:00') : null
  const p = PRESETS[0]
  return {
    texts: {
      monogram: e?.title ? e.title.split(/[\s&]+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') : 'NJ',
      year: d ? String(d.getFullYear()) : '2026',
      familiesLabel: 'The families of',
      familyA: 'Mr. Hamisi Juma\nMrs. Rehema Juma',
      familyB: 'Mr. Peter Mushi\nMrs. Grace Mushi',
      invite: 'request the honour of your presence at the',
      title: e?.category === 'wedding' || !e ? 'Wedding\nCeremony' : e.title.replace(/\s+/, '\n'),
      childrenLabel: 'of their children',
      groomSub: 'Said Juma', groomName: 'John', brideSub: 'Amina Mushi', brideName: 'Neema',
      dateDay: d ? d.toLocaleDateString('en-GB', { weekday: 'long' }) : 'Saturday',
      dateText: d ? `${ordinal(d.getDate())} ${d.toLocaleDateString('en-GB', { month: 'short' }).toUpperCase()}.` : '12TH DEC.',
      dateYear: d ? String(d.getFullYear()) : '2026',
      time: time12(e?.start_time ?? null) || '4PM',
      venue: [e?.venue, e?.address].filter(Boolean).join('\n') || 'Serena Hotel\nDar es Salaam',
      rsvpTitle: 'R.S.V.P', rsvp: 'Rehema\n0713 000 111\nPeter\n0714 000 222',
      colorTitle: 'Colour of the day', colors: 'Gold, White, Wine',
      quote: 'To everything there is time and season. God did it at His own time. His banner over us is love.',
      hashtag: '#NJ2026',
    },
    style: { preset: p.id, panel: p.panel, wine: p.wine, gold: p.gold, paper: p.paper,
      fonts: { title: TITLE_FONTS[0].value, script: SCRIPT_FONTS[0].value, names: NAME_FONTS[0].value, body: BODY_FONTS[0].value } },
  }
}

/** Saved values win; anything missing falls back to the defaults. */
export function mergeDesign(base: CardDesign, saved: Record<string, unknown> | undefined): CardDesign {
  const s = (saved ?? {}) as { texts?: Partial<CardTexts>; style?: Partial<CardStyle> }
  return {
    texts: { ...base.texts, ...(s.texts ?? {}) },
    style: { ...base.style, ...(s.style ?? {}), fonts: { ...base.style.fonts, ...(s.style?.fonts ?? {}) } },
  }
}

export const TEXT_FIELDS: { key: keyof CardTexts; label: string; multiline?: boolean; group: string }[] = [
  { group: 'Top', key: 'monogram', label: 'Initials in the badge' },
  { group: 'Top', key: 'year', label: 'Year in the badge' },
  { group: 'Families', key: 'familiesLabel', label: 'Opening line' },
  { group: 'Families', key: 'familyA', label: 'First family (one name per line)', multiline: true },
  { group: 'Families', key: 'familyB', label: 'Second family (one name per line)', multiline: true },
  { group: 'Families', key: 'invite', label: 'Invitation sentence' },
  { group: 'Title', key: 'title', label: 'Big title (use a new line to split)', multiline: true },
  { group: 'Title', key: 'childrenLabel', label: 'Small line under the title' },
  { group: 'Couple', key: 'groomSub', label: 'First person: full names' },
  { group: 'Couple', key: 'groomName', label: 'First person: name shown big' },
  { group: 'Couple', key: 'brideSub', label: 'Second person: full names' },
  { group: 'Couple', key: 'brideName', label: 'Second person: name shown big' },
  { group: 'When and where', key: 'dateDay', label: 'Day of the week' },
  { group: 'When and where', key: 'dateText', label: 'Date' },
  { group: 'When and where', key: 'dateYear', label: 'Year under the date' },
  { group: 'When and where', key: 'time', label: 'Time' },
  { group: 'When and where', key: 'venue', label: 'Venue and address', multiline: true },
  { group: 'Bottom', key: 'rsvpTitle', label: 'Contact heading' },
  { group: 'Bottom', key: 'rsvp', label: 'Contact names and phones', multiline: true },
  { group: 'Bottom', key: 'colorTitle', label: 'Dress colour heading' },
  { group: 'Bottom', key: 'colors', label: 'Colours (separate with commas)' },
  { group: 'Bottom', key: 'quote', label: 'Quote or message', multiline: true },
  { group: 'Bottom', key: 'hashtag', label: 'Hashtag' },
]
