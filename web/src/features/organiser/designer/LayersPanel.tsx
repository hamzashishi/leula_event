import { ArrowDown, ArrowUp, Eye, EyeOff, Lock, LockOpen } from 'lucide-react'
import { cn } from '../../../components/ui'
import type { El } from './types'

const label = (e: El) =>
  e.name || (e.type === 'text' ? e.text.replace(/\n/g, ' ').slice(0, 26) || 'Text' : e.type === 'deco' ? e.deco : e.type === 'qr' ? 'QR code' : e.type === 'image' ? 'Picture' : e.shape)
const icon = (e: El) => ({ text: 'T', image: '🖼', shape: '◼', deco: '✿', qr: '▦' }[e.type])

/** All elements on this side, top layer first. Lets you select hidden or locked items. */
export default function LayersPanel({ elements, selId, onSelect, onPatch, onMove }: {
  elements: El[]; selId: string | null; onSelect: (id: string) => void
  onPatch: (id: string, p: Partial<El>) => void; onMove: (id: string, dir: 'up' | 'down') => void
}) {
  const list = [...elements].reverse()
  if (!list.length) return <p className="text-sm text-slate-500">This side is empty. Add something from the Add tab.</p>
  return (
    <ul className="space-y-1">
      {list.map((e) => (
        <li key={e.id} className={cn('flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs', e.id === selId ? 'border-brand bg-brand-soft dark:bg-slate-800' : 'border-slate-200 dark:border-slate-700')}>
          <button className="flex min-w-0 flex-1 items-center gap-2 text-left" onClick={() => onSelect(e.id)}>
            <span className="grid h-5 w-5 shrink-0 place-items-center rounded bg-slate-100 text-[10px] dark:bg-slate-700">{icon(e)}</span>
            <span className={cn('truncate', e.hidden && 'opacity-40')}>{label(e)}</span>
          </button>
          <button aria-label={e.hidden ? 'Show' : 'Hide'} onClick={() => onPatch(e.id, { hidden: !e.hidden })}>{e.hidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}</button>
          <button aria-label={e.locked ? 'Unlock' : 'Lock'} onClick={() => onPatch(e.id, { locked: !e.locked })}>{e.locked ? <Lock className="h-3.5 w-3.5 text-amber-600" /> : <LockOpen className="h-3.5 w-3.5" />}</button>
          <button aria-label="Bring forward" onClick={() => onMove(e.id, 'up')}><ArrowUp className="h-3.5 w-3.5" /></button>
          <button aria-label="Send backward" onClick={() => onMove(e.id, 'down')}><ArrowDown className="h-3.5 w-3.5" /></button>
        </li>
      ))}
    </ul>
  )
}
