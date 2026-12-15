import { forwardRef, useId, type ReactNode } from 'react'
import type { CardDesign } from './designDefaults'

export const CARD_W = 600
export const CARD_H = 950
export interface CardAssets { medallion?: string; panel?: string; top?: string }

const NAMED: Record<string, string> = {
  white: '#ffffff', black: '#222222', red: '#c0392b', pink: '#f4a6c0', blue: '#2563eb', navy: '#14275a',
  green: '#15803d', purple: '#7c3aed', silver: '#c0c0c0', cream: '#fff3d6', orange: '#ea580c', yellow: '#facc15',
}
function chipBg(name: string, d: CardDesign): string | undefined {
  const n = name.trim().toLowerCase()
  if (n === 'gold') return d.style.gold
  if (['wine', 'burgundy', 'maroon'].includes(n)) return d.style.wine
  return NAMED[n]
}
function readable(hex: string) {
  const h = hex.replace('#', '')
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16))
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? '#222' : '#fff'
}
const Lines = ({ text }: { text: string }) => (
  <>{text.split('\n').map((l, i) => <div key={i}>{l}</div>)}</>
)

/** Stand-in QR drawing for the sample card. Real guests get the real QR from the server. */
export function PlaceholderQr() {
  let h = 7
  const cells: ReactNode[] = []
  for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) {
    const finder = (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13)
    let on: boolean
    if (finder) {
      const i = x > 13 ? x - 14 : x, j = y > 13 ? y - 14 : y
      on = i === 0 || i === 6 || j === 0 || j === 6 || (i > 1 && i < 5 && j > 1 && j < 5)
    } else { h = (h * 1103515245 + 12345) >>> 0; on = ((h >> 16) & 1) === 1 }
    if (on) cells.push(<rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} />)
  }
  return (
    <svg viewBox="-1 -1 23 23" width="96" height="96" shapeRendering="crispEdges">
      <rect x="-1" y="-1" width="23" height="23" fill="#fff" /><g fill="#000">{cells}</g>
    </svg>
  )
}

function Monogram({ d }: { d: CardDesign }) {
  const { wine } = d.style
  return (
    <div style={{ position: 'relative', width: 300, height: 60 }}>
      <svg width="300" height="60" viewBox="0 0 300 60" style={{ position: 'absolute', inset: 0 }}>
        <g stroke={wine} strokeWidth="2" fill="none" strokeLinecap="round">
          <path d="M8 30 H100 M20 30 C28 14 44 14 48 24 C50 30 44 34 40 30" />
          <path d="M292 30 H200 M280 30 C272 14 256 14 252 24 C250 30 256 34 260 30" />
        </g>
        <g fill={wine}><path d="M104 30 l6 -5 l6 5 l-6 5z" /><path d="M196 30 l-6 -5 l-6 5 l6 5z" /></g>
        <circle cx="150" cy="30" r="28" fill={wine} />
        <circle cx="150" cy="30" r="24" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="1.5" />
      </svg>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 60, display: 'grid', placeItems: 'center', color: '#fff', lineHeight: 1 }}>
        <div>
          <div style={{ fontWeight: 800, fontSize: 20, fontFamily: d.style.fonts.names }}>{d.texts.monogram}</div>
          <div style={{ fontSize: 9, letterSpacing: 1, fontFamily: d.style.fonts.names }}>{d.texts.year}</div>
        </div>
      </div>
    </div>
  )
}

interface Props { design: CardDesign; assets: CardAssets; guestName: string; number: string; qr: ReactNode }

/** The invitation card. Everything is inline-styled so the exported image matches the preview. */
const CardView = forwardRef<HTMLDivElement, Props>(({ design: d, assets, guestName, number, qr }, ref) => {
  const patternId = 'pt' + useId().replace(/[^a-zA-Z0-9]/g, '')
  const { panel, wine, gold, paper, fonts } = d.style
  const t = d.texts
  const colourChips = t.colors.split(',').map((c) => c.trim()).filter(Boolean).slice(0, 4)

  return (
    <div ref={ref} style={{ width: CARD_W, height: CARD_H, position: 'relative', overflow: 'hidden', background: paper, color: wine, fontFamily: fonts.body }}>
      {/* side panel */}
      <div style={{ position: 'absolute', left: 0, top: 0, width: 120, height: 830, background: panel, overflow: 'hidden' }}>
        {assets.panel
          ? <img src={assets.panel} alt="" crossOrigin="anonymous" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          : (
            <svg width="100%" height="100%" style={{ position: 'absolute', inset: 0 }}>
              <defs>
                <pattern id={patternId} width="60" height="60" patternUnits="userSpaceOnUse">
                  <g fill="none" stroke="#fff" strokeOpacity=".16" strokeWidth="2">
                    <path d="M30 4 C48 16 48 34 30 46 C12 34 12 16 30 4Z" />
                    <path d="M30 14 C40 22 40 30 30 38 C20 30 20 22 30 14Z" />
                    <circle cx="0" cy="0" r="14" /><circle cx="60" cy="0" r="14" /><circle cx="0" cy="60" r="14" /><circle cx="60" cy="60" r="14" />
                  </g>
                  <circle cx="30" cy="54" r="3" fill="#fff" fillOpacity=".14" />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill={`url(#${patternId})`} />
            </svg>
          )}
      </div>

      {/* photo medallion */}
      <div style={{ position: 'absolute', left: 34, top: 372, width: 158, height: 158, borderRadius: '50%', background: '#fff', display: 'grid', placeItems: 'center', boxShadow: '0 4px 14px rgba(0,0,0,.25)', zIndex: 2 }}>
        <div style={{ width: 138, height: 138, borderRadius: '50%', background: panel, display: 'grid', placeItems: 'center' }}>
          <div style={{ width: 112, height: 112, borderRadius: '50%', overflow: 'hidden', background: paper, display: 'grid', placeItems: 'center', fontSize: 52 }}>
            {assets.medallion
              ? <img src={assets.medallion} alt="" crossOrigin="anonymous" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              : '💍'}
          </div>
        </div>
      </div>

      {/* main content */}
      <div style={{ position: 'absolute', left: 120, top: 0, width: 480, height: 830, padding: '16px 22px 14px 34px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', textAlign: 'center' }}>
        {assets.top && <img src={assets.top} alt="" crossOrigin="anonymous" style={{ height: 62, maxWidth: 260, objectFit: 'contain' }} />}
        <Monogram d={d} />

        <div style={{ fontFamily: fonts.title, color: gold, fontSize: 20, fontWeight: 700 }}>{t.familiesLabel}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', justifyContent: 'center' }}>
          <div style={{ flex: 1, textAlign: 'right', fontWeight: 700, color: gold, fontSize: 14, lineHeight: 1.25 }}><Lines text={t.familyA} /></div>
          <div style={{ fontFamily: fonts.script, color: gold, fontSize: 54, lineHeight: 1 }}>&amp;</div>
          <div style={{ flex: 1, textAlign: 'left', fontWeight: 700, color: gold, fontSize: 14, lineHeight: 1.25 }}><Lines text={t.familyB} /></div>
        </div>
        <div style={{ fontStyle: 'italic', fontSize: 14, color: wine }}>{t.invite}</div>

        <div style={{ fontFamily: fonts.title, color: gold, fontSize: 52, lineHeight: 0.95, whiteSpace: 'pre-line', textShadow: '1px 1px 0 rgba(0,0,0,.18)' }}>{t.title}</div>
        <svg width="230" height="14" viewBox="0 0 230 14"><path d="M2 8 C50 14 110 -2 228 6" stroke={wine} strokeWidth="3" fill="none" strokeLinecap="round" /></svg>

        <div style={{ fontSize: 10, letterSpacing: 3, color: panel }}>{t.childrenLabel}</div>
        <div style={{ fontFamily: fonts.script, fontSize: 26, lineHeight: 1, color: wine }}>{t.groomSub}</div>
        <div style={{ fontFamily: fonts.names, fontWeight: 800, fontSize: 36, lineHeight: 1, color: wine }}>{t.groomName}</div>
        <div style={{ fontFamily: fonts.script, color: gold, fontSize: 34, lineHeight: 1 }}>&amp;</div>
        <div style={{ fontFamily: fonts.script, fontSize: 26, lineHeight: 1, color: wine }}>{t.brideSub}</div>
        <div style={{ fontFamily: fonts.names, fontWeight: 800, fontSize: 36, lineHeight: 1, color: wine }}>{t.brideName}</div>

        {/* date, time, venue */}
        <div style={{ display: 'flex', alignItems: 'stretch', gap: 8, width: '100%', justifyContent: 'center' }}>
          <div style={{ background: gold, color: readable(gold), padding: '5px 10px', fontFamily: fonts.names, minWidth: 112, lineHeight: 1.1 }}>
            <div style={{ fontSize: 13, fontWeight: 700 }}>{t.dateDay}</div>
            <div style={{ fontSize: 20, fontWeight: 800 }}>{t.dateText}</div>
            <div style={{ fontSize: 7, letterSpacing: 1 }}>{t.dateYear}</div>
          </div>
          <div style={{ background: wine, color: readable(wine), padding: '5px 10px', fontFamily: fonts.names, fontWeight: 800, fontSize: 24, display: 'grid', placeItems: 'center', lineHeight: 1 }}>{t.time}</div>
          <div style={{ flex: 1, textAlign: 'left', color: gold, fontWeight: 700, fontSize: 11.5, lineHeight: 1.3, alignSelf: 'center' }}><Lines text={t.venue} /></div>
        </div>

        {/* contact, colours, quote */}
        <div style={{ display: 'flex', width: '100%', alignItems: 'center', gap: 8, textAlign: 'left' }}>
          <div style={{ width: 118, fontFamily: fonts.names, fontWeight: 700, fontSize: 10.5, lineHeight: 1.3 }}>
            <div style={{ fontWeight: 800, fontSize: 12 }}>{t.rsvpTitle}</div>
            <Lines text={t.rsvp} />
          </div>
          <div style={{ width: 82, borderLeft: `1.5px solid ${panel}`, borderRight: `1.5px solid ${panel}`, padding: '2px 6px', textAlign: 'center' }}>
            <div style={{ fontFamily: fonts.names, fontWeight: 700, fontSize: 7.5, color: panel, lineHeight: 1.1, marginBottom: 3 }}>{t.colorTitle}</div>
            {colourChips.map((c) => {
              const bg = chipBg(c, d)
              return (
                <div key={c} style={{ margin: '3px 0', padding: '2px 0', borderRadius: 4, fontFamily: fonts.names, fontWeight: 800, fontSize: 9, textTransform: 'uppercase', background: bg ?? 'transparent', color: bg ? readable(bg) : wine, border: `1.5px solid ${bg === '#ffffff' || !bg ? wine : bg}` }}>{c}</div>
              )
            })}
          </div>
          <div style={{ position: 'relative', flex: 1, height: 128 }}>
            <svg viewBox="0 0 200 140" width="100%" height="100%" style={{ position: 'absolute', inset: 0 }}>
              <path d="M100 130 C20 80 10 30 55 18 C80 12 98 28 100 40 C102 28 120 12 145 18 C190 30 180 80 100 130 Z" fill="none" stroke={wine} strokeWidth="3" />
            </svg>
            <div style={{ position: 'absolute', left: '22%', right: '22%', top: '24%', fontSize: 8, fontStyle: 'italic', textAlign: 'center', lineHeight: 1.25, color: '#333' }}>
              “{t.quote}”
              <div style={{ fontWeight: 700, fontStyle: 'normal', color: wine, marginTop: 2 }}>{t.hashtag}</div>
            </div>
            <div style={{ position: 'absolute', right: 2, bottom: 2, fontSize: 16 }}>🌹</div>
          </div>
        </div>
      </div>

      <div style={{ position: 'absolute', left: 134, bottom: 128, width: 300, height: 5, background: panel }} />

      {/* bottom strip: unique QR and invitation number, nothing overlaps it */}
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 120, background: '#fff', borderTop: `3px double ${panel}`, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 20, color: '#111', fontFamily: 'system-ui, sans-serif' }}>
        <div style={{ width: 96, height: 96 }}>{qr}</div>
        <div style={{ textAlign: 'left' }}>
          <div style={{ fontSize: 11, color: '#666' }}>Invitation number</div>
          <div style={{ fontFamily: 'monospace', fontSize: 20, fontWeight: 700 }}>{number}</div>
          <div style={{ fontSize: 13, marginTop: 4 }}>For: <b>{guestName}</b></div>
          <div style={{ fontSize: 10, color: '#666', marginTop: 2 }}>Show this code at the gate</div>
        </div>
      </div>
    </div>
  )
})
CardView.displayName = 'CardView'
export default CardView
