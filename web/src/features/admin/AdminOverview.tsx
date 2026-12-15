import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Card, Empty, ErrorBox, PageHeader, Spinner, Stat } from '../../components/ui'
import { api } from '../../services/api'
import type { AuditLog, Organization, Paged, EventItem } from '../../types'
import { fmtDateTime } from '../../utils/format'

const count = <T,>(path: string) => api.get<Paged<T>>(path).then((r) => r.count)

export default function AdminOverview() {
  const customers = useQuery({ queryKey: ['count', 'customers'], queryFn: () => count<Organization>('/organizations/?page_size=1') })
  const active = useQuery({ queryKey: ['count', 'active'], queryFn: () => count<Organization>('/organizations/?status=active&page_size=1') })
  const pending = useQuery({ queryKey: ['count', 'pending'], queryFn: () => count<Organization>('/organizations/?status=pending&page_size=1') })
  const events = useQuery({ queryKey: ['count', 'events'], queryFn: () => count<EventItem>('/events/?page_size=1') })
  const audit = useQuery({ queryKey: ['audit', 'recent'], queryFn: () => api.get<Paged<AuditLog>>('/audit-logs/?page_size=6') })

  return (
    <>
      <PageHeader title="Platform overview" subtitle="Live numbers from your database" />
      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Customers" value={customers.data ?? '-'} />
        <Stat label="Active customers" value={active.data ?? '-'} />
        <Stat label="Waiting for approval" value={pending.data ?? '-'} hint="Review in Customers" />
        <Stat label="Events" value={events.data ?? '-'} />
      </div>

      {!!pending.data && (
        <Card className="mb-5 flex items-center justify-between border-amber-200 bg-amber-50 dark:bg-amber-900/20">
          <span className="text-sm">{pending.data} new customer(s) are waiting for approval.</span>
          <Link to="/admin/customers?status=pending" className="text-sm font-semibold text-brand">Review</Link>
        </Card>
      )}

      <h2 className="mb-2 font-semibold">Recent activity</h2>
      {audit.isLoading ? <Spinner /> : audit.error ? <ErrorBox error={audit.error} /> :
        audit.data && audit.data.results.length ? (
          <Card className="divide-y divide-slate-100 p-0 dark:divide-slate-800">
            {audit.data.results.map((a) => (
              <div key={a.id} className="flex justify-between gap-3 px-4 py-3 text-sm">
                <span>{a.summary}</span><span className="shrink-0 text-slate-500">{fmtDateTime(a.created_at)}</span>
              </div>
            ))}
          </Card>
        ) : <Empty title="No activity yet" hint="Package assignments and account changes will appear here." />}
    </>
  )
}
