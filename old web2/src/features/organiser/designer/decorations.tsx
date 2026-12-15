import type { ReactNode } from 'react'

export interface DecoDef {
  id: string; label: string; vb: string; fit: 'meet' | 'none'; c1: string; c2: string; w: number; h: number
  draw: (c1: string, c2: string, uid: string, w: number, h: number) => ReactNode
}

const pts = (a: number[][]) => a.map(([x, y]) => `${x},${y}`).join(' ')

export const DECOS: DecoDef[] = [
  { id: 'rose', label: 'Rose', vb: '0 0 100 100', fit: 'meet', c1: '#c81e4d', c2: '#7a0f2e', w: 120, h: 120,
    draw: (c1, c2) => (
      <g>
        <circle cx="50" cy="50" r="46" fill={c2} />
        {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="50" cy="27" rx="21" ry="26" fill={c1} stroke={c2} strokeWidth="2" transform={`rotate(${a} 50 50)`} />)}
        {[36, 108, 180, 252, 324].map((a) => <ellipse key={a} cx="50" cy="34" rx="14" ry="18" fill={c2} opacity=".5" transform={`rotate(${a} 50 50)`} />)}
        <circle cx="50" cy="50" r="13" fill={c1} stroke={c2} strokeWidth="3" />
        <path d="M43 50 C43 42 58 42 58 50 C58 57 47 58 47 52" fill="none" stroke={c2} strokeWidth="2.5" />
      </g>) },
  { id: 'flower', label: 'Flower', vb: '0 0 100 100', fit: 'meet', c1: '#f9c5d1', c2: '#e0a526', w: 100, h: 100,
    draw: (c1, c2) => (
      <g>{[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <ellipse key={a} cx="50" cy="25" rx="11" ry="22" fill={c1} opacity=".95" transform={`rotate(${a} 50 50)`} />)}<circle cx="50" cy="50" r="11" fill={c2} /></g>) },
  { id: 'leaves', label: 'Leaves', vb: '0 0 100 100', fit: 'meet', c1: '#3f8f5a', c2: '#2c6b42', w: 160, h: 160,
    draw: (c1, c2) => (
      <g>
        <path d="M8 92 C30 62 55 36 92 8" stroke={c2} strokeWidth="2.5" fill="none" />
        {[[22, 72], [34, 57], [46, 44], [58, 32], [70, 21]].map(([x, y], i) => <ellipse key={`a${i}`} cx={x + 6} cy={y - 6} rx="4.5" ry="12" fill={c1} transform={`rotate(45 ${x + 6} ${y - 6})`} />)}
        {[[22, 72], [34, 57], [46, 44], [58, 32], [70, 21]].map(([x, y], i) => <ellipse key={`b${i}`} cx={x - 6} cy={y + 6} rx="4.5" ry="12" fill={c1} transform={`rotate(45 ${x - 6} ${y + 6})`} />)}
      </g>) },
  { id: 'ornament', label: 'Divider', vb: '0 0 200 30', fit: 'meet', c1: '#b58a1f', c2: '#b58a1f', w: 260, h: 40,
    draw: (c1) => (
      <g stroke={c1} strokeWidth="2" fill="none" strokeLinecap="round">
        <path d="M4 15 H78" /><path d="M196 15 H122" />
        <path d="M78 15 C88 3 99 3 100 15 C101 27 112 27 122 15" />
        <path d="M100 7 l6 8 l-6 8 l-6 -8z" fill={c1} />
      </g>) },
  { id: 'corner', label: 'Corner', vb: '0 0 100 100', fit: 'meet', c1: '#b58a1f', c2: '#b58a1f', w: 90, h: 90,
    draw: (c1) => (
      <g stroke={c1} strokeWidth="3" fill="none" strokeLinecap="round">
        <path d="M5 96 V22 C5 12 12 5 22 5 H96" /><path d="M16 96 V30 C16 22 22 16 30 16 H96" strokeWidth="1.5" />
        <circle cx="24" cy="24" r="5" fill={c1} />
      </g>) },
  { id: 'balloon', label: 'Balloon', vb: '0 0 60 100', fit: 'meet', c1: '#e24a8b', c2: '#999999', w: 70, h: 115,
    draw: (c1, c2) => (
      <g>
        <ellipse cx="30" cy="34" rx="26" ry="32" fill={c1} />
        <ellipse cx="20" cy="22" rx="7" ry="11" fill="#fff" opacity=".35" transform="rotate(-20 20 22)" />
        <path d="M26 66 L30 72 L34 66Z" fill={c1} /><path d="M30 72 C24 82 36 90 30 99" stroke={c2} strokeWidth="1.5" fill="none" />
      </g>) },
  { id: 'gift', label: 'Gift', vb: '0 0 100 100', fit: 'meet', c1: '#e24a8b', c2: '#f4c542', w: 110, h: 110,
    draw: (c1, c2) => (
      <g>
        <rect x="14" y="44" width="72" height="46" rx="3" fill={c1} /><rect x="10" y="34" width="80" height="16" rx="3" fill={c1} opacity=".85" />
        <rect x="44" y="34" width="12" height="56" fill={c2} />
        <path d="M50 34 C30 8 14 22 28 32Z M50 34 C70 8 86 22 72 32Z" fill={c2} />
      </g>) },
  { id: 'swoosh', label: 'Gold swoosh', vb: '0 0 200 100', fit: 'none', c1: '#f3d27a', c2: '#a8791a', w: 300, h: 130,
    draw: (c1, c2, uid) => (
      <g>
        <defs><linearGradient id={uid} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={c1} /><stop offset="1" stopColor={c2} /></linearGradient></defs>
        <path d="M0 82 C62 94 142 64 200 0 C152 52 70 72 0 82Z" fill={`url(#${uid})`} />
      </g>) },
  { id: 'cap', label: 'Graduation cap', vb: '0 0 120 100', fit: 'meet', c1: '#1a1a1a', c2: '#e0b13a', w: 150, h: 125,
    draw: (c1, c2) => (
      <g>
        <path d="M60 14 L116 40 L60 66 L4 40Z" fill={c1} /><path d="M28 54 V74 C40 88 80 88 92 74 V54 L60 68Z" fill={c1} opacity=".85" />
        <path d="M108 42 V74" stroke={c2} strokeWidth="3" /><circle cx="108" cy="78" r="5" fill={c2} />
      </g>) },
  { id: 'heart', label: 'Heart', vb: '0 0 100 100', fit: 'meet', c1: '#c81e4d', c2: '#c81e4d', w: 60, h: 60,
    draw: (c1) => <path d="M50 90 C8 58 4 28 27 19 C40 14 50 25 50 33 C50 25 60 14 73 19 C96 28 92 58 50 90Z" fill={c1} /> },
  { id: 'sparkle', label: 'Sparkle', vb: '0 0 100 100', fit: 'meet', c1: '#f3c64a', c2: '#f3c64a', w: 40, h: 40,
    draw: (c1) => <path d="M50 4 L58 42 L96 50 L58 58 L50 96 L42 58 L4 50 L42 42Z" fill={c1} /> },
  { id: 'crown', label: 'Crown', vb: '0 0 100 60', fit: 'meet', c1: '#c8932a', c2: '#e24a8b', w: 56, h: 34,
    draw: (c1, c2) => (
      <g><path d="M8 54 L3 14 L30 32 L50 6 L70 32 L97 14 L92 54Z" fill={c1} />
        {[[3, 14], [50, 6], [97, 14]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="5" fill={c2} />)}</g>) },
  { id: 'rings', label: 'Rings', vb: '0 0 100 70', fit: 'meet', c1: '#d9a21b', c2: '#f3d27a', w: 130, h: 90,
    draw: (c1, c2) => (
      <g fill="none"><circle cx="36" cy="38" r="26" stroke={c1} strokeWidth="7" /><circle cx="64" cy="38" r="26" stroke={c2} strokeWidth="7" />
        <path d="M50 14 a26 26 0 0 1 0 48" stroke={c1} strokeWidth="7" /></g>) },
  { id: 'drum', label: 'Drum', vb: '0 0 80 120', fit: 'meet', c1: '#a8501f', c2: '#f1dfb3', w: 90, h: 135,
    draw: (c1, c2) => (
      <g>
        <path d="M6 22 C6 8 74 8 74 22 L62 112 C60 120 20 120 18 112Z" fill={c1} />
        <ellipse cx="40" cy="20" rx="34" ry="12" fill={c2} /><ellipse cx="40" cy="20" rx="34" ry="12" fill="none" stroke="#6b3412" strokeWidth="3" />
        <path d="M14 46 L26 70 L38 46 L50 70 L62 46" stroke={c2} strokeWidth="3" fill="none" /><path d="M20 84 L30 100 L40 84 L50 100 L60 84" stroke={c2} strokeWidth="3" fill="none" />
      </g>) },
  { id: 'banner', label: 'Ribbon banner', vb: '0 0 200 40', fit: 'none', c1: '#14633c', c2: '#e0b13a', w: 340, h: 56,
    draw: (c1, c2) => (<g><polygon points={pts([[0, 4], [200, 4], [190, 20], [200, 36], [0, 36], [10, 20]])} fill={c1} /><rect x="0" y="4" width="200" height="2" fill={c2} /><rect x="0" y="34" width="200" height="2" fill={c2} /></g>) },
  { id: 'damask', label: 'Pattern panel', vb: '', fit: 'none', c1: '#7a1236', c2: '#ffffff', w: 120, h: 840,
    draw: (c1, c2, uid) => (
      <g>
        <defs><pattern id={uid} width="60" height="60" patternUnits="userSpaceOnUse">
          <g fill="none" stroke={c2} strokeOpacity=".16" strokeWidth="2">
            <path d="M30 4 C48 16 48 34 30 46 C12 34 12 16 30 4Z" /><path d="M30 14 C40 22 40 30 30 38 C20 30 20 22 30 14Z" />
            <circle cx="0" cy="0" r="14" /><circle cx="60" cy="0" r="14" /><circle cx="0" cy="60" r="14" /><circle cx="60" cy="60" r="14" />
          </g><circle cx="30" cy="54" r="3" fill={c2} fillOpacity=".14" />
        </pattern></defs>
        <rect width="100%" height="100%" fill={c1} /><rect width="100%" height="100%" fill={`url(#${uid})`} />
      </g>) },
  { id: 'kente', label: 'African pattern', vb: '', fit: 'none', c1: '#14633c', c2: '#e0b13a', w: 90, h: 840,
    draw: (c1, c2, uid) => (
      <g>
        <defs><pattern id={uid} width="45" height="45" patternUnits="userSpaceOnUse">
          <rect width="45" height="45" fill={c1} /><polygon points="0,0 22,22 0,45" fill={c2} /><polygon points="45,0 23,22 45,45" fill="#c0392b" />
          <polygon points="22,6 34,22 22,38 10,22" fill="#111" opacity=".85" /><circle cx="22" cy="22" r="4" fill={c2} />
        </pattern></defs>
        <rect width="100%" height="100%" fill={`url(#${uid})`} />
      </g>) },
  { id: 'dots', label: 'Dots', vb: '', fit: 'none', c1: '#2563eb', c2: '#2563eb', w: 140, h: 100,
    draw: (c1, _c2, uid) => (
      <g><defs><pattern id={uid} width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="7" cy="7" r="2.2" fill={c1} opacity=".55" /></pattern></defs>
        <rect width="100%" height="100%" fill={`url(#${uid})`} /></g>) },
]
export const decoDef = (id: string) => DECOS.find((d) => d.id === id)

export function DecoView({ deco, color, color2, flipX, flipY, uid, w, h }: {
  deco: string; color: string; color2: string; flipX: boolean; flipY: boolean; uid: string; w: number; h: number
}) {
  const d = decoDef(deco)
  if (!d) return null
  return (
    <svg width="100%" height="100%" viewBox={d.vb || undefined} preserveAspectRatio={d.fit === 'none' ? 'none' : 'xMidYMid meet'}
      style={{ display: 'block', transform: `scale(${flipX ? -1 : 1}, ${flipY ? -1 : 1})`, overflow: 'visible' }}>
      {d.draw(color, color2, uid, w, h)}
    </svg>
  )
}
