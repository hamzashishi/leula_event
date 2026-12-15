import type { EventItem } from '../../../../types'
import { font } from '../fonts'
import { measureTextHeight } from '../measure'
import { CARD_H, CARD_W, emptyBackground, type Background, type CardDoc, type DecoEl, type El, type ImageEl, type QrEl, type ShapeEl, type ShapeKind, type TextEl } from '../types'
import { decoDef } from '../decorations'

let n = 0
const nid = () => `t${Date.now().toString(36)}${(n++).toString(36)}`
const base = { rotation: 0, opacity: 1 }

type TOpts = Partial<Omit<TextEl, 'fontFamily'>> & { font?: string }
export function T(text: string, x: number, y: number, w: number, o: TOpts = {}): TextEl {
  const { font: f, ...rest } = o
  const el: TextEl = {
    id: nid(), type: 'text', x, y, w, h: 0, ...base, text, fontFamily: font(f ?? 'Montserrat'), fontSize: 16, fontWeight: 400,
    italic: false, color: '#222222', align: 'center', lineHeight: 1.2, letterSpacing: 0, uppercase: false,
    shadowColor: '', shadowBlur: 0, ...rest,
  }
  el.h = measureTextHeight(el)
  return el
}
export function S(shape: ShapeKind, x: number, y: number, w: number, h: number, o: Partial<ShapeEl> = {}): ShapeEl {
  return { id: nid(), type: 'shape', shape, x, y, w, h, ...base, fill: '#cccccc', gradientTo: '', gradientAngle: 90,
    stroke: '#000000', strokeWidth: 0, radius: 0, ...o }
}
export function D(deco: string, x: number, y: number, w: number, h: number, o: Partial<DecoEl> = {}): DecoEl {
  const d = decoDef(deco)
  return { id: nid(), type: 'deco', deco, x, y, w, h, ...base, color: d?.c1 ?? '#999999', color2: d?.c2 ?? '#666666', flipX: false, flipY: false, ...o }
}
export function I(x: number, y: number, w: number, h: number, o: Partial<ImageEl> = {}): ImageEl {
  return { id: nid(), type: 'image', x, y, w, h, ...base, src: '', fit: 'cover', radius: 0, borderWidth: 0, borderColor: '#ffffff', ...o }
}
export const QR = (x: number, y: number, size = 96): QrEl =>
  ({ id: nid(), type: 'qr', x, y, w: size, h: size, ...base, fg: '#000000', bg: '#ffffff', name: 'Guest QR code' })

/** The white strip at the bottom of the front side: unique QR code and invitation number for every guest. */
export function qrStrip(accent: string): El[] {
  return [
    S('rect', 0, 840, CARD_W, 120, { fill: '#ffffff', name: 'QR panel', locked: true }),
    S('rect', 0, 840, CARD_W, 4, { fill: accent, name: 'QR panel line', locked: true }),
    QR(40, 852, 96),
    T('Invitation number', 156, 858, 400, { fontSize: 12, color: '#666666', align: 'left' }),
    T('{{invitation_number}}', 156, 876, 400, { fontSize: 22, fontWeight: 700, color: '#111111', align: 'left', name: 'Invitation number' }),
    T('For: {{guest_name}}', 156, 908, 400, { fontSize: 16, color: '#111111', align: 'left', name: 'Guest name' }),
    T('Show this code at the gate', 156, 934, 400, { fontSize: 11, color: '#666666', align: 'left' }),
  ]
}

export const bg = (o: Partial<Background>): Background => ({ ...emptyBackground(), ...o })
export const makeDoc = (front: El[], frontBg: Partial<Background>, back: El[], backBg: Partial<Background>): CardDoc => ({
  version: 1, width: CARD_W, height: CARD_H,
  sides: { front: { background: bg(frontBg), elements: front }, back: { background: bg(backBg), elements: back } },
})

export interface EventTokens {
  title: string; host: string; weekday: string; dateLong: string; dateShort: string
  time: string; timeRange: string; venue: string; address: string; contact: string
}
const ord = (d: number) => { const s = ['th', 'st', 'nd', 'rd'], v = d % 100; return d + (s[(v - 20) % 10] || s[v] || s[0]) }
const t12 = (t?: string | null) => {
  if (!t) return ''
  const [h, m] = t.split(':').map(Number)
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
}
export function tokensFor(e?: EventItem): EventTokens {
  const d = e?.date ? new Date(e.date + 'T00:00:00') : new Date()
  const weekday = d.toLocaleDateString('en-GB', { weekday: 'long' })
  const month = d.toLocaleDateString('en-GB', { month: 'long' })
  const start = t12(e?.start_time), end = t12(e?.end_time)
  return {
    title: e?.title || 'Your event', host: e?.host_name || '', weekday,
    dateLong: `${weekday}, ${ord(d.getDate())} ${month} ${d.getFullYear()}`,
    dateShort: `${ord(d.getDate())} ${month.slice(0, 3).toUpperCase()}.`,
    time: start || '4:00 PM', timeRange: start && end ? `${start} – ${end}` : start || '4:00 PM – 9:00 PM',
    venue: e?.venue || 'Venue name', address: e?.address || 'Dar es Salaam', contact: e?.contact_phone || '0712 345 678',
  }
}

/** A simple, elegant back side shared by the templates. */
export function backSide(t: EventTokens, o: { bg: string; text: string; accent: string; script: string }): El[] {
  return [
    D('ornament', 150, 300, 300, 46, { color: o.accent, color2: o.accent }),
    T('We look forward to celebrating with you', 70, 360, 460, { font: o.script, fontSize: 44, color: o.text, lineHeight: 1.1 }),
    T(t.title, 70, 480, 460, { font: 'Playfair Display', fontSize: 26, fontWeight: 700, color: o.accent }),
    T(`${t.dateLong}\n${t.timeRange}`, 70, 530, 460, { fontSize: 16, color: o.text, lineHeight: 1.5 }),
    T(`${t.venue}\n${t.address}`, 70, 600, 460, { fontSize: 16, color: o.text, lineHeight: 1.5 }),
    D('ornament', 150, 690, 300, 46, { color: o.accent, color2: o.accent }),
    T('Leula Event', 70, 840, 460, { font: 'Great Vibes', fontSize: 34, color: o.accent }),
    T('Create · Invite · Celebrate', 70, 886, 460, { fontSize: 11, letterSpacing: 2, color: o.text }),
  ]
}
