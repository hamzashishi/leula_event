import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useDeferredValue, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Badge, Button, ConfirmButton, Empty, ErrorBox, Field, Modal, Pagination, SelectField, Spinner, Table, td, useToast } from '../../components/ui'
import { api } from '../../services/api'
import type { EventItem, Guest, ImportReport, Paged } from '../../types'
import { GUEST_CATEGORIES, clean, label } from '../../utils/format'

const schema = z.object({
  full_name: z.string().min(2, 'Enter the guest name'),
  phone: z.string(),
  email: z.string().refine((v) => !v || /^\S+@\S+\.\S+$/.test(v), 'Enter a valid email'),
  category: z.string(),
})
type Values = z.infer<typeof schema>

function AddGuest({ event, onClose, onDone }: { event: EventItem; onClose: () => void; onDone: () => void }) {
  const toast = useToast()
  const { register, handleSubmit, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(schema), defaultValues: { full_name: '', phone: '', email: '', category: 'general' },
  })
  const add = useMutation({
    mutationFn: (v: Values) => api.post('/guests/', { event: event.id, ...clean(v) }),
    onSuccess: () => { toast.success('Guest added'); onDone(); onClose() }, onError: toast.error,
  })
  return (
    <Modal open onClose={onClose} title="Add guest">
      <form onSubmit={handleSubmit((v) => add.mutate(v))} className="space-y-3" noValidate>
        <Field label="Full name" error={errors.full_name?.message} {...register('full_name')} />
        <Field label="Phone number" type="tel" placeholder="0713 000 111" {...register('phone')} />
        <Field label="Email (optional)" type="email" error={errors.email?.message} {...register('email')} />
        <SelectField label="Category" options={GUEST_CATEGORIES} {...register('category')} />
        <Button type="submit" loading={add.isPending} className="w-full">Add guest</Button>
      </form>
    </Modal>
  )
}

function ImportGuests({ event, onClose, onDone }: { event: EventItem; onClose: () => void; onDone: () => void }) {
  const toast = useToast()
  const [file, setFile] = useState<File | null>(null)
  const [report, setReport] = useState<ImportReport | null>(null)
  const upload = useMutation({
    mutationFn: () => {
      const form = new FormData()
      form.append('event', String(event.id))
      form.append('file', file as File)
      return api.upload<ImportReport>('/guests/import/', form)
    },
    onSuccess: (r) => { setReport(r); onDone() }, onError: toast.error,
  })
  const template = () => {
    const blob = new Blob(['name,phone,email,category\nSaid Hamza,0713000111,,vip\n'], { type: 'text/csv' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob); a.download = 'guests-template.csv'; a.click()
    URL.revokeObjectURL(a.href)
  }
  return (
    <Modal open onClose={onClose} title="Import guests">
      {report ? (
        <div className="space-y-3 text-sm">
          <p><b>{report.created}</b> guest(s) added.</p>
          {report.duplicates.length > 0 && <p>{report.duplicates.length} duplicate phone number(s) skipped (rows {report.duplicates.map((d) => d.row).join(', ')}).</p>}
          {report.errors.length > 0 && (
            <div><p className="font-medium">Rows with problems:</p>
              <ul className="list-disc pl-5">{report.errors.map((e) => <li key={e.row}>Row {e.row}: {e.error}</li>)}</ul></div>
          )}
          <Button className="w-full" onClick={onClose}>Done</Button>
        </div>
      ) : (
        <div className="space-y-3 text-sm">
          <p className="text-slate-500">Upload a .csv or .xlsx file with the columns <b>name</b>, phone, email and category (vip, family, friends, general, corporate, staff).</p>
          <Button variant="ghost" size="sm" onClick={template}>Download CSV template</Button>
          <input type="file" accept=".csv,.xlsx" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="block w-full text-sm" />
          <Button className="w-full" disabled={!file} loading={upload.isPending} onClick={() => upload.mutate()}>Import</Button>
        </div>
      )}
    </Modal>
  )
}

export default function GuestsTab({ event, onChanged }: { event: EventItem; onChanged: () => void }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [search, setSearch] = useState('')
  const q = useDeferredValue(search)
  const [category, setCategory] = useState('')
  const [page, setPage] = useState(1)
  const [modal, setModal] = useState<'add' | 'import' | null>(null)

  const list = useQuery({
    queryKey: ['guests', event.id, q, category, page],
    queryFn: () => api.get<Paged<Guest>>(`/guests/?event=${event.id}&page=${page}&category=${category}&search=${encodeURIComponent(q)}`),
  })
  const changed = () => { qc.invalidateQueries({ queryKey: ['guests', event.id] }); onChanged() }
  const remove = useMutation({
    mutationFn: (id: number) => api.del(`/guests/${id}/`),
    onSuccess: () => { toast.success('Guest deleted'); changed() }, onError: toast.error,
  })

  return (
    <>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} placeholder="Search name, phone or number"
          className="min-w-[200px] flex-1 rounded-xl border border-transparent bg-slate-100 px-3 py-2.5 text-sm outline-none focus:border-brand dark:bg-slate-800" />
        <div className="w-44">
          <SelectField label="" value={category} onChange={(e) => { setCategory(e.target.value); setPage(1) }}
            options={[{ value: '', label: 'All categories' }, ...GUEST_CATEGORIES]} />
        </div>
        <Button variant="ghost" onClick={() => setModal('import')}>Import CSV / Excel</Button>
        <Button onClick={() => setModal('add')}>Add guest</Button>
      </div>

      {list.isLoading ? <Spinner /> : list.error ? <ErrorBox error={list.error} /> :
        list.data && list.data.results.length ? (
          <>
            <Table head={['Name', 'Phone', 'Category', 'Invitation no.', 'Checked in', '']}>
              {list.data.results.map((g) => (
                <tr key={g.id}>
                  <td className={`${td} font-medium`}>{g.full_name}</td>
                  <td className={td}>{g.phone ?? '-'}</td>
                  <td className={td}><Badge tone="purple">{label(GUEST_CATEGORIES, g.category)}</Badge></td>
                  <td className={`${td} font-mono text-xs`}>{g.invitation_number ?? '-'}</td>
                  <td className={td}>{g.checked_in ? <Badge tone="green">Yes</Badge> : '-'}</td>
                  <td className={td}>{!g.checked_in && <ConfirmButton label="Delete" message={`Delete ${g.full_name}?`} onConfirm={() => remove.mutate(g.id)} />}</td>
                </tr>
              ))}
            </Table>
            <Pagination page={page} count={list.data.count} pageSize={25} onPage={setPage} />
          </>
        ) : <Empty title="No guests yet" hint={event.package ? 'Add guests one by one or import a spreadsheet.' : 'A package must be assigned by the platform owner before you can add guests.'} />}

      {modal === 'add' && <AddGuest event={event} onClose={() => setModal(null)} onDone={changed} />}
      {modal === 'import' && <ImportGuests event={event} onClose={() => setModal(null)} onDone={changed} />}
    </>
  )
}
