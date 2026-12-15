import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useDeferredValue, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Button, Empty, ErrorBox, PageHeader, Pagination, SelectField, Spinner, StatusBadge, Table, td, useToast } from '../../components/ui'
import { api } from '../../services/api'
import type { Organization, Paged } from '../../types'
import { fmtDate } from '../../utils/format'

export default function AdminCustomers() {
  const [params, setParams] = useSearchParams()
  const status = params.get('status') ?? ''
  const [search, setSearch] = useState('')
  const q = useDeferredValue(search)
  const [page, setPage] = useState(1)
  const qc = useQueryClient()
  const toast = useToast()

  const list = useQuery({
    queryKey: ['orgs', status, q, page],
    queryFn: () => api.get<Paged<Organization>>(`/organizations/?page=${page}&status=${status}&search=${encodeURIComponent(q)}`),
  })
  const act = useMutation({
    mutationFn: ({ id, action }: { id: number; action: 'activate' | 'suspend' }) => api.post(`/organizations/${id}/${action}/`),
    onSuccess: () => { toast.success('Customer updated'); qc.invalidateQueries({ queryKey: ['orgs'] }); qc.invalidateQueries({ queryKey: ['count'] }) },
    onError: toast.error,
  })

  return (
    <>
      <PageHeader title="Customers" subtitle="Organisations that registered on the platform" />
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <input
          value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} placeholder="Search name, email or phone"
          className="rounded-xl border border-transparent bg-slate-100 px-3 py-2.5 text-sm outline-none focus:border-brand dark:bg-slate-800"
        />
        <SelectField
          label="" value={status}
          onChange={(e) => { setParams(e.target.value ? { status: e.target.value } : {}); setPage(1) }}
          options={[{ value: '', label: 'All statuses' }, { value: 'pending', label: 'Pending' }, { value: 'active', label: 'Active' }, { value: 'suspended', label: 'Suspended' }]}
        />
      </div>
      {list.isLoading ? <Spinner /> : list.error ? <ErrorBox error={list.error} /> :
        list.data && list.data.results.length ? (
          <>
            <Table head={['Organisation', 'Email', 'Phone', 'Registered', 'Status', 'Actions']}>
              {list.data.results.map((o) => (
                <tr key={o.id}>
                  <td className={`${td} font-medium`}>{o.name}</td>
                  <td className={td}>{o.email || '-'}</td>
                  <td className={td}>{o.phone || '-'}</td>
                  <td className={td}>{fmtDate(o.created_at)}</td>
                  <td className={td}><StatusBadge status={o.status} /></td>
                  <td className={td}>
                    {o.status !== 'active' && <Button size="sm" onClick={() => act.mutate({ id: o.id, action: 'activate' })}>{o.status === 'pending' ? 'Approve' : 'Reactivate'}</Button>}
                    {o.status === 'active' && <Button size="sm" variant="danger" onClick={() => act.mutate({ id: o.id, action: 'suspend' })}>Suspend</Button>}
                  </td>
                </tr>
              ))}
            </Table>
            <Pagination page={page} count={list.data.count} pageSize={25} onPage={setPage} />
          </>
        ) : <Empty title="No customers found" hint="Customers appear here after they register." />}
    </>
  )
}
