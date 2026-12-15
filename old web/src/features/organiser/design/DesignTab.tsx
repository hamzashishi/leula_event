import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toJpeg, toPng } from 'html-to-image'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Badge, Button, Card, Field, SelectField, Spinner, cn, useToast } from '../../../components/ui'
import { api, fetchBlob } from '../../../services/api'
import type { DesignAssetInfo, DesignResponse, EventItem, Invitation, Paged } from '../../../types'
import CardView, { CARD_H, CARD_W, PlaceholderQr, type CardAssets } from './CardView'
import {
  BODY_FONTS, NAME_FONTS, PRESETS, SCRIPT_FONTS, TEXT_FIELDS, TITLE_FONTS,
  defaultDesign, mergeDesign, type CardDesign, type CardTexts,
} from './designDefaults'

const SLOTS: { kind: DesignAssetInfo['kind']; label: string; hint: string }[] = [
  { kind: 'medallion', label: 'Photo in the circle', hint: 'Couple, celebrant or rings' },
  { kind: 'panel', label: 'Side panel picture', hint: 'Optional pattern or texture' },
  { kind: 'top', label: 'Top decoration', hint: 'Flowers or logo, transparent PNG is best' },
]

function ScaledCard({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(380)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setW(el.clientWidth))
    ro.observe(el)
    setW(el.clientWidth)
    return () => ro.disconnect()
  }, [])
  const s = Math.min(1, w / CARD_W)
  return (
    <div ref={box} className="w-full">
      <div style={{ width: CARD_W * s, height: CARD_H * s, margin: '0 auto' }}>
        <div style={{ transform: `scale(${s})`, transformOrigin: 'top left', width: CARD_W, height: CARD_H }}>{children}</div>
      </div>
    </div>
  )
}

const areaCls = 'mt-1 block w-full rounded-xl border border-transparent bg-slate-100 px-3 py-2.5 text-sm outline-none transition focus:border-brand focus:bg-brand-soft dark:bg-slate-800 dark:focus:bg-slate-700'

export default function DesignTab({ event }: { event: EventItem }) {
  const qc = useQueryClient()
  const toast = useToast()
  const cardRef = useRef<HTMLDivElement>(null)
  const started = useRef(false)

  const base = useMemo(() => defaultDesign(event), [event])
  const [design, setDesign] = useState<CardDesign>(base)
  const [saved, setSaved] = useState(JSON.stringify(base))
  const [guestId, setGuestId] = useState('')
  const [qrUrl, setQrUrl] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const q = useQuery({ queryKey: ['design', event.id], queryFn: () => api.get<DesignResponse>(`/events/${event.id}/design/`) })
  const invs = useQuery({
    queryKey: ['invitations', event.id, 'preview'],
    queryFn: () => api.get<Paged<Invitation>>(`/invitations/?event=${event.id}&page_size=100`),
  })

  useEffect(() => {
    if (q.data && !started.current) {
      started.current = true
      const merged = mergeDesign(base, q.data.data)
      setDesign(merged)
      setSaved(JSON.stringify(merged))
    }
  }, [q.data, base])

  const canCustomize = q.data?.can_customize ?? false
  const assets: CardAssets = useMemo(() => {
    const m: CardAssets = {}
    q.data?.assets.forEach((a) => { m[a.kind] = a.url })
    return m
  }, [q.data])

  const guest = invs.data?.results.find((i) => String(i.id) === guestId) ?? null
  useEffect(() => {
    setQrUrl(null)
    if (!guest) return
    let u: string | null = null
    fetchBlob(`/invitations/${guest.id}/qr/`).then((b) => { u = URL.createObjectURL(b); setQrUrl(u) }).catch(() => undefined)
    return () => { if (u) URL.revokeObjectURL(u) }
  }, [guest?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const dirty = JSON.stringify(design) !== saved
  const setText = (k: keyof CardTexts, v: string) => setDesign((d) => ({ ...d, texts: { ...d.texts, [k]: v } }))
  const setStyle = (patch: Partial<CardDesign['style']>) => setDesign((d) => ({ ...d, style: { ...d.style, ...patch } }))
  const setFont = (k: keyof CardDesign['style']['fonts'], v: string) =>
    setDesign((d) => ({ ...d, style: { ...d.style, fonts: { ...d.style.fonts, [k]: v } } }))

  const save = useMutation({
    mutationFn: () => api.put<DesignResponse>(`/events/${event.id}/design/`, { data: design }),
    onSuccess: () => { setSaved(JSON.stringify(design)); toast.success('Card design saved'); qc.invalidateQueries({ queryKey: ['design', event.id] }) },
    onError: toast.error,
  })
  const upload = useMutation({
    mutationFn: ({ kind, file }: { kind: string; file: File }) => {
      if (file.size > 5 * 1024 * 1024) throw new Error('The picture must be smaller than 5 MB.')
      const form = new FormData()
      form.append('kind', kind)
      form.append('file', file)
      return api.upload(`/events/${event.id}/design/assets/`, form)
    },
    onSuccess: () => { toast.success('Picture uploaded'); qc.invalidateQueries({ queryKey: ['design', event.id] }) },
    onError: toast.error,
  })
  const removeAsset = useMutation({
    mutationFn: (id: number) => api.del(`/design/assets/${id}/`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['design', event.id] }),
    onError: toast.error,
  })

  const number = guest?.number ?? 'EVT-0000-000000'
  const exportCard = async (kind: 'png' | 'jpg') => {
    if (!cardRef.current) return
    setBusy(true)
    try {
      await document.fonts.ready
      const opts = { pixelRatio: 2, backgroundColor: design.style.paper }  // no cacheBust: it would break blob: QR images
      const url = kind === 'png' ? await toPng(cardRef.current, opts) : await toJpeg(cardRef.current, { ...opts, quality: 0.95 })
      const a = document.createElement('a')
      a.href = url
      a.download = `${number}.${kind}`
      a.click()
    } catch {
      toast.error(new Error('Could not create the image. Wait for the pictures to load and try again.'))
    } finally { setBusy(false) }
  }

  if (q.isLoading) return <Spinner />
  const groups = Array.from(new Set(TEXT_FIELDS.map((f) => f.group)))
  const fontSel = (label: string, key: keyof CardDesign['style']['fonts'], list: { label: string; value: string }[]) => (
    <SelectField label={label} value={design.style.fonts[key]} disabled={!canCustomize} onChange={(e) => setFont(key, e.target.value)}
      options={list.map((f) => ({ value: f.value, label: f.label }))} />
  )

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)]">
      <div className="space-y-4">
        {!canCustomize && (
          <Card className="border-amber-200 bg-amber-50 text-sm dark:bg-amber-900/20">
            {event.package
              ? `The ${event.package.name} package includes the standard card with your text only. Ask the platform owner for a package with custom design to change colours, fonts and pictures.`
              : 'This event has no package yet. Ask the platform owner to assign one.'}
          </Card>
        )}

        <Card>
          <h2 className="mb-3 font-semibold">1. Colour theme</h2>
          <div className="mb-4 flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button key={p.id} disabled={!canCustomize}
                onClick={() => setStyle({ preset: p.id, panel: p.panel, wine: p.wine, gold: p.gold, paper: p.paper })}
                className={cn('flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium disabled:opacity-50',
                  design.style.preset === p.id ? 'border-brand bg-brand-soft text-brand' : 'border-slate-200 dark:border-slate-700')}>
                <span className="flex"><i className="h-4 w-4 rounded-l-full" style={{ background: p.panel }} /><i className="h-4 w-4 rounded-r-full" style={{ background: p.gold }} /></span>
                {p.name}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {([['panel', 'Side panel'], ['wine', 'Names'], ['gold', 'Gold text'], ['paper', 'Paper']] as const).map(([k, l]) => (
              <label key={k} className="text-xs font-medium text-slate-600 dark:text-slate-300">{l}
                <input type="color" disabled={!canCustomize} value={design.style[k]} onChange={(e) => setStyle({ [k]: e.target.value, preset: 'custom' } as Partial<CardDesign['style']>)}
                  className="mt-1 block h-10 w-full cursor-pointer rounded-lg border border-slate-200 bg-transparent p-1 disabled:opacity-50 dark:border-slate-700" />
              </label>
            ))}
          </div>
        </Card>

        <Card>
          <h2 className="mb-3 font-semibold">2. Fonts</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {fontSel('Big title', 'title', TITLE_FONTS)}
            {fontSel('Handwritten lines', 'script', SCRIPT_FONTS)}
            {fontSel('Names and dates', 'names', NAME_FONTS)}
            {fontSel('Small text', 'body', BODY_FONTS)}
          </div>
        </Card>

        <Card>
          <h2 className="mb-1 font-semibold">3. Pictures</h2>
          <p className="mb-3 text-xs text-slate-500">JPG, PNG or WEBP, up to 5 MB. A new upload replaces the old one.</p>
          <div className="grid gap-3 sm:grid-cols-3">
            {SLOTS.map((s) => {
              const current = q.data?.assets.find((a) => a.kind === s.kind)
              return (
                <div key={s.kind} className="rounded-xl border border-slate-200 p-3 text-center dark:border-slate-700">
                  <div className="mx-auto mb-2 grid h-20 w-20 place-items-center overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800">
                    {current ? <img src={current.url} alt="" crossOrigin="anonymous" className="h-full w-full object-cover" /> : <span className="text-2xl">🖼️</span>}
                  </div>
                  <div className="text-xs font-semibold">{s.label}</div>
                  <div className="mb-2 text-[11px] text-slate-500">{s.hint}</div>
                  <label className={cn('inline-block cursor-pointer rounded-full bg-brand-soft px-3 py-1.5 text-xs font-semibold text-brand', !canCustomize && 'pointer-events-none opacity-50')}>
                    {upload.isPending && upload.variables?.kind === s.kind ? 'Uploading...' : current ? 'Replace' : 'Upload'}
                    <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" disabled={!canCustomize}
                      onChange={(e) => { const f = e.target.files?.[0]; if (f) upload.mutate({ kind: s.kind, file: f }); e.target.value = '' }} />
                  </label>
                  {current && <button className="ml-2 text-xs text-red-600" onClick={() => removeAsset.mutate(current.id)}>Remove</button>}
                </div>
              )
            })}
          </div>
        </Card>

        <Card>
          <h2 className="mb-3 font-semibold">4. Words on the card</h2>
          <div className="space-y-5">
            {groups.map((g) => (
              <div key={g}>
                <div className="mb-2 text-xs font-bold uppercase tracking-wide text-brand">{g}</div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {TEXT_FIELDS.filter((f) => f.group === g).map((f) => f.multiline ? (
                    <label key={f.key} className="block text-sm sm:col-span-2">
                      <span className="font-medium text-slate-600 dark:text-slate-300">{f.label}</span>
                      <textarea rows={f.key === 'quote' ? 3 : 2} className={areaCls} value={design.texts[f.key]} onChange={(e) => setText(f.key, e.target.value)} />
                    </label>
                  ) : (
                    <Field key={f.key} label={f.label} value={design.texts[f.key]} onChange={(e) => setText(f.key, e.target.value)} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="lg:sticky lg:top-20 lg:self-start">
        <Card className="bg-slate-100 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Live preview</h2>
            {dirty ? <Badge tone="amber">Unsaved changes</Badge> : <Badge tone="green">Saved</Badge>}
          </div>
          <SelectField label="Preview as guest" value={guestId} onChange={(e) => setGuestId(e.target.value)}
            options={[{ value: '', label: 'Sample guest' }, ...(invs.data?.results ?? []).map((i) => ({ value: String(i.id), label: `${i.guest_name} (${i.number})` }))]} />
          <div className="mt-3">
            <ScaledCard>
              <CardView ref={cardRef} design={design} assets={assets}
                guestName={guest?.guest_name ?? 'Sample Guest'} number={number}
                qr={guest ? (qrUrl ? <img src={qrUrl} alt="" width={96} height={96} /> : <div className="h-24 w-24" />) : <PlaceholderQr />} />
            </ScaledCard>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button loading={save.isPending} disabled={!dirty} onClick={() => save.mutate()} className="col-span-2">Save design</Button>
            <Button variant="ghost" loading={busy} onClick={() => exportCard('png')}>Download PNG</Button>
            <Button variant="ghost" loading={busy} onClick={() => exportCard('jpg')}>Download JPG</Button>
            <Button variant="soft" className="col-span-2" onClick={() => setDesign(mergeDesign(base, undefined))}>Reset to the suggested card</Button>
          </div>
          <p className="mt-3 text-xs text-slate-500">Every guest gets their own QR code and number at the bottom. Choose a guest above to see their card. Sending cards on WhatsApp comes with the messaging phase.</p>
        </Card>
      </div>
    </div>
  )
}
