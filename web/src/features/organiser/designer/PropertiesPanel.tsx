import { AlignCenter, AlignJustify, AlignLeft, AlignRight, Bold, Copy, Italic, Lock, LockOpen, Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button, cn } from '../../../components/ui'
import { FONTS } from './fonts'
import type { Background, El, ShapeKind } from './types'

const labelCls = 'block text-[11px] font-medium text-slate-500'
const inputCls = 'mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800'
const toHex = (v: string) => /^#[0-9a-f]{6}$/i.test(v) ? v : /^#[0-9a-f]{3}$/i.test(v) ? '#' + v.slice(1).split('').map((c) => c + c).join('') : '#000000'

type P<T> = (v: T) => void
const Sec = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="mb-4 border-b border-slate-100 pb-4 last:border-0 dark:border-slate-800">
    <div className="mb-2 text-[11px] font-bold uppercase tracking-wide text-brand">{title}</div>
    <div className="grid grid-cols-2 gap-2">{children}</div>
  </div>
)
function Num({ label, value, onChange, min, max, step = 1 }: { label: string; value: number; onChange: P<number>; min?: number; max?: number; step?: number }) {
  return (
    <label className={labelCls}>{label}
      <input type="number" className={inputCls} value={Number.isFinite(value) ? Math.round(value * 100) / 100 : 0} min={min} max={max} step={step}
        onChange={(e) => { const v = parseFloat(e.target.value); if (!Number.isNaN(v)) onChange(v) }} />
    </label>
  )
}
function Col({ label, value, onChange, allowNone }: { label: string; value: string; onChange: P<string>; allowNone?: boolean }) {
  const none = value === '' || value === 'none' || value === 'transparent'
  return (
    <label className={labelCls}>{label}
      <div className="mt-1 flex items-center gap-1">
        <input type="color" value={toHex(value)} onChange={(e) => onChange(e.target.value)} className="h-8 w-full cursor-pointer rounded-lg border border-slate-200 p-0.5 dark:border-slate-700" />
        {allowNone && <button type="button" onClick={() => onChange('')} className={cn('rounded border px-1.5 py-1 text-[10px]', none ? 'border-brand text-brand' : 'border-slate-200 dark:border-slate-700')}>none</button>}
      </div>
    </label>
  )
}
function Sel({ label, value, onChange, options }: { label: string; value: string | number; onChange: P<string>; options: { value: string | number; label: string }[] }) {
  return (
    <label className={labelCls}>{label}
      <select className={inputCls} value={value} onChange={(e) => onChange(e.target.value)}>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
    </label>
  )
}
const Tog = ({ on, onClick, children, label }: { on: boolean; onClick: () => void; children: ReactNode; label: string }) => (
  <button type="button" aria-label={label} aria-pressed={on} onClick={onClick}
    className={cn('grid h-8 w-8 place-items-center rounded-lg border', on ? 'border-brand bg-brand-soft text-brand dark:bg-slate-700' : 'border-slate-200 dark:border-slate-700')}>{children}</button>
)

export interface PropsActions {
  duplicate: () => void; remove: () => void; reorder: (to: 'front' | 'back' | 'up' | 'down') => void
}
interface Props {
  el: El | null
  background: Background
  onPatch: (p: Partial<El>, key?: string) => void
  onBg: (p: Partial<Background>, key?: string) => void
  onPickImage: (apply: (url: string) => void) => void
  actions: PropsActions
}

export default function PropertiesPanel({ el, background: bg, onPatch, onBg, onPickImage, actions }: Props) {
  if (!el) {
    return (
      <div>
        <Sec title="Background colour">
          <Col label="Colour" value={bg.color} onChange={(color) => onBg({ color }, 'bgc')} />
          <Col label="Fade to" value={bg.gradientTo} allowNone onChange={(gradientTo) => onBg({ gradientTo }, 'bgg')} />
          <Num label="Fade angle" value={bg.gradientAngle} min={0} max={360} onChange={(gradientAngle) => onBg({ gradientAngle }, 'bga')} />
        </Sec>
        <Sec title="Background picture">
          <div className="col-span-2 flex flex-wrap gap-2">
            <Button size="sm" variant="soft" onClick={() => onPickImage((image) => onBg({ image }))}>{bg.image ? 'Change picture' : 'Choose picture'}</Button>
            {bg.image && <Button size="sm" variant="ghost" onClick={() => onBg({ image: '' })}>Remove</Button>}
          </div>
          {bg.image && <Sel label="Fit" value={bg.imageFit} onChange={(v) => onBg({ imageFit: v as Background['imageFit'] })} options={[{ value: 'cover', label: 'Fill' }, { value: 'contain', label: 'Fit inside' }]} />}
        </Sec>
        <Sec title="Pattern">
          <Sel label="Pattern" value={bg.pattern} onChange={(v) => onBg({ pattern: v as Background['pattern'] })} options={[{ value: '', label: 'None' }, { value: 'damask', label: 'Damask' }, { value: 'dots', label: 'Dots' }, { value: 'lines', label: 'Lines' }]} />
          {bg.pattern && <Col label="Pattern colour" value={bg.patternColor} onChange={(patternColor) => onBg({ patternColor }, 'bgpc')} />}
          {bg.pattern && <Num label="Strength %" value={Math.round(bg.patternOpacity * 100)} min={0} max={100} onChange={(v) => onBg({ patternOpacity: v / 100 }, 'bgpo')} />}
        </Sec>
        <p className="text-xs text-slate-500">Click an item on the card to edit it. Drag to move, use the corner handles to resize and the round handle to rotate.</p>
      </div>
    )
  }
  const set = (p: Partial<El>, key?: string) => onPatch(p, key)
  const fontOptions = FONTS.some((f) => el.type === 'text' && f.value === el.fontFamily) || el.type !== 'text' ? FONTS : [{ label: 'Current font', value: (el as { fontFamily: string }).fontFamily }, ...FONTS]

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2">
        <Button size="sm" variant="ghost" onClick={actions.duplicate}><Copy className="h-3.5 w-3.5" /> Duplicate</Button>
        <Button size="sm" variant="ghost" onClick={() => set({ locked: !el.locked })}>{el.locked ? <Lock className="h-3.5 w-3.5" /> : <LockOpen className="h-3.5 w-3.5" />}{el.locked ? 'Unlock' : 'Lock'}</Button>
        <Button size="sm" variant="danger" onClick={actions.remove}><Trash2 className="h-3.5 w-3.5" /> Delete</Button>
      </div>

      {el.type === 'text' && (
        <>
          <div className="mb-3">
            <label className={labelCls}>Text
              <textarea rows={3} className={inputCls} value={el.text} onChange={(e) => set({ text: e.target.value }, 'text')} />
            </label>
            <p className="mt-1 text-[11px] text-slate-500">Use {'{{guest_name}}'} and {'{{invitation_number}}'} to fill in each guest's details.</p>
          </div>
          <Sec title="Font">
            <div className="col-span-2"><Sel label="Typeface" value={el.fontFamily} onChange={(fontFamily) => set({ fontFamily })} options={fontOptions} /></div>
            <Num label="Size" value={el.fontSize} min={4} max={500} onChange={(fontSize) => set({ fontSize }, 'fs')} />
            <Sel label="Weight" value={el.fontWeight} onChange={(v) => set({ fontWeight: Number(v) })} options={[400, 500, 600, 700, 800, 900].map((w) => ({ value: w, label: String(w) }))} />
            <div className="col-span-2 flex gap-1">
              <Tog on={el.fontWeight >= 700} label="Bold" onClick={() => set({ fontWeight: el.fontWeight >= 700 ? 400 : 700 })}><Bold className="h-4 w-4" /></Tog>
              <Tog on={el.italic} label="Italic" onClick={() => set({ italic: !el.italic })}><Italic className="h-4 w-4" /></Tog>
              <Tog on={el.uppercase} label="Capital letters" onClick={() => set({ uppercase: !el.uppercase })}><span className="text-[10px] font-bold">AA</span></Tog>
              <span className="mx-1" />
              {([['left', AlignLeft], ['center', AlignCenter], ['right', AlignRight], ['justify', AlignJustify]] as const).map(([a, Icon]) => (
                <Tog key={a} on={el.align === a} label={`Align ${a}`} onClick={() => set({ align: a })}><Icon className="h-4 w-4" /></Tog>
              ))}
            </div>
            <Col label="Colour" value={el.color} onChange={(color) => set({ color }, 'col')} />
            <Num label="Line height" value={el.lineHeight} min={0.5} max={4} step={0.05} onChange={(lineHeight) => set({ lineHeight }, 'lh')} />
            <Num label="Letter spacing" value={el.letterSpacing} min={-10} max={60} step={0.5} onChange={(letterSpacing) => set({ letterSpacing }, 'ls')} />
            <Col label="Shadow" value={el.shadowColor} allowNone onChange={(shadowColor) => set({ shadowColor, shadowBlur: el.shadowBlur || 4 })} />
            {el.shadowColor && <Num label="Shadow blur" value={el.shadowBlur} min={0} max={60} onChange={(shadowBlur) => set({ shadowBlur }, 'sb')} />}
          </Sec>
        </>
      )}

      {el.type === 'image' && (
        <Sec title="Picture">
          <div className="col-span-2 flex flex-wrap gap-2">
            <Button size="sm" variant="soft" onClick={() => onPickImage((src) => set({ src }))}>{el.src ? 'Change picture' : 'Choose picture'}</Button>
            {el.src && <Button size="sm" variant="ghost" onClick={() => set({ src: '' })}>Remove</Button>}
          </div>
          <Sel label="Fit" value={el.fit} onChange={(v) => set({ fit: v as 'cover' | 'contain' })} options={[{ value: 'cover', label: 'Fill the frame' }, { value: 'contain', label: 'Show whole picture' }]} />
          <Num label="Corner radius" value={el.radius} min={0} max={5000} onChange={(radius) => set({ radius }, 'rad')} />
          <div className="col-span-2 flex gap-2">
            <Button size="sm" variant="ghost" onClick={() => set({ radius: 0 })}>Square</Button>
            <Button size="sm" variant="ghost" onClick={() => set({ radius: 24 })}>Rounded</Button>
            <Button size="sm" variant="ghost" onClick={() => set({ radius: 5000 })}>Circle</Button>
          </div>
          <Num label="Border width" value={el.borderWidth} min={0} max={80} onChange={(borderWidth) => set({ borderWidth }, 'bw')} />
          <Col label="Border colour" value={el.borderColor} onChange={(borderColor) => set({ borderColor }, 'bc')} />
        </Sec>
      )}

      {el.type === 'shape' && (
        <Sec title="Shape">
          <div className="col-span-2"><Sel label="Shape" value={el.shape} onChange={(v) => set({ shape: v as ShapeKind })} options={['rect', 'ellipse', 'line', 'heart', 'diamond', 'frame'].map((s) => ({ value: s, label: s }))} /></div>
          <Col label="Fill" value={el.fill} allowNone onChange={(fill) => set({ fill: fill || 'none' }, 'fill')} />
          <Col label="Fade to" value={el.gradientTo} allowNone onChange={(gradientTo) => set({ gradientTo }, 'gt')} />
          {el.gradientTo && <Num label="Fade angle" value={el.gradientAngle} min={0} max={360} onChange={(gradientAngle) => set({ gradientAngle }, 'ga')} />}
          <Col label="Outline" value={el.stroke} onChange={(stroke) => set({ stroke }, 'st')} />
          <Num label="Outline width" value={el.strokeWidth} min={0} max={80} onChange={(strokeWidth) => set({ strokeWidth }, 'sw')} />
          {(el.shape === 'rect' || el.shape === 'frame') && <Num label="Corner radius" value={el.radius} min={0} max={2000} onChange={(radius) => set({ radius }, 'rad')} />}
        </Sec>
      )}

      {el.type === 'deco' && (
        <Sec title="Decoration">
          <Col label="Main colour" value={el.color} onChange={(color) => set({ color }, 'dc1')} />
          <Col label="Second colour" value={el.color2} onChange={(color2) => set({ color2 }, 'dc2')} />
          <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={el.flipX} onChange={(e) => set({ flipX: e.target.checked })} /> Flip left-right</label>
          <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={el.flipY} onChange={(e) => set({ flipY: e.target.checked })} /> Flip up-down</label>
        </Sec>
      )}

      {el.type === 'qr' && (
        <Sec title="QR code">
          <p className="col-span-2 text-xs text-slate-500">Each guest gets their own QR code here. Keep it at least 80 px wide, on a plain white background, and do not cover it.</p>
        </Sec>
      )}

      <Sec title="Position and size">
        <Num label="X" value={el.x} onChange={(x) => set({ x }, 'x')} />
        <Num label="Y" value={el.y} onChange={(y) => set({ y }, 'y')} />
        <Num label="Width" value={el.w} min={8} onChange={(w) => set({ w }, 'w')} />
        <Num label="Height" value={el.h} min={8} onChange={(h) => set({ h }, 'h')} />
        <Num label="Rotate (deg)" value={el.rotation} min={-360} max={360} onChange={(rotation) => set({ rotation }, 'rot')} />
        <Num label="Opacity %" value={Math.round(el.opacity * 100)} min={0} max={100} onChange={(v) => set({ opacity: v / 100 }, 'op')} />
        <div className="col-span-2 flex flex-wrap gap-1">
          <Button size="sm" variant="ghost" onClick={() => actions.reorder('front')}>To front</Button>
          <Button size="sm" variant="ghost" onClick={() => actions.reorder('up')}>Forward</Button>
          <Button size="sm" variant="ghost" onClick={() => actions.reorder('down')}>Backward</Button>
          <Button size="sm" variant="ghost" onClick={() => actions.reorder('back')}>To back</Button>
        </div>
      </Sec>
    </div>
  )
}
