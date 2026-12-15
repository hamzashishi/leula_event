import type { CSSProperties, ReactNode } from 'react'
import { DECOS, DecoView } from './decorations'
import { D, I, QR, S, T } from './templates/helpers'
import { CARD_H, CARD_W, type El } from './types'

const cx = (w: number) => Math.round((CARD_W - w) / 2)
const cy = (h: number) => Math.round((CARD_H - h) / 2 - 80)

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mb-5">
      <div className="mb-2 text-[11px] font-bold uppercase tracking-wide text-brand">{title}</div>
      {children}
    </div>
  )
}
const Btn = ({ children, onClick }: { children: ReactNode; onClick: () => void }) => (
  <button onClick={onClick} className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-left text-xs font-medium hover:border-brand hover:bg-brand-soft dark:border-slate-700 dark:bg-slate-800">{children}</button>
)

/** Everything the user can drop onto the card. */
export default function AddPanel({ onAdd, onPickImage }: { onAdd: (el: El) => void; onPickImage: () => void }) {
  const text = (label: string, t: string, w: number, o: Parameters<typeof T>[4], style?: CSSProperties) => (
    <Btn onClick={() => onAdd(T(t, cx(w), cy(60), w, o))}><span style={style}>{label}</span></Btn>
  )
  return (
    <div>
      <Section title="Text">
        <div className="grid grid-cols-2 gap-2">
          {text('Heading', 'Your heading', 480, { font: 'Playfair Display', fontSize: 44, fontWeight: 700 }, { fontFamily: 'Playfair Display', fontSize: 18, fontWeight: 700 })}
          {text('Subheading', 'Your subheading', 400, { fontSize: 22, fontWeight: 700 }, { fontWeight: 700 })}
          {text('Body text', 'Write your message here.', 400, { font: 'Lora', fontSize: 16 }, { fontFamily: 'Lora' })}
          {text('Script', 'Beautiful script', 440, { font: 'Great Vibes', fontSize: 50 }, { fontFamily: 'Great Vibes', fontSize: 20 })}
        </div>
      </Section>
      <Section title="Guest fields (change for every guest)">
        <div className="grid grid-cols-2 gap-2">
          <Btn onClick={() => onAdd(T('{{guest_name}}', cx(360), cy(40), 360, { fontSize: 24, fontWeight: 700, name: 'Guest name' }))}>Guest name</Btn>
          <Btn onClick={() => onAdd(T('{{invitation_number}}', cx(360), cy(40), 360, { fontSize: 22, fontWeight: 700, name: 'Invitation number' }))}>Invitation no.</Btn>
          <Btn onClick={() => onAdd(QR(cx(96), cy(96), 96))}>QR code</Btn>
        </div>
      </Section>
      <Section title="Pictures">
        <div className="grid grid-cols-2 gap-2">
          <Btn onClick={onPickImage}>🖼️ Add a picture</Btn>
          <Btn onClick={() => onAdd(I(cx(240), cy(240), 240, 240, { radius: 5000, borderWidth: 6, borderColor: '#d4a017', placeholder: 'Photo', name: 'Photo (circle)' }))}>⚪ Photo circle</Btn>
          <Btn onClick={() => onAdd(I(cx(260), cy(340), 260, 340, { radius: 16, placeholder: 'Photo', name: 'Photo (rectangle)' }))}>▭ Photo frame</Btn>
        </div>
      </Section>
      <Section title="Shapes">
        <div className="grid grid-cols-3 gap-2">
          <Btn onClick={() => onAdd(S('rect', cx(200), cy(120), 200, 120, { fill: '#6A47F0' }))}>Rectangle</Btn>
          <Btn onClick={() => onAdd(S('rect', cx(200), cy(80), 200, 80, { fill: '#6A47F0', radius: 40 }))}>Rounded</Btn>
          <Btn onClick={() => onAdd(S('ellipse', cx(140), cy(140), 140, 140, { fill: '#6A47F0' }))}>Circle</Btn>
          <Btn onClick={() => onAdd(S('line', cx(240), cy(6), 240, 6, { stroke: '#222222', strokeWidth: 3 }))}>Line</Btn>
          <Btn onClick={() => onAdd(S('heart', cx(110), cy(100), 110, 100, { fill: '#c81e4d' }))}>Heart</Btn>
          <Btn onClick={() => onAdd(S('diamond', cx(110), cy(110), 110, 110, { fill: '#b58a1f' }))}>Diamond</Btn>
          <Btn onClick={() => onAdd(S('frame', cx(300), cy(400), 300, 400, { fill: 'none', stroke: '#b58a1f', strokeWidth: 4 }))}>Border frame</Btn>
        </div>
      </Section>
      <Section title="Decorations">
        <div className="grid grid-cols-3 gap-2">
          {DECOS.map((d) => (
            <button key={d.id} onClick={() => onAdd(D(d.id, cx(d.w), cy(d.h), d.w, d.h))} title={d.label}
              className="rounded-lg border border-slate-200 bg-white p-1 text-[10px] hover:border-brand dark:border-slate-700 dark:bg-slate-800">
              <div className="mx-auto h-12 w-12 overflow-hidden"><DecoView deco={d.id} color={d.c1} color2={d.c2} flipX={false} flipY={false} uid={`pv${d.id}`} w={48} h={48} /></div>
              {d.label}
            </button>
          ))}
        </div>
      </Section>
    </div>
  )
}
