import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Badge, Button, Empty, ErrorBox, Field, Modal, PageHeader, Pagination, SelectField, Spinner, StatusBadge, Table, td, useToast } from '../../components/ui'
import { api } from '../../services/api'
import type { EventItem, Organization, Paged, Pkg } from '../../types'
import { fmtDate } from '../../utils/format'

function AssignModal({ event, onClose }: { event: EventItem; onClose: () => void }) {
  const qc = useQueryClient()
  const toast = useToast()
  const packages = useQuery({ queryKey: ['packages'], queryFn: () => api.get<Pkg[]>('/packages/') })
  const [pkg, setPkg] = useState('')
  const [until, setUntil] = useState(event.date)
  const assign = useMutation({
    mutationFn: () => api.put(`/events/${event.id}/package/`, { package: Number(pkg || packages.data?.[0]?.id), valid_until: until }),
    onSuccess: () => { toast.success('Package assigned'); qc.invalidateQueries({ queryKey: ['admin-events'] }); onClose() },
    onError: toast.error,
  })
  return (
    <Modal open onClose={onClose} title={`Assign package: ${event.title}`}>
      {packages.isLoading ? <Spinner /> : (
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); assign.mutate() }}>
          <SelectField label="Package" value={pkg} onChange={(e) => setPkg(e.target.value)}
            options={(packages.data ?? []).map((p) => ({ value: String(p.id), label: `${p.name} (${p.max_guests} guests)` }))} />
          <Field label="Valid until" type="date" value={until} onChange={(e) => setUntil(e.target.value)} required />
          <p className="text-xs text-slate-500">Payment is handled outside the system. This change is saved in the audit log.</p>
          <Button type="submit" loading={assign.isPending} className="w-full">Assign package</Button>
        </form>
      )}
    </Modal>
  )
}

export default function AdminEvents() {
  const [page, setPage] = useState(1)
  const [target, setTarget] = useState<EventItem | null>(null)
  const events = useQuery({ queryKey: ['admin-events', page], queryFn: () => api.get<Paged<EventItem>>(`/events/?page=${page}`) })
  const orgs = useQuery({ queryKey: ['org-names'], queryFn: () => api.get<Paged<Organization>>('/organizations/?page_size=200') })
  const name = (id: number) => orgs.data?.results.find((o) => o.id === id)?.name ?? `#${id}`

  return (
    <>
      <PageHeader title="Events" subtitle="All events on the platform. Assign a package to each one." />
      {events.isLoading ? <Spinner /> : events.error ? <ErrorBox error={events.error} /> :
        events.data && events.data.results.length ? (
          <>
            <Table head={['Event', 'Organisation', 'Date', 'Guests', 'Status', 'Package', '']}>
              {events.data.results.map((e) => (
                <tr key={e.id}>
                  <td className={`${td} font-medium`}>{e.title}</td>
                  <td className={td}>{name(e.organization)}</td>
                  <td className={td}>{fmtDate(e.date)}</td>
                  <td className={td}>{e.guest_count}</td>
                  <td className={td}><StatusBadge status={e.status} /></td>
                  <td className={td}>{e.package ? <Badge tone="purple">{e.package.name} until {fmtDate(e.package.valid_until)}</Badge> : <Badge tone="amber">None</Badge>}</td>
                  <td className={td}><Button size="sm" variant="soft" onClick={() => setTarget(e)}>{e.package ? 'Change' : 'Assign'}</Button></td>
                </tr>
              ))}
            </Table>
            <Pagination page={page} count={events.data.count} pageSize={25} onPage={setPage} />
          </>
        ) : <Empty title="No events yet" hint="Events appear after organisers create them." />}
      {target && <AssignModal event={target} onClose={() => setTarget(null)} />}
    </>
  )
}
