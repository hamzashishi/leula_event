import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Button, ConfirmButton, Empty, Modal, Spinner, cn, useToast } from '../../../components/ui'
import { api } from '../../../services/api'
import type { EventItem } from '../../../types'
import SideView from './SideView'
import { TEMPLATES, blankDoc } from './templates/library'
import { tokensFor } from './templates/helpers'
import { CARD_H, CARD_W, CATEGORIES, type CardDoc, type UserTemplate } from './types'

const SAMPLE = { guestName: 'Guest Name', number: 'EVT-2026-000000', qrUrl: '' }

export function Thumb({ doc, width = 150 }: { doc: CardDoc; width?: number }) {
  const k = width / CARD_W
  return (
    <div style={{ width, height: CARD_H * k, overflow: 'hidden', borderRadius: 8, boxShadow: '0 2px 10px rgba(0,0,0,.2)', pointerEvents: 'none' }}>
      <div style={{ transform: `scale(${k})`, transformOrigin: 'top left', width: CARD_W, height: CARD_H }}>
        <SideView side={doc.sides.front} width={doc.width} height={doc.height} guest={SAMPLE} />
      </div>
    </div>
  )
}

/** Choose a ready-made design, one of your own saved templates, or a blank card. */
export default function TemplatePicker({ event, onPick, onClose }: { event?: EventItem; onPick: (doc: CardDoc, category: string, name: string) => void; onClose: () => void }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [tab, setTab] = useState<'ready' | 'mine'>('ready')
  const [cat, setCat] = useState('')
  const tokens = useMemo(() => tokensFor(event), [event])
  const built = useMemo(() => TEMPLATES.map((t) => ({ t, doc: t.build(tokens) })), [tokens])
  const mine = useQuery({ queryKey: ['card-templates'], queryFn: () => api.get<UserTemplate[]>('/card-templates/') })
  const remove = useMutation({
    mutationFn: (id: number) => api.del(`/card-templates/${id}/`),
    onSuccess: () => { toast.success('Template deleted'); qc.invalidateQueries({ queryKey: ['card-templates'] }) }, onError: toast.error,
  })
  const catChips = (
    <div className="mb-4 flex flex-wrap gap-2">
      {[{ value: '', label: 'All' }, ...CATEGORIES].map((c) => (
        <button key={c.value} onClick={() => setCat(c.value)}
          className={cn('rounded-full border px-3 py-1 text-xs font-medium', cat === c.value ? 'border-brand bg-brand-soft text-brand' : 'border-slate-200 dark:border-slate-700')}>{c.label}</button>
      ))}
    </div>
  )
  return (
    <Modal open onClose={onClose} title="Choose a design to start from" wide>
      <div className="mb-4 flex gap-2">
        {(['ready', 'mine'] as const).map((k) => (
          <button key={k} onClick={() => setTab(k)} className={cn('rounded-full px-4 py-1.5 text-sm font-semibold', tab === k ? 'bg-brand text-white' : 'bg-slate-100 dark:bg-slate-800')}>
            {k === 'ready' ? 'Ready-made designs' : 'My templates'}
          </button>
        ))}
      </div>
      {catChips}
      {tab === 'ready' ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
          <button onClick={() => onPick(blankDoc(tokens), cat || 'custom', 'New card')} className="flex flex-col items-center gap-2 text-sm">
            <div className="grid place-items-center rounded-lg border-2 border-dashed border-slate-300 text-slate-400" style={{ width: 150, height: 240 }}>＋ Blank</div>
            Blank card
          </button>
          {built.filter((b) => !cat || b.t.category === cat).map(({ t, doc }) => (
            <button key={t.id} onClick={() => onPick(doc, t.category, t.name)} className="flex flex-col items-center gap-2 text-sm hover:opacity-90">
              <Thumb doc={doc} /><span className="font-medium">{t.name}</span>
            </button>
          ))}
        </div>
      ) : mine.isLoading ? <Spinner /> : mine.data && mine.data.filter((m) => !cat || m.category === cat).length ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
          {mine.data.filter((m) => !cat || m.category === cat).map((m) => (
            <div key={m.id} className="flex flex-col items-center gap-2 text-sm">
              <button onClick={() => onPick(m.data, m.category, m.name)}><Thumb doc={m.data} /></button>
              <span className="font-medium">{m.name}</span>
              <ConfirmButton label="Delete" message={`Delete the template "${m.name}"?`} onConfirm={() => remove.mutate(m.id)} />
            </div>
          ))}
        </div>
      ) : <Empty title="No saved templates yet" hint="Open any card and use “Save as template” to reuse it for other events." />}
      <div className="mt-5 flex justify-end"><Button variant="ghost" onClick={onClose}>Cancel</Button></div>
    </Modal>
  )
}
