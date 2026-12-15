import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Badge, Button, Card, Empty, ErrorBox, PageHeader, Spinner, Stat, StatusBadge } from '../../components/ui'
import { api } from '../../services/api'
import { useAuth } from '../../services/auth'
import type { EventItem, Paged } from '../../types'
import { fmtDate } from '../../utils/format'

export default function OrgDashboard() {
  const { user } = useAuth()
  const q = useQuery({ queryKey: ['events', 'all'], queryFn: () => api.get<Paged<EventItem>>('/events/?page_size=100') })
  const events = q.data?.results ?? []
  const today = new Date().toISOString().slice(0, 10)
  const upcoming = events.filter((e) => e.date >= today && e.status !== 'cancelled')
  const guests = events.reduce((n, e) => n + e.guest_count, 0)
  const noPackage = events.filter((e) => !e.package && e.status !== 'cancelled')

  return (
    <>
      <PageHeader
        title={`Hello, ${user?.full_name.split(' ')[0] ?? ''}`}
        subtitle={user?.organization_name ?? ''}
        action={user?.role === 'org_admin' ? <Link to="/app/events/new"><Button>New event</Button></Link> : undefined}
      />
      {q.isLoading ? <Spinner /> : q.error ? <ErrorBox error={q.error} /> : (
        <>
          <div className="mb-5 grid gap-3 sm:grid-cols-3">
            <Stat label="Events" value={q.data?.count ?? 0} />
            <Stat label="Upcoming" value={upcoming.length} />
            <Stat label="Guests" value={guests} />
          </div>
          {noPackage.length > 0 && (
            <Card className="mb-5 border-amber-200 bg-amber-50 text-sm dark:bg-amber-900/20">
              {noPackage.length} event(s) have no package yet. Ask the platform owner to assign one before adding guests.
            </Card>
          )}
          <h2 className="mb-2 font-semibold">Next events</h2>
          {upcoming.length === 0 ? (
            <Empty title="No upcoming events" hint="Create your first event to start inviting guests."
              action={user?.role === 'org_admin' ? <Link to="/app/events/new"><Button>Create event</Button></Link> : undefined} />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {upcoming.slice(0, 4).map((e) => (
                <Link key={e.id} to={`/app/events/${e.id}`}>
                  <Card className="transition hover:border-brand">
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-semibold">{e.title}</div><StatusBadge status={e.status} />
                    </div>
                    <div className="mt-1 text-sm text-slate-500">{fmtDate(e.date)} · {e.venue || 'Venue not set'}</div>
                    <div className="mt-3 flex items-center gap-2 text-sm">
                      <span>{e.guest_count} guests</span>
                      {e.package ? <Badge tone="purple">{e.package.name}</Badge> : <Badge tone="amber">No package</Badge>}
                    </div>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </>
      )}
    </>
  )
}
