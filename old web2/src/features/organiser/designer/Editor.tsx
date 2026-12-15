import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Download, Redo2, Save, Undo2, X } from 'lucide-react'
import { useEffect, useReducer, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { flushSync } from 'react-dom'
import { Button, Field, Modal, SelectField, cn, useToast } from '../../../components/ui'
import { api } from '../../../services/api'
import type { EventItem, Invitation, Paged } from '../../../types'
import AddPanel from './AddPanel'
import AssetLibrary from './AssetLibrary'
import { addEl, duplicateEl, initHistory, mapSide, patchEl, reducer, removeEl, reorder } from './editorState'
import { download, nodeToPng, pdfFromImages, qrDataUrl, safeName, zipFiles } from './exporter'
import { angleTo, resizeEl, snapMove, type Handle } from './geometry'
import LayersPanel from './LayersPanel'
import PropertiesPanel from './PropertiesPanel'
import SideView from './SideView'
import TemplatePicker from './TemplatePicker'
import { CATEGORIES, type Background, type CardDoc, type El, type GuestData, type SideKey } from './types'

export interface EditorInit { id?: number; name: string; category: string; doc: CardDoc; isPrimary: boolean }
interface Drag { mode: 'move' | 'resize' | 'rotate'; id: string; handle?: Handle; start: { x: number; y: number }; orig: El }

const CURSORS: Record<string, string> = { nw: 'nwse-resize', se: 'nwse-resize', ne: 'nesw-resize', sw: 'nesw-resize', n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize' }
const HANDLE_POS: Record<Handle, [number, number]> = { nw: [0, 0], n: [50, 0], ne: [100, 0], e: [100, 50], se: [100, 100], s: [50, 100], sw: [0, 100], w: [0, 50] }
const handlesFor = (el: El): Handle[] =>
  el.type === 'text' ? ['nw', 'ne', 'se', 'sw', 'e', 'w'] : el.type === 'qr' ? ['nw', 'ne', 'se', 'sw'] : ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']

function SaveTemplateModal({ doc, defaultName, defaultCategory, onClose }: { doc: CardDoc; defaultName: string; defaultCategory: string; onClose: () => void }) {
  const toast = useToast()
  const qc = useQueryClient()
  const [name, setName] = useState(defaultName)
  const [category, setCategory] = useState(defaultCategory)
  const save = useMutation({
    mutationFn: () => api.post('/card-templates/', { name, category, data: doc }),
    onSuccess: () => { toast.success('Saved to My templates'); qc.invalidateQueries({ queryKey: ['card-templates'] }); onClose() }, onError: toast.error,
  })
  return (
    <Modal open onClose={onClose} title="Save as template">
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate() }}>
        <Field label="Template name" value={name} onChange={(e) => setName(e.target.value)} required />
        <SelectField label="Type" value={category} onChange={(e) => setCategory(e.target.value)} options={CATEGORIES} />
        <p className="text-xs text-slate-500">Both sides are saved. Picture frames keep their pictures, and you can reuse the template for any of your events.</p>
        <Button type="submit" loading={save.isPending} className="w-full">Save template</Button>
      </form>
    </Modal>
  )
}

export default function Editor({ event, init, canUpload, onClose }: { event: EventItem; init: EditorInit; canUpload: boolean; onClose: (savedId?: number) => void }) {
  const toast = useToast()
  const qc = useQueryClient()
  const [h, dispatch] = useReducer(reducer, init.doc, initHistory)
  const doc = h.present
  const [side, setSide] = useState<SideKey>('front')
  const [selId, setSelId] = useState<string | null>(null)
  const [name, setName] = useState(init.name)
  const [category, setCategory] = useState(init.category)
  const [designId, setDesignId] = useState(init.id)
  const [isPrimary, setIsPrimary] = useState(init.isPrimary)
  const [savedKey, setSavedKey] = useState(() => JSON.stringify([init.name, init.category, init.doc]))
  const [tool, setTool] = useState<'add' | 'layers'>('add')
  const [library, setLibrary] = useState<{ apply: (url: string) => void } | null>(null)
  const [picker, setPicker] = useState(false)
  const [tplModal, setTplModal] = useState(false)
  const [menu, setMenu] = useState(false)
  const [busy, setBusy] = useState('')
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [guides, setGuides] = useState({ gx: false, gy: false })
  const [guestId, setGuestId] = useState('')
  const [qrUrl, setQrUrl] = useState('')
  const [exportGuest, setExportGuest] = useState<GuestData | null>(null)

  const cur = doc.sides[side]
  const selEl = cur.elements.find((e) => e.id === selId) ?? null
  const dirty = JSON.stringify([name, category, doc]) !== savedKey

  /* ---------- preview guest ---------- */
  const invs = useQuery({ queryKey: ['invitations', event.id, 'editor'], queryFn: () => api.get<Paged<Invitation>>(`/invitations/?event=${event.id}&page_size=200`) })
  const guest = invs.data?.results.find((i) => String(i.id) === guestId)
  useEffect(() => {
    let alive = true
    qrDataUrl(guest?.verify_url ?? 'https://leula.event/v/sample').then((u) => { if (alive) setQrUrl(u) })
    return () => { alive = false }
  }, [guest?.verify_url])
  const guestData: GuestData = { guestName: guest?.guest_name ?? 'Guest Name', number: guest?.number ?? 'EVT-2026-000000', qrUrl }

  /* ---------- zoom ---------- */
  const viewport = useRef<HTMLDivElement>(null)
  const [vp, setVp] = useState({ w: 700, h: 700 })
  const [userZoom, setUserZoom] = useState<number | null>(null)
  useEffect(() => {
    const el = viewport.current
    if (!el) return
    const ro = new ResizeObserver(() => setVp({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    setVp({ w: el.clientWidth, h: el.clientHeight })
    return () => ro.disconnect()
  }, [])
  const fit = Math.max(0.2, Math.min((vp.w - 40) / doc.width, (vp.h - 40) / doc.height, 1.5))
  const zoom = userZoom ?? fit

  /* ---------- editing helpers ---------- */
  const apply = (fn: (d: CardDoc) => CardDoc, key?: string) => dispatch({ t: 'do', fn, key })
  const patchSel = (p: Partial<El>, key?: string) => { if (selId) apply((d) => patchEl(d, side, selId, p), key ? `${selId}:${key}` : undefined) }
  const patchBg = (p: Partial<Background>, key?: string) => apply((d) => mapSide(d, side, (s) => ({ ...s, background: { ...s.background, ...p } })), key ? `bg:${key}` : undefined)
  const addElement = (el: El) => { apply((d) => addEl(d, side, el)); setSelId(el.id) }
  const removeSel = () => { if (selId) { apply((d) => removeEl(d, side, selId)); setSelId(null) } }
  const duplicateSel = () => { if (selId) { const r = duplicateEl(doc, side, selId); apply(() => r.doc); setSelId(r.newId) } }
  const moveLayer = (id: string, to: 'front' | 'back' | 'up' | 'down') => apply((d) => reorder(d, side, id, to))

  /* ---------- drag, resize, rotate ---------- */
  const stage = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const live = useRef({ zoom, side, w: doc.width, h: doc.height })
  live.current = { zoom, side, w: doc.width, h: doc.height }
  const toDesign = (cx: number, cy: number) => {
    const r = stage.current?.getBoundingClientRect()
    return { x: (cx - (r?.left ?? 0)) / live.current.zoom, y: (cy - (r?.top ?? 0)) / live.current.zoom }
  }

  function onStageDown(e: ReactPointerEvent<HTMLDivElement>) {
    const target = e.target as HTMLElement
    const handleEl = target.closest('[data-handle]') as HTMLElement | null
    if (handleEl && selEl) {
      e.preventDefault()
      dispatch({ t: 'begin' })
      const hd = handleEl.dataset.handle as string
      drag.current = { mode: hd === 'rotate' ? 'rotate' : 'resize', handle: hd as Handle, id: selEl.id, start: toDesign(e.clientX, e.clientY), orig: selEl }
      return
    }
    const holder = target.closest('[data-el-id]') as HTMLElement | null
    if (!holder) { setSelId(null); return }
    const id = holder.dataset.elId as string
    setSelId(id)
    const el = cur.elements.find((x) => x.id === id)
    if (el && !el.locked) {
      e.preventDefault()
      dispatch({ t: 'begin' })
      drag.current = { mode: 'move', id, start: toDesign(e.clientX, e.clientY), orig: el }
    }
  }

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = drag.current
      if (!d) return
      const p = toDesign(e.clientX, e.clientY)
      const dx = p.x - d.start.x, dy = p.y - d.start.y
      const { side: sd, w, h: hh } = live.current
      const o = d.orig
      let patch: Partial<El>
      if (d.mode === 'move') {
        const s = snapMove(o.x + dx, o.y + dy, o.w, o.h, w, hh)
        setGuides({ gx: s.gx, gy: s.gy })
        patch = { x: s.x, y: s.y }
      } else if (d.mode === 'rotate') {
        patch = { rotation: angleTo(o, p.x, p.y, e.shiftKey) }
      } else {
        const corner = (d.handle as string).length === 2
        const r = resizeEl(o, d.handle as Handle, dx, dy, (corner && o.type !== 'shape') || e.shiftKey)
        if (o.type === 'text') {
          patch = corner
            ? { x: r.x, y: r.y, w: r.w, h: r.h, fontSize: Math.max(4, Math.round(o.fontSize * (r.w / o.w) * 10) / 10) }
            : { x: r.x, y: r.y, w: r.w }
        } else patch = { x: r.x, y: r.y, w: r.w, h: r.h }
      }
      dispatch({ t: 'live', fn: (dd) => patchEl(dd, sd, d.id, patch) })
    }
    const up = () => { drag.current = null; setGuides({ gx: false, gy: false }) }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- keyboard ---------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) || t.isContentEditable) return
      const mod = e.ctrlKey || e.metaKey
      if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); dispatch({ t: e.shiftKey ? 'redo' : 'undo' }); return }
      if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); dispatch({ t: 'redo' }); return }
      if (!selEl) return
      if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicateSel(); return }
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeSel(); return }
      const step = e.shiftKey ? 10 : 1
      const nudge: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }
      if (nudge[e.key] && !selEl.locked) {
        e.preventDefault()
        const [dx, dy] = nudge[e.key]
        patchSel({ x: selEl.x + dx, y: selEl.y + dy }, 'nudge')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  /* ---------- save ---------- */
  const save = useMutation({
    mutationFn: () => {
      const body = { event: event.id, name, category, data: doc }
      return designId ? api.put<{ id: number }>(`/cards/${designId}/`, body) : api.post<{ id: number }>('/cards/', body)
    },
    onSuccess: (r) => {
      setDesignId(r.id)
      setSavedKey(JSON.stringify([name, category, doc]))
      toast.success('Design saved')
      qc.invalidateQueries({ queryKey: ['cards', event.id] })
    },
    onError: toast.error,
  })
  const makePrimary = useMutation({
    mutationFn: () => api.post(`/cards/${designId}/primary/`),
    onSuccess: () => { setIsPrimary(true); toast.success('This card is now used for every guest invitation'); qc.invalidateQueries({ queryKey: ['cards', event.id] }) },
    onError: toast.error,
  })
  const all = [...doc.sides.front.elements, ...doc.sides.back.elements]
  const hasQr = all.some((e) => e.type === 'qr')
  const hasNumber = all.some((e) => e.type === 'text' && e.text.includes('{{invitation_number}}'))
  const tryClose = () => { if (!dirty || window.confirm('You have unsaved changes. Leave without saving?')) onClose(designId) }

  /* ---------- export ---------- */
  const frontRef = useRef<HTMLDivElement>(null)
  const backRef = useRef<HTMLDivElement>(null)
  const warnEmpty = () => {
    if (all.some((e) => e.type === 'image' && !e.src && !e.hidden)) toast.error(new Error('Some picture frames are empty. They will be blank in the exported card.'))
  }
  const fail = () => toast.error(new Error('Could not create the file. Wait for the pictures to load and try again.'))
  const exportPng = async (which: SideKey) => {
    setMenu(false); setBusy('png')
    try { warnEmpty(); download(await nodeToPng((which === 'front' ? frontRef : backRef).current as HTMLElement, 3), `${safeName(guestData.number)}-${which}.png`) } catch { fail() } finally { setBusy('') }
  }
  const exportPdf = async () => {
    setMenu(false); setBusy('pdf')
    try {
      warnEmpty()
      const images = [await nodeToPng(frontRef.current as HTMLElement, 3), await nodeToPng(backRef.current as HTMLElement, 3)]
      const url = URL.createObjectURL(pdfFromImages(images, doc.width, doc.height))
      download(url, `${safeName(guestData.number)}.pdf`)
      setTimeout(() => URL.revokeObjectURL(url), 5000)
    } catch { fail() } finally { setBusy('') }
  }
  const exportZip = async () => {
    setMenu(false)
    if (!window.confirm('Create a ZIP with one card image for every guest? This can take a few minutes for a big guest list.')) return
    setBusy('zip')
    try {
      warnEmpty()
      const list: Invitation[] = []
      for (let page = 1; ; page++) {
        const r = await api.get<Paged<Invitation>>(`/invitations/?event=${event.id}&page=${page}&page_size=200`)
        list.push(...r.results)
        if (!r.next) break
      }
      if (!list.length) { toast.error(new Error('There are no invitations yet. Generate invitations first.')); return }
      const files: { name: string; dataUrl: string }[] = []
      for (let i = 0; i < list.length; i++) {
        const g = list[i]
        const qr = await qrDataUrl(g.verify_url)
        flushSync(() => setExportGuest({ guestName: g.guest_name, number: g.number, qrUrl: qr }))
        const base = `${safeName(g.number)}-${safeName(g.guest_name)}`
        files.push({ name: `${base}-front.png`, dataUrl: await nodeToPng(frontRef.current as HTMLElement, 2) })
        if (doc.sides.back.elements.length) files.push({ name: `${base}-back.png`, dataUrl: await nodeToPng(backRef.current as HTMLElement, 2) })
        setProgress({ done: i + 1, total: list.length })
      }
      const url = URL.createObjectURL(await zipFiles(files))
      download(url, `${safeName(event.title)}-cards.zip`)
      setTimeout(() => URL.revokeObjectURL(url), 10000)
    } catch { fail() } finally { setExportGuest(null); setProgress(null); setBusy('') }
  }

  const applyTemplate = (newDoc: CardDoc, cat: string, tplName: string) => {
    if (dirty && !window.confirm('Replace the current design with this template? You can undo it.')) return
    apply(() => newDoc)
    setCategory(cat)
    if (!designId) setName(tplName)
    setSelId(null)
    setPicker(false)
  }
  const stageGuest = exportGuest ?? guestData
  const sideEls = cur.elements

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-slate-100 dark:bg-slate-950">
      {/* top bar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
        <button onClick={tryClose} aria-label="Close editor" className="rounded-full p-2 hover:bg-slate-100 dark:hover:bg-slate-800"><X className="h-5 w-5" /></button>
        <input value={name} onChange={(e) => setName(e.target.value)} aria-label="Design name" className="w-44 rounded-lg border border-transparent bg-slate-100 px-3 py-1.5 text-sm font-semibold outline-none focus:border-brand dark:bg-slate-800" />
        <div className="flex overflow-hidden rounded-lg border border-slate-200 text-sm dark:border-slate-700">
          {(['front', 'back'] as const).map((s) => (
            <button key={s} onClick={() => { setSide(s); setSelId(null) }} className={cn('px-3 py-1.5 font-medium capitalize', side === s ? 'bg-brand text-white' : 'bg-white dark:bg-slate-900')}>{s}</button>
          ))}
        </div>
        <button aria-label="Undo" disabled={!h.past.length} onClick={() => dispatch({ t: 'undo' })} className="rounded-lg p-2 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"><Undo2 className="h-4 w-4" /></button>
        <button aria-label="Redo" disabled={!h.future.length} onClick={() => dispatch({ t: 'redo' })} className="rounded-lg p-2 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"><Redo2 className="h-4 w-4" /></button>
        <select aria-label="Zoom" value={userZoom ?? 'fit'} onChange={(e) => setUserZoom(e.target.value === 'fit' ? null : Number(e.target.value))} className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900">
          <option value="fit">Fit ({Math.round(fit * 100)}%)</option>
          {[0.5, 0.75, 1, 1.25].map((z) => <option key={z} value={z}>{z * 100}%</option>)}
        </select>
        <select aria-label="Preview as guest" value={guestId} onChange={(e) => setGuestId(e.target.value)} className="max-w-[190px] rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900">
          <option value="">Preview: sample guest</option>
          {(invs.data?.results ?? []).map((i) => <option key={i.id} value={i.id}>{i.guest_name}</option>)}
        </select>
        <div className="flex-1" />
        {dirty && <span className="text-xs font-medium text-amber-600">Unsaved</span>}
        <Button size="sm" variant="ghost" onClick={() => setPicker(true)}>Templates</Button>
        <Button size="sm" variant="ghost" onClick={() => setTplModal(true)}>Save as template</Button>
        <div className="relative">
          <Button size="sm" variant="ghost" loading={!!busy} onClick={() => setMenu((m) => !m)}><Download className="h-4 w-4" /> Export</Button>
          {menu && (
            <div className="absolute right-0 top-10 z-50 w-60 rounded-xl border border-slate-200 bg-white p-1 text-sm shadow-xl dark:border-slate-700 dark:bg-slate-900">
              {([['PNG, front (high quality)', () => exportPng('front')], ['PNG, back', () => exportPng('back')], ['PDF, front and back (print)', exportPdf], ['All guests (ZIP of PNG)', exportZip]] as const).map(([l, fn]) => (
                <button key={l} onClick={fn} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800">{l}</button>
              ))}
            </div>
          )}
        </div>
        {designId && !isPrimary && <Button size="sm" variant="soft" disabled={dirty} loading={makePrimary.isPending} onClick={() => makePrimary.mutate()} title={dirty ? 'Save first' : ''}>Use for invitations</Button>}
        {isPrimary && <span className="rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-green-700">Used for invitations</span>}
        <Button size="sm" loading={save.isPending} onClick={() => save.mutate()}><Save className="h-4 w-4" /> Save</Button>
      </div>
      {(!hasQr || !hasNumber) && (
        <div className="bg-amber-100 px-4 py-1.5 text-xs text-amber-800">
          Every invitation must show a QR code and the invitation number. Add a QR code and the text {'{{invitation_number}}'} (Add tab, Guest fields) before using this card for invitations.
        </div>
      )}
      {progress && <div className="bg-brand px-4 py-1.5 text-xs text-white">Creating cards: {progress.done} of {progress.total}. Please keep this page open.</div>}

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* left: tools */}
        <aside className="order-2 max-h-72 w-full shrink-0 overflow-y-auto border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 lg:order-1 lg:max-h-none lg:w-72 lg:border-r">
          <div className="mb-3 flex rounded-lg bg-slate-100 p-1 text-sm dark:bg-slate-800">
            {(['add', 'layers'] as const).map((t) => (
              <button key={t} onClick={() => setTool(t)} className={cn('flex-1 rounded-md py-1 font-medium capitalize', tool === t && 'bg-white shadow dark:bg-slate-700')}>{t === 'add' ? 'Add' : 'Layers'}</button>
            ))}
          </div>
          {tool === 'add'
            ? <AddPanel onAdd={addElement} onPickImage={() => setLibrary({ apply: (url) => { addElement({ id: `i${Date.now().toString(36)}`, type: 'image', x: 150, y: 250, w: 300, h: 300, rotation: 0, opacity: 1, src: url, fit: 'cover', radius: 0, borderWidth: 0, borderColor: '#ffffff' }); setLibrary(null) } })} />
            : <LayersPanel elements={sideEls} selId={selId} onSelect={setSelId} onPatch={(id, p) => apply((d) => patchEl(d, side, id, p))} onMove={(id, dir) => moveLayer(id, dir)} />}
        </aside>

        {/* centre: canvas */}
        <div ref={viewport} className="order-1 relative min-h-[420px] flex-1 overflow-auto p-5 lg:order-2" onPointerDown={(e) => { if (e.target === e.currentTarget) setSelId(null) }}>
          <div style={{ width: doc.width * zoom, height: doc.height * zoom, margin: '0 auto', position: 'relative' }}>
            <div ref={stage} onPointerDown={onStageDown}
              style={{ width: doc.width, height: doc.height, transform: `scale(${zoom})`, transformOrigin: 'top left', position: 'absolute', left: 0, top: 0, touchAction: 'none', userSelect: 'none', boxShadow: '0 10px 40px rgba(0,0,0,.25)' }}>
              <SideView side={cur} width={doc.width} height={doc.height} guest={guestData} interactive />
              {guides.gx && <div style={{ position: 'absolute', left: doc.width / 2, top: 0, bottom: 0, width: 1 / zoom, background: '#ec4899', pointerEvents: 'none' }} />}
              {guides.gy && <div style={{ position: 'absolute', top: doc.height / 2, left: 0, right: 0, height: 1 / zoom, background: '#ec4899', pointerEvents: 'none' }} />}
              {selEl && !selEl.hidden && (
                <div style={{ position: 'absolute', left: selEl.x, top: selEl.y, width: selEl.w, height: selEl.h, transform: `rotate(${selEl.rotation}deg)`, border: `${1.5 / zoom}px solid #6A47F0`, boxSizing: 'border-box', pointerEvents: 'none' }}>
                  {!selEl.locked && handlesFor(selEl).map((hd) => (
                    <div key={hd} data-handle={hd} style={{ position: 'absolute', left: `${HANDLE_POS[hd][0]}%`, top: `${HANDLE_POS[hd][1]}%`, width: 12 / zoom, height: 12 / zoom, transform: 'translate(-50%,-50%)', background: '#fff', border: `${1.5 / zoom}px solid #6A47F0`, borderRadius: 3 / zoom, pointerEvents: 'auto', cursor: CURSORS[hd] }} />
                  ))}
                  {!selEl.locked && (
                    <div data-handle="rotate" title="Rotate" style={{ position: 'absolute', left: '50%', top: -28 / zoom, width: 14 / zoom, height: 14 / zoom, transform: 'translate(-50%,-50%)', background: '#6A47F0', borderRadius: '50%', pointerEvents: 'auto', cursor: 'grab' }} />
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* right: properties */}
        <aside className="order-3 max-h-80 w-full shrink-0 overflow-y-auto border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 lg:max-h-none lg:w-80 lg:border-l">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold">{selEl ? 'Edit item' : 'Card background'}</h2>
            <select aria-label="Design type" value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800">
              {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          </div>
          <PropertiesPanel el={selEl} background={cur.background} onPatch={patchSel} onBg={patchBg}
            onPickImage={(applyUrl) => setLibrary({ apply: (url) => { applyUrl(url); setLibrary(null) } })}
            actions={{ duplicate: duplicateSel, remove: removeSel, reorder: (to) => selId && moveLayer(selId, to) }} />
        </aside>
      </div>

      {/* hidden stage used for exports: exact size, no editor chrome */}
      <div aria-hidden style={{ position: 'fixed', left: -99999, top: 0, pointerEvents: 'none' }}>
        <div ref={frontRef}><SideView side={doc.sides.front} width={doc.width} height={doc.height} guest={stageGuest} forExport /></div>
        <div ref={backRef}><SideView side={doc.sides.back} width={doc.width} height={doc.height} guest={stageGuest} forExport /></div>
      </div>

      {library && <AssetLibrary eventId={event.id} canUpload={canUpload} onPick={library.apply} onClose={() => setLibrary(null)} />}
      {picker && <TemplatePicker event={event} onPick={applyTemplate} onClose={() => setPicker(false)} />}
      {tplModal && <SaveTemplateModal doc={doc} defaultName={name} defaultCategory={category} onClose={() => setTplModal(false)} />}
    </div>
  )
}

