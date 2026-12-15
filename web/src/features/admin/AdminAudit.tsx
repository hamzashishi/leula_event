import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Empty, ErrorBox, PageHeader, Pagination, Spinner, Table, td } from '../../components/ui'
import { api } from '../../services/api'
import type { AuditLog, Paged } from '../../types'
import { fmtDateTime } from '../../utils/format'

export default function AdminAudit() {
  const [page, setPage] = useState(1)
  const q = useQuery({ queryKey: ['audit', page], queryFn: () => api.get<Paged<AuditLog>>(`/audit-logs/?page=${page}`) })
  return (
    <>
      <PageHeader title="Audit logs" subtitle="Every package assignment, account and staff change is recorded." />
      {q.isLoading ? <Spinner /> : q.error ? <ErrorBox error={q.error} /> :
        q.data && q.data.results.length ? (
          <>
            <Table head={['When', 'Who', 'Action']}>
              {q.data.results.map((a) => (
                <tr key={a.id}>
                  <td className={td}>{fmtDateTime(a.created_at)}</td>
                  <td className={td}>{a.actor_name || 'System'}</td>
                  <td className={`${td} whitespace-normal`}>{a.summary}</td>
                </tr>
              ))}
            </Table>
            <Pagination page={page} count={q.data.count} pageSize={25} onPage={setPage} />
          </>
        ) : <Empty title="Nothing recorded yet" />}
    </>
  )
}
