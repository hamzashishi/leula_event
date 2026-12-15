import { useQuery } from '@tanstack/react-query'
import { useDeferredValue, useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge, Button, Empty, ErrorBox, PageHeader, Pagination, Spinner, StatusBadge, Table, td } from '../../components/ui'
import { api } from '../../services/api'
import { useAuth } from '../../services/auth'
import type { EventItem, Paged } from '../../types'
import { EVENT_CATEGORIES, fmtDate, label } from '../../utils/format'

export default function EventsList() {
  const { user } = useAuth()
  const [search, setSearch] = useState('')
  const q = useDeferredValue(search)
  const [page, setPage] = useState(1)
  const list = useQuery({
    queryKey: ['events', q, page],
    queryFn: () => api.get<Paged<EventItem>>(`/events/?page=${page}&search=${encodeURIComponent(q)}`),
  })
  return (
    <>
      <PageHeader title="My events" action={user?.role === 'org_admin' ? <Link to="/app/events/new"><Button>New event</Button></Link> : undefined} />
      <input
        value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} placeholder="Search events"
        className="mb-4 w-full max-w-sm rounded-xl border border-transparent bg-slate-100 px-3 py-2.5 text-sm outline-none focus:border-brand dark:bg-slate-800"
      />
      {list.isLoading ? <Spinner /> : list.error ? <ErrorBox error={list.error} /> :
        list.data && list.data.results.length ? (
          <>
            <Table head={['Event', 'Type', 'Date', 'Venue', 'Guests', 'Status', 'Package', '']}>
              {list.data.results.map((e) => (
                <tr key={e.id}>
                  <td className={`${td} font-medium`}>{e.title}</td>
                  <td className={td}>{label(EVENT_CATEGORIES, e.category)}</td>
                  <td className={td}>{fmtDate(e.date)}</td>
                  <td className={td}>{e.venue || '-'}</td>
                  <td className={td}>{e.guest_count}</td>
                  <td className={td}><StatusBadge status={e.status} /></td>
                  <td className={td}>{e.package ? <Badge tone="purple">{e.package.name}</Badge> : <Badge tone="amber">None</Badge>}</td>
                  <td className={td}><Link to={`/app/events/${e.id}`}><Button size="sm" variant="soft">Open</Button></Link></td>
                </tr>
              ))}
            </Table>
            <Pagination page={page} count={list.data.count} pageSize={25} onPage={setPage} />
          </>
        ) : <Empty title="No events yet" hint="Create an event to start adding guests and sending invitations." />}
    </>
  )
}
