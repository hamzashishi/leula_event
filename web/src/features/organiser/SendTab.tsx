import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useDeferredValue, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useSearchParams } from 'react-router-dom'
import { Badge, Button, Card, Empty, ErrorBox, Pagination, Spinner, cn, useToast } from '../../components/ui'
import { api } from '../../services/api'
import type { EventItem, Invitation, Paged } from '../../types'
import { fmtDateTime } from '../../utils/format'
import SideView from './designer/SideView'
import { download, nodeToPng, qrDataUrl, safeName, zipFiles } from './designer/exporter'
import { tokensFor } from './designer/templates/helpers'
import type { GuestData, SavedDesign, SavedDesignSummary } from './designer/types'

const PRESETS = {
  Kiswahili: 'Habari {{guest_name}}, umealikwa kwa moyo mkunjufu kwenye {{event_title}}.\n📅 {{date}}\n🕓 {{time}}\n📍 {{venue}}\n\nNamba yako ya mwaliko ni {{invitation_number}}. Tafadhali onyesha kadi iliyoambatishwa (QR code) getini. Karibu sana!',
  English: 'Hello {{guest_name}}, you are warmly invited to {{event_title}}.\n📅 {{date}}\n🕓 {{time}}\n📍 {{venue}}\n\nYour invitation number is {{invitation_number}}. Please show the attached card (QR code) at the gate. We look forward to seeing you!',
  Short: 'Habari {{guest_name}}, karibu {{event_title}}, {{date}}, {{venue}}. Namba ya mwaliko: {{invitation_number}}.',
}
type Choice = keyof typeof PRESETS | 'My own'
const CHOICES: Choice[] = ['Kiswahili', 'English', 'Short', 'My own']
const SAMPLE: GuestData = { guestName: 'Guest Name', number: 'GRBXHKN3', qrUrl: '' }

function fillMessage(tpl: string, e: EventItem, inv: Pick<Invitation, 'guest_name' | 'number'>) {
  const t = tokensFor(e)
  const map: Record<string, string> = {
    guest_name: inv.guest_name, event_title: e.title, date: t.dateLong, time: t.timeRange,
    venue: [e.venue, e.address].filter(Boolean).join(', ') || t.venue, invitation_number: inv.number,
  }
  return tpl.replace(/\{\{(\w+)\}\}/g, (m, k: string) => map[k] ?? m)
}
const waLink = (phone: string | null, text: string) =>
  phone ? `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}` : ''

const smsLink = (phone: string | null, text: string) =>
  phone ? `sms:${phone}${/iPhone|iPad/.test(navigator.userAgent) ? '&' : '?'}body=${encodeURIComponent(text)}` : ''

async function allInvitations(eventId: number) {
  const out: Invitation[] = []
  for (let page = 1; ; page++) {
    const r = await api.get<Paged<Invitation>>(`/invitations/?event=${eventId}&page=${page}&page_size=200`)
    out.push(...r.results)
    if (!r.next) return out
  }
}

/** Send invitations by hand: pick a ready message, then send each guest their own card, with sent tracking. */
export default function SendTab({ event }: { event: EventItem }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [, setParams] = useSearchParams()
  const textKey = `leula.msg.${event.id}`
  const choiceKey = `leula.msgchoice.${event.id}`
  const [custom, setCustom] = useState(() => localStorage.getItem(textKey) ?? PRESETS.Kiswahili)
  const [choice, setChoice] = useState<Choice>(() => {
    const saved = localStorage.getItem(choiceKey) as Choice | null
    if (saved && CHOICES.includes(saved)) return saved
    /* keep a message that was written on the old screen */
    const old = localStorage.getItem(textKey)
    if (!old) return 'Kiswahili'
    return (Object.keys(PRESETS) as (keyof typeof PRESETS)[]).find((k) => PRESETS[k] === old) ?? 'My own'
  })
  const message = choice === 'My own' ? custom : PRESETS[choice]
  const [filter, setFilter] = useState<'all' | 'false' | 'true'>('all')
  const [search, setSearch] = useState('')
  const q = useDeferredValue(search)
  const [page, setPage] = useState(1)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [zip, setZip] = useState<{ done: number; total: number } | null>(null)
  const [stageGuest, setStageGuest] = useState<GuestData>(SAMPLE)
  const frontRef = useRef<HTMLDivElement>(null)
  const backRef = useRef<HTMLDivElement>(null)

  const canShareFiles = useMemo(() => {
    try { return typeof navigator !== 'undefined' && !!navigator.canShare && navigator.canShare({ files: [new File(['x'], 'a.png', { type: 'image/png' })] }) } catch { return false }
  }, [])

  /* the card chosen for invitations */
  const cards = useQuery({ queryKey: ['cards', event.id], queryFn: () => api.get<SavedDesignSummary[]>(`/cards/?event=${event.id}`) })
  const primary = cards.data?.find((c) => c.is_primary)
  const design = useQuery({ enabled: !!primary, queryKey: ['card', primary?.id], queryFn: () => api.get<SavedDesign>(`/cards/${primary?.id}/`) })
  const doc = design.data?.data

  const list = useQuery({
    queryKey: ['send', event.id, 'list', filter, q, page],
    queryFn: () => api.get<Paged<Invitation>>(`/invitations/?event=${event.id}&page=${page}&search=${encodeURIComponent(q)}${filter === 'all' ? '' : `&sent=${filter}`}`),
  })
  const sentCount = useQuery({ queryKey: ['send', event.id, 'sent'], queryFn: () => api.get<Paged<Invitation>>(`/invitations/?event=${event.id}&sent=true&page_size=1`) })
  const totalCount = useQuery({ queryKey: ['send', event.id, 'total'], queryFn: () => api.get<Paged<Invitation>>(`/invitations/?event=${event.id}&page_size=1`) })
  const refresh = () => qc.invalidateQueries({ queryKey: ['send', event.id] })
  const mark = useMutation({ mutationFn: (v: { id: number; channel: string }) => api.post(`/invitations/${v.id}/mark-sent/`, { channel: v.channel }), onSuccess: refresh, onError: toast.error })
  const unmark = useMutation({ mutationFn: (id: number) => api.post(`/invitations/${id}/unmark-sent/`), onSuccess: refresh, onError: toast.error })

  const pick = (c: Choice) => { setChoice(c); localStorage.setItem(choiceKey, c) }
  const saveCustom = (v: string) => { setCustom(v); localStorage.setItem(textKey, v) }

  /* draw one guest's card with the saved design */
  const makeCard = async (inv: Invitation, size = 2) => {
    const qr = await qrDataUrl(inv.verify_url)
    flushSync(() => setStageGuest({ guestName: inv.guest_name, number: inv.number, qrUrl: qr }))
    return nodeToPng(frontRef.current as HTMLElement, size)
  }
  const wrap = async (inv: Invitation, fn: () => Promise<void>) => {
    setBusyId(inv.id)
    try { await fn() } catch (e) { if ((e as Error).name !== 'AbortError') toast.error(new Error('Could not prepare the card. Wait for the pictures to load and try again.')) } finally { setBusyId(null) }
  }
  const downloadCard = (inv: Invitation) => wrap(inv, async () => download(await makeCard(inv), `${safeName(inv.number)}-${safeName(inv.guest_name)}.png`))
  const shareCard = (inv: Invitation) => wrap(inv, async () => {
    const dataUrl = await makeCard(inv)
    const file = new File([await (await fetch(dataUrl)).blob()], `${safeName(inv.number)}.png`, { type: 'image/png' })
    await navigator.share({ files: [file], text: fillMessage(message, event, inv) })
    mark.mutate({ id: inv.id, channel: 'other' })
  })

  const exportZip = async () => {
    if (!window.confirm('Create a ZIP with one card image for every guest? This can take a few minutes for a big guest list.')) return
    try {
      const all = await allInvitations(event.id)
      const files: { name: string; dataUrl: string }[] = []
      for (let i = 0; i < all.length; i++) {
        files.push({ name: `${safeName(all[i].number)}-${safeName(all[i].guest_name)}.png`, dataUrl: await makeCard(all[i]) })
        setZip({ done: i + 1, total: all.length })
      }
      const url = URL.createObjectURL(await zipFiles(files))
      download(url, `${safeName(event.title)}-cards.zip`)
      setTimeout(() => URL.revokeObjectURL(url), 10000)
    } catch { toast.error(new Error('Could not create the ZIP. Try again.')) } finally { setZip(null) }
  }
  const exportCsv = async () => {
    const all = await allInvitations(event.id)
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`
    const rows = [['Guest', 'Phone', 'Invitation number', 'WhatsApp link', 'Message', 'Sent'], ...all.map((i) => {
      const m = fillMessage(message, event, i)
      return [i.guest_name, i.guest_phone ?? '', i.number, waLink(i.guest_phone, m), m, i.sent_at ? 'yes' : 'no']
    })]
    const blob = new Blob(['﻿' + rows.map((r) => r.map(esc).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    download(url, `${safeName(event.title)}-guests.csv`)
    setTimeout(() => URL.revokeObjectURL(url), 5000)
  }

  if (cards.isLoading) return <Spinner />
  if (!primary) {
    return <Empty title="Choose the invitation card first" hint="Open the Card design tab, finish your card, and click “Use for invitations”. Then come back here to send it."
      action={<Button onClick={() => setParams({ tab: 'design' })}>Go to Card design</Button>} />
  }
  if (totalCount.data && totalCount.data.count === 0) {
    return <Empty title="There are no invitations yet" hint="Add your guests, then generate their invitations. Each guest gets their own number and QR code."
      action={<Button onClick={() => setParams({ tab: 'invitations' })}>Go to Invitations</Button>} />
  }

  const total = totalCount.data?.count ?? 0
  const sent = sentCount.data?.count ?? 0
  const first = list.data?.results[0] ?? { guest_name: 'Said Hamza', number: SAMPLE.number }
  const filters = [['all', 'All', total], ['false', 'Not sent', Math.max(0, total - sent)], ['true', 'Sent', sent]] as const
  const field = 'w-full rounded-xl border border-transparent bg-slate-100 px-3 py-2.5 text-sm outline-none focus:border-brand dark:bg-slate-800'
  const menuItem = 'block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100 disabled:opacity-50 dark:hover:bg-slate-800'

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Card>
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <div className="font-semibold">{sent} of {total} sent</div>
          <div className="text-sm text-slate-500">{total ? Math.round((sent / total) * 100) : 0}%</div>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className="h-full rounded-full bg-green-500 transition-all" style={{ width: `${total ? (sent / total) * 100 : 0}%` }} /></div>
      </Card>

      <Card>
        <h2 className="mb-3 font-semibold">1. Choose a message</h2>
        <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {CHOICES.map((c) => (
            <button key={c} type="button" aria-pressed={choice === c} onClick={() => pick(c)}
              className={cn('rounded-xl border px-3 py-2 text-sm font-medium', choice === c ? 'border-brand bg-brand-soft text-brand' : 'border-slate-200 dark:border-slate-700')}>{c}</button>
          ))}
        </div>
        {choice === 'My own' && (
          <div className="mb-3">
            <textarea rows={6} value={custom} onChange={(e) => saveCustom(e.target.value)} aria-label="Your message" className={field} />
            <p className="mt-1 text-xs text-slate-500">Words inside {'{{ }}'}, such as {'{{guest_name}}'}, are replaced with each guest's details.</p>
          </div>
        )}
        <div className="mb-1 text-xs text-slate-500">Preview for {first.guest_name}</div>
        <div className="max-w-md whitespace-pre-wrap break-words rounded-2xl rounded-tl-sm bg-[#dcf8c6] p-3 text-sm text-slate-900">{fillMessage(message, event, first)}</div>
      </Card>

      <section>
        <h2 className="mb-2 font-semibold">2. Send to your guests</h2>
        {!doc && design.isLoading && <Spinner />}
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {filters.map(([k, l, n]) => (
            <button key={k} type="button" onClick={() => { setFilter(k); setPage(1) }} className={cn('rounded-full border px-3 py-1.5 text-xs font-medium', filter === k ? 'border-brand bg-brand-soft text-brand' : 'border-slate-200 dark:border-slate-700')}>{l} ({n})</button>
          ))}
          <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} placeholder="Search guest or number" className={cn(field, 'min-w-[180px] flex-1')} />
        </div>
        {list.isLoading ? <Spinner /> : list.error ? <ErrorBox error={list.error} /> :
          list.data && list.data.results.length ? (
            <>
              <div className="space-y-2">
                {list.data.results.map((i) => {
                  const text = fillMessage(message, event, i)
                  const link = waLink(i.guest_phone, text)
                  return (
                    <Card key={i.id} className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium">{i.guest_name}</span>
                          {i.sent_at ? <Badge tone="green">Sent {fmtDateTime(i.sent_at)}</Badge> : <Badge tone="amber">Not sent</Badge>}
                        </div>
                        <div className="text-xs text-slate-500">
                          {i.guest_phone ?? <span className="text-red-600">No phone</span>} · <span className="font-mono">{i.number}</span>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {canShareFiles && <Button size="sm" loading={busyId === i.id} disabled={!doc} onClick={() => shareCard(i)}>Share card</Button>}
                        {link
                          ? <a href={link} target="_blank" rel="noopener noreferrer" onClick={() => mark.mutate({ id: i.id, channel: 'whatsapp' })}><Button size="sm" variant={canShareFiles ? 'ghost' : 'primary'} tabIndex={-1}>WhatsApp</Button></a>
                          : <Button size="sm" variant="ghost" disabled>WhatsApp</Button>}
                        {i.guest_phone && <a href={smsLink(i.guest_phone, text)} onClick={() => mark.mutate({ id: i.id, channel: 'sms' })}><Button size="sm" variant="ghost" tabIndex={-1}>SMS</Button></a>}
                        <details className="relative">
                          <summary className="cursor-pointer list-none rounded-lg px-3 py-1.5 text-sm font-medium text-slate-500">{busyId === i.id ? 'Working…' : 'More ▾'}</summary>
                          <div className="absolute right-0 z-10 mt-1 w-44 rounded-xl border border-slate-200 bg-white p-1 shadow-lg dark:border-slate-700 dark:bg-slate-900">
                            <button type="button" className={menuItem} disabled={!doc || busyId !== null} onClick={() => downloadCard(i)}>Download card</button>
                            {i.sent_at
                              ? <button type="button" className={menuItem} onClick={() => unmark.mutate(i.id)}>Undo sent</button>
                              : <button type="button" className={menuItem} onClick={() => mark.mutate({ id: i.id, channel: 'other' })}>Mark as sent</button>}
                          </div>
                        </details>
                      </div>
                    </Card>
                  )
                })}
              </div>
              <Pagination page={page} count={list.data.count} pageSize={25} onPage={setPage} />
            </>
          ) : <Empty title="No guests in this list" hint="Change the filter or the search." />}
      </section>

      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="soft" loading={!!zip} onClick={exportZip}>{zip ? `Cards ${zip.done}/${zip.total}` : 'Download all cards (ZIP)'}</Button>
        <Button size="sm" variant="ghost" onClick={exportCsv}>Download guest list (CSV)</Button>
      </div>
      <details className="text-xs text-slate-500">
        <summary className="cursor-pointer font-medium">How sending works</summary>
        <p className="mt-2">On a phone, <b>Share card</b> sends the card picture and message. On a computer, choose <b>More → Download card</b>, click <b>WhatsApp</b>, then attach the picture in the chat. SMS carries the words only. Clicking WhatsApp or SMS marks the guest as sent. If you did not send it, choose <b>More → Undo sent</b>.</p>
      </details>

      {/* hidden stage that draws each guest's card */}
      {doc && (
        <div aria-hidden style={{ position: 'fixed', left: -99999, top: 0, pointerEvents: 'none' }}>
          <div ref={frontRef}><SideView side={doc.sides.front} width={doc.width} height={doc.height} guest={stageGuest} forExport /></div>
          <div ref={backRef}><SideView side={doc.sides.back} width={doc.width} height={doc.height} guest={stageGuest} forExport /></div>
        </div>
      )}
    </div>
  )
}
