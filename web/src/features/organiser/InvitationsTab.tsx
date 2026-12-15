import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useDeferredValue, useEffect, useState } from 'react'
import { Badge, Button, Card, ConfirmButton, Empty, ErrorBox, Modal, Pagination, Spinner, Table, td, useToast } from '../../components/ui'
import { api, fetchBlob } from '../../services/api'
import type { EventItem, Invitation, Paged } from '../../types'
import { fmtDateTime } from '../../utils/format'

function QrModal({ inv, onClose }: { inv: Invitation; onClose: () => void }) {
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let u: string | null = null
    fetchBlob(`/invitations/${inv.id}/qr/`).then((b) => { u = URL.createObjectURL(b); setUrl(u) }).catch(() => setFailed(true))
    return () => { if (u) URL.revokeObjectURL(u) }
  }, [inv.id])
  return (
    <Modal open onClose={onClose} title={inv.guest_name}>
      <div className="text-center">
        {failed ? <p className="text-sm text-red-600">Could not load the QR code.</p> : url ? (
          <div className="mx-auto w-fit rounded-xl bg-white p-3"><img src={url} alt={`QR code for ${inv.number}`} className="h-56 w-56" /></div>
        ) : <Spinner />}
        <div className="mt-3 font-mono text-lg font-bold">{inv.number}</div>
        <p className="text-xs text-slate-500">Show this code or the number at the gate.</p>
        {url && <a href={url} download={`${inv.number}.png`}><Button variant="ghost" size="sm" className="mt-3">Download QR image</Button></a>}
      </div>
    </Modal>
  )
}

export default function InvitationsTab({ event }: { event: EventItem }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [search, setSearch] = useState('')
  const q = useDeferredValue(search)
  const [page, setPage] = useState(1)
  const [qr, setQr] = useState<Invitation | null>(null)

  const list = useQuery({
    queryKey: ['invitations', event.id, q, page],
    queryFn: () => api.get<Paged<Invitation>>(`/invitations/?event=${event.id}&page=${page}&search=${encodeURIComponent(q)}`),
  })
  const refresh = () => qc.invalidateQueries({ queryKey: ['invitations', event.id] })
  const generate = useMutation({
    mutationFn: () => api.post<{ created: number }>(`/events/${event.id}/invitations/generate/`),
    onSuccess: (r) => { toast.success(r.created ? `${r.created} invitation(s) created` : 'Every guest already has an invitation'); refresh(); qc.invalidateQueries({ queryKey: ['guests', event.id] }) },
    onError: toast.error,
  })
  const cancel = useMutation({
    mutationFn: (id: number) => api.post(`/invitations/${id}/cancel/`),
    onSuccess: () => { toast.success('Invitation cancelled'); refresh() }, onError: toast.error,
  })
  const copy = async (link: string) => {
    try { await navigator.clipboard.writeText(link); toast.success('Link copied') } catch { toast.error(new Error('Could not copy the link')) }
  }

  const total = list.data?.count ?? 0
  const missing = Math.max(0, event.guest_count - total)

  return (
    <>
      <Card className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm">
          <div className="font-semibold">{total} of {event.guest_count} guests have an invitation</div>
          <div className="text-slate-500">Each invitation gets its own unique number and QR code.</div>
        </div>
        <Button loading={generate.isPending} disabled={!missing} onClick={() => generate.mutate()}>
          {missing ? `Generate ${missing} invitation(s)` : 'All generated'}
        </Button>
      </Card>

      <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} placeholder="Search by name, phone or number"
        className="mb-4 w-full max-w-sm rounded-xl border border-transparent bg-slate-100 px-3 py-2.5 text-sm outline-none focus:border-brand dark:bg-slate-800" />

      {list.isLoading ? <Spinner /> : list.error ? <ErrorBox error={list.error} /> :
        list.data && list.data.results.length ? (
          <>
            <Table head={['Number', 'Guest', 'Status', 'Checked in', 'Actions']}>
              {list.data.results.map((i) => (
                <tr key={i.id}>
                  <td className={`${td} font-mono text-xs`}>{i.number}</td>
                  <td className={`${td} font-medium`}>{i.guest_name}</td>
                  <td className={td}>{i.status === 'active' ? <Badge tone="green">Active</Badge> : <Badge tone="red">Cancelled</Badge>}</td>
                  <td className={td}>{i.checked_in_at ? fmtDateTime(i.checked_in_at) : '-'}</td>
                  <td className={`${td} space-x-2`}>
                    <Button size="sm" variant="soft" onClick={() => setQr(i)}>QR code</Button>
                    <Button size="sm" variant="ghost" onClick={() => copy(i.verify_url)}>Copy link</Button>
                    {i.status === 'active' && !i.checked_in_at && (
                      <ConfirmButton label="Cancel" message={`Cancel the invitation for ${i.guest_name}? They will not be allowed in.`} onConfirm={() => cancel.mutate(i.id)} />
                    )}
                  </td>
                </tr>
              ))}
            </Table>
            <Pagination page={page} count={list.data.count} pageSize={25} onPage={setPage} />
          </>
        ) : <Empty title="No invitations yet" hint="Add guests, then generate their invitations." />}
      {qr && <QrModal inv={qr} onClose={() => setQr(null)} />}
    </>
  )
}
