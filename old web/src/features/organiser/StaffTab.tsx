import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Badge, Button, Card, ConfirmButton, Empty, ErrorBox, Field, Modal, SelectField, Spinner, Table, td, useToast } from '../../components/ui'
import { api } from '../../services/api'
import type { EventItem, Gate, Paged, StaffMember } from '../../types'

const ROLES = [{ value: 'gate_staff', label: 'Gate staff' }, { value: 'event_manager', label: 'Event manager' }]

function StaffModal({ event, gates, member, onClose }: { event: EventItem; gates: Gate[]; member: StaffMember | null; onClose: () => void }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [name, setName] = useState(member?.full_name ?? '')
  const [phone, setPhone] = useState(member?.phone ?? '')
  const [role, setRole] = useState<string>(member?.role ?? 'gate_staff')
  const [gate, setGate] = useState(member?.gate ? String(member.gate) : '')
  const save = useMutation({
    mutationFn: () => {
      const body = { full_name: name, phone, role, gate: gate ? Number(gate) : null }
      return member ? api.patch(`/staff/${member.id}/`, body) : api.post('/staff/', { ...body, event: event.id })
    },
    onSuccess: () => { toast.success(member ? 'Staff updated' : 'Staff added. They received an SMS.'); qc.invalidateQueries({ queryKey: ['staff', event.id] }); onClose() },
    onError: toast.error,
  })
  const submit = (e: FormEvent) => { e.preventDefault(); save.mutate() }
  return (
    <Modal open onClose={onClose} title={member ? `Edit ${member.full_name}` : 'Add staff member'}>
      <form onSubmit={submit} className="space-y-3">
        <Field label="Full name" value={name} onChange={(e) => setName(e.target.value)} required />
        <Field label="Phone number" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required />
        <SelectField label="Role" value={role} onChange={(e) => setRole(e.target.value)} options={ROLES} />
        <SelectField label="Gate" value={gate} onChange={(e) => setGate(e.target.value)}
          options={[{ value: '', label: 'Any gate' }, ...gates.map((g) => ({ value: String(g.id), label: g.name }))]} />
        {!member && <p className="text-xs text-slate-500">They receive an SMS and log in with their phone number. They cannot register themselves.</p>}
        <Button type="submit" loading={save.isPending} className="w-full">{member ? 'Save changes' : 'Add staff'}</Button>
      </form>
    </Modal>
  )
}

export default function StaffTab({ event }: { event: EventItem }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [modal, setModal] = useState<{ member: StaffMember | null } | null>(null)
  const [gateName, setGateName] = useState('')

  const staff = useQuery({ queryKey: ['staff', event.id], queryFn: () => api.get<Paged<StaffMember>>(`/staff/?event=${event.id}&page_size=100`) })
  const gates = useQuery({ queryKey: ['gates', event.id], queryFn: () => api.get<Paged<Gate>>(`/gates/?event=${event.id}&page_size=100`) })
  const refresh = () => qc.invalidateQueries({ queryKey: ['staff', event.id] })

  const toggle = useMutation({
    mutationFn: (m: StaffMember) => api.post(`/staff/${m.id}/${m.is_active ? 'disable' : 'enable'}/`),
    onSuccess: refresh, onError: toast.error,
  })
  const remove = useMutation({
    mutationFn: (id: number) => api.del(`/staff/${id}/`),
    onSuccess: () => { toast.success('Staff deleted'); refresh() }, onError: toast.error,
  })
  const addGate = useMutation({
    mutationFn: () => api.post('/gates/', { event: event.id, name: gateName.trim() }),
    onSuccess: () => { setGateName(''); toast.success('Gate added'); qc.invalidateQueries({ queryKey: ['gates', event.id] }) }, onError: toast.error,
  })

  return (
    <div className="space-y-6">
      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-semibold">Gates</h2>
        </div>
        <Card>
          <div className="mb-3 flex flex-wrap gap-2">
            {gates.data?.results.map((g) => <Badge key={g.id} tone="purple">{g.name}</Badge>)}
            {gates.data && gates.data.results.length === 0 && <span className="text-sm text-slate-500">No gates yet. Add the entrances guests will use.</span>}
          </div>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (gateName.trim()) addGate.mutate() }}>
            <input value={gateName} onChange={(e) => setGateName(e.target.value)} placeholder="e.g. Main gate"
              className="flex-1 rounded-xl border border-transparent bg-slate-100 px-3 py-2 text-sm outline-none focus:border-brand dark:bg-slate-800" />
            <Button type="submit" loading={addGate.isPending}>Add gate</Button>
          </form>
        </Card>
      </section>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-semibold">Staff</h2>
          <Button onClick={() => setModal({ member: null })}>Add staff</Button>
        </div>
        {staff.isLoading ? <Spinner /> : staff.error ? <ErrorBox error={staff.error} /> :
          staff.data && staff.data.results.length ? (
            <Table head={['Name', 'Phone', 'Role', 'Gate', 'Status', 'Actions']}>
              {staff.data.results.map((m) => (
                <tr key={m.id}>
                  <td className={`${td} font-medium`}>{m.full_name}</td>
                  <td className={td}>{m.phone}</td>
                  <td className={td}>{m.role === 'gate_staff' ? 'Gate staff' : 'Event manager'}</td>
                  <td className={td}>{m.gate_name ?? 'Any'}</td>
                  <td className={td}>{m.is_active ? <Badge tone="green">Active</Badge> : <Badge>Disabled</Badge>}</td>
                  <td className={`${td} space-x-2`}>
                    <Button size="sm" variant="soft" onClick={() => setModal({ member: m })}>Edit</Button>
                    <Button size="sm" variant="ghost" onClick={() => toggle.mutate(m)}>{m.is_active ? 'Disable' : 'Enable'}</Button>
                    <ConfirmButton label="Delete" message={`Delete ${m.full_name}? They lose access immediately. Past check-ins keep their name.`} onConfirm={() => remove.mutate(m.id)} />
                  </td>
                </tr>
              ))}
            </Table>
          ) : <Empty title="No staff yet" hint="Add gate staff so they can check guests in with the mobile app." />}
      </section>

      {modal && <StaffModal event={event} gates={gates.data?.results ?? []} member={modal.member} onClose={() => setModal(null)} />}
    </div>
  )
}
