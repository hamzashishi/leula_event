import { useId, type CSSProperties } from 'react'
import { DecoView } from './decorations'
import type { Background, El, GuestData, ShapeEl, Side, TextEl } from './types'

const safe = (s: string) => s.replace(/[^a-zA-Z0-9]/g, '')
export const fillTokens = (t: string, g: GuestData) =>
  t.split('{{guest_name}}').join(g.guestName).split('{{invitation_number}}').join(g.number)

function bgStyle(b: Background): CSSProperties {
  const images: string[] = [], sizes: string[] = []
  if (b.image) { images.push(`url("${b.image.replace(/"/g, '%22')}")`); sizes.push(b.imageFit) }
  if (b.gradientTo) { images.push(`linear-gradient(${b.gradientAngle}deg, ${b.color}, ${b.gradientTo})`); sizes.push('auto') }
  return {
    backgroundColor: b.color,
    backgroundImage: images.length ? images.join(', ') : undefined,
    backgroundSize: sizes.length ? sizes.join(', ') : undefined,
    backgroundPosition: 'center', backgroundRepeat: 'no-repeat',
  }
}

function Pattern({ b, id }: { b: Background; id: string }) {
  if (!b.pattern) return null
  return (
    <svg width="100%" height="100%" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      <defs>
        <pattern id={id} width={b.pattern === 'dots' ? 18 : b.pattern === 'lines' ? 14 : 60} height={b.pattern === 'dots' ? 18 : b.pattern === 'lines' ? 14 : 60} patternUnits="userSpaceOnUse">
          {b.pattern === 'dots' && <circle cx="9" cy="9" r="2" fill={b.patternColor} />}
          {b.pattern === 'lines' && <path d="M0 14 L14 0" stroke={b.patternColor} strokeWidth="1.5" />}
          {b.pattern === 'damask' && (
            <g fill="none" stroke={b.patternColor} strokeWidth="2">
              <path d="M30 4 C48 16 48 34 30 46 C12 34 12 16 30 4Z" /><path d="M30 14 C40 22 40 30 30 38 C20 30 20 22 30 14Z" />
              <circle cx="0" cy="0" r="14" /><circle cx="60" cy="0" r="14" /><circle cx="0" cy="60" r="14" /><circle cx="60" cy="60" r="14" />
            </g>
          )}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} opacity={b.patternOpacity} />
    </svg>
  )
}

function ShapeView({ el, uid }: { el: ShapeEl; uid: string }) {
  const { w, h, strokeWidth: sw } = el
  const gid = `g${uid}`
  const fill = el.gradientTo ? `url(#${gid})` : el.fill
  const common = { fill, stroke: sw > 0 ? el.stroke : 'none', strokeWidth: sw }
  return (
    <svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ display: 'block', overflow: 'visible' }}>
      {el.gradientTo && (
        <defs><linearGradient id={gid} x1="0" y1="0" x2="1" y2="0" gradientTransform={`rotate(${el.gradientAngle} .5 .5)`}>
          <stop offset="0" stopColor={el.fill} /><stop offset="1" stopColor={el.gradientTo} /></linearGradient></defs>
      )}
      {el.shape === 'rect' && <rect x={sw / 2} y={sw / 2} width={Math.max(w - sw, 0)} height={Math.max(h - sw, 0)} rx={Math.min(el.radius, w / 2, h / 2)} {...common} />}
      {el.shape === 'ellipse' && <ellipse cx={w / 2} cy={h / 2} rx={Math.max((w - sw) / 2, 0)} ry={Math.max((h - sw) / 2, 0)} {...common} />}
      {el.shape === 'line' && <line x1="0" y1={h / 2} x2={w} y2={h / 2} stroke={el.stroke} strokeWidth={Math.max(sw, 1)} strokeLinecap="round" />}
      {el.shape === 'diamond' && <polygon points={`${w / 2},${sw / 2} ${w - sw / 2},${h / 2} ${w / 2},${h - sw / 2} ${sw / 2},${h / 2}`} {...common} />}
      {el.shape === 'heart' && (
        <g transform={`scale(${w / 100} ${h / 100})`}>
          <path d="M50 90 C8 58 4 28 27 19 C40 14 50 25 50 33 C50 25 60 14 73 19 C96 28 92 58 50 90Z" {...common} strokeWidth={sw * (100 / Math.max(w, 1))} />
        </g>
      )}
      {el.shape === 'frame' && (
        <g fill="none" stroke={el.stroke}>
          <rect x={sw / 2} y={sw / 2} width={Math.max(w - sw, 0)} height={Math.max(h - sw, 0)} strokeWidth={sw} rx={Math.min(el.radius, w / 2, h / 2)} />
          <rect x={sw * 2.5} y={sw * 2.5} width={Math.max(w - sw * 5, 0)} height={Math.max(h - sw * 5, 0)} strokeWidth={Math.max(1, sw / 3)} />
        </g>
      )}
    </svg>
  )
}

function TextView({ el, guest }: { el: TextEl; guest: GuestData }) {
  return (
    <div style={{
      width: '100%', height: '100%', fontFamily: el.fontFamily, fontSize: el.fontSize, fontWeight: el.fontWeight,
      fontStyle: el.italic ? 'italic' : 'normal', color: el.color, textAlign: el.align, lineHeight: el.lineHeight,
      letterSpacing: `${el.letterSpacing}px`, textTransform: el.uppercase ? 'uppercase' : 'none', whiteSpace: 'pre-wrap',
      overflowWrap: 'break-word', textShadow: el.shadowColor ? `0 2px ${el.shadowBlur}px ${el.shadowColor}` : undefined,
    }}>{fillTokens(el.text, guest)}</div>
  )
}

function ElementBody({ el, guest, forExport, uid }: { el: El; guest: GuestData; forExport: boolean; uid: string }) {
  switch (el.type) {
    case 'text': return <TextView el={el} guest={guest} />
    case 'shape': return <ShapeView el={el} uid={uid} />
    case 'deco': return <DecoView deco={el.deco} color={el.color} color2={el.color2} flipX={el.flipX} flipY={el.flipY} uid={uid} w={el.w} h={el.h} />
    case 'qr': return (
      <div style={{ width: '100%', height: '100%', background: el.bg || '#ffffff', padding: 4, boxSizing: 'border-box' }}>
        {guest.qrUrl && <img src={guest.qrUrl} alt="" draggable={false} style={{ width: '100%', height: '100%', display: 'block' }} />}
      </div>
    )
    case 'image': return (
      <div style={{
        width: '100%', height: '100%', borderRadius: el.radius, overflow: 'hidden', boxSizing: 'border-box',
        border: el.borderWidth ? `${el.borderWidth}px solid ${el.borderColor}` : 'none',
        background: el.src || forExport ? 'transparent' : 'linear-gradient(135deg,#e5e7eb,#f3f4f6)',
      }}>
        {el.src
          ? <img src={el.src} alt="" crossOrigin="anonymous" draggable={false} style={{ width: '100%', height: '100%', objectFit: el.fit, display: 'block' }} />
          : !forExport && (
            <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', textAlign: 'center', color: '#6b7280', fontFamily: 'system-ui', fontSize: 12, padding: 8 }}>
              <div><div style={{ fontSize: 26 }}>🖼️</div>{el.placeholder || 'Add a picture'}</div>
            </div>
          )}
      </div>
    )
  }
}

interface Props { side: Side; width: number; height: number; guest: GuestData; forExport?: boolean; interactive?: boolean }

/** Draws one side of the card. The editor, the thumbnails and the exports all use this same component. */
export default function SideView({ side, width, height, guest, forExport = false, interactive = false }: Props) {
  const sid = safe(useId())
  return (
    <div data-side-root="" style={{ position: 'relative', width, height, overflow: 'hidden', ...bgStyle(side.background) }}>
      <Pattern b={side.background} id={`p${sid}`} />
      {side.elements.map((el) => el.hidden ? null : (
        <div key={el.id} data-el-id={el.id} style={{
          position: 'absolute', left: el.x, top: el.y, width: el.w, height: el.h, opacity: el.opacity ?? 1,
          pointerEvents: interactive && el.locked ? 'none' : 'auto',
          transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined, transformOrigin: 'center',
        }}>
          <ElementBody el={el} guest={guest} forExport={forExport} uid={`${sid}${safe(el.id)}`} />
        </div>
      ))}
    </div>
  )
}
