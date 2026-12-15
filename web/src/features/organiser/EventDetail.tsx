import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Badge, Button, Card, ConfirmButton, ErrorBox, SelectField, Spinner, StatusBadge, cn, useToast } from '../../components/ui'
import { api } from '../../services/api'
import { useAuth } from '../../services/auth'
import type { EventItem } from '../../types'
import { EVENT_CATEGORIES, fmtDate, label } from '../../utils/format'
import DesignerTab from './designer/DesignerTab'
import GuestsTab from './GuestsTab'
import InvitationsTab from './InvitationsTab'
import SendTab from './SendTab'
import StaffTab from './StaffTab'

const STATUSES = ['draft', 'upcoming', 'ongoing', 'completed', 'cancelled'].map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1) }))

export default function EventDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const toast = useToast()
  const isAdmin = user?.role === 'org_admin'

  const q = useQuery({ queryKey: ['event', id], queryFn: () => api.get<EventItem>(`/events/${id}/`) })
  const refresh = () => { qc.invalidateQueries({ queryKey: ['event', id] }); qc.invalidateQueries({ queryKey: ['events'] }) }
  const setStatus = useMutation({
    mutationFn: (status: string) => api.patch(`/events/${id}/`, { status }),
    onSuccess: () => { toast.success('Status updated'); refresh() }, onError: toast.error,
  })
  const remove = useMutation({
    mutationFn: () => api.del(`/events/${id}/`),
    onSuccess: () => { toast.success('Event deleted'); refresh(); navigate('/app/events') }, onError: toast.error,
  })
  const duplicate = useMutation({
    mutationFn: () => api.post<EventItem>(`/events/${id}/duplicate/`),
    onSuccess: (e) => { toast.success('Event duplicated'); qc.invalidateQueries({ queryKey: ['events'] }); navigate(`/app/events/${e.id}`) }, onError: toast.error,
  })

  if (q.isLoading) return <Spinner />
  if (q.error || !q.data) return <ErrorBox error={q.error} />
  const e = q.data

  const tabs = [['overview', 'Overview'], ['guests', 'Guests'], ['invitations', 'Invitations'], ['design', 'Card design'], ['send', 'Send invitations'], ...(isAdmin ? [['staff', 'Staff and gates']] : [])]
  const tab = params.get('tab') ?? 'overview'

  return (
    <>
      <Link to="/app/events" className="text-sm text-brand">‹ All events</Link>
      <div className="mb-4 mt-1 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold tracking-tight">{e.title}</h1>
        <StatusBadge status={e.status} />
        {e.package ? <Badge tone="purple">{e.package.name} until {fmtDate(e.package.valid_until)}</Badge> : <Badge tone="amber">No package yet</Badge>}
      </div>
      <div className="mb-5 flex gap-1 overflow-x-auto border-b border-slate-200 dark:border-slate-800">
        {tabs.map(([key, text]) => (
          <button key={key} onClick={() => setParams({ tab: key })}
            className={cn('whitespace-nowrap border-b-2 px-4 py-2 text-sm font-medium', tab === key ? 'border-brand text-brand' : 'border-transparent text-slate-500')}>
            {text}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <h2 className="mb-3 font-semibold">Details</h2>
            <dl className="space-y-2 text-sm">
              {([
                ['Type', label(EVENT_CATEGORIES, e.category)], ['Host', e.host_name], ['Date', fmtDate(e.date)],
                ['Time', [e.start_time, e.end_time].filter(Boolean).map((t) => t!.slice(0, 5)).join(' - ')],
                ['Venue', e.venue], ['Address', e.address], ['Dress code', e.dress_code], ['Contact', e.contact_phone],
              ] as [string, string][]).map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4"><dt className="text-slate-500">{k}</dt><dd className="text-right">{v || '-'}</dd></div>
              ))}
            </dl>
          </Card>
          <Card>
            <h2 className="mb-3 font-semibold">Package</h2>
            {e.package ? (
              <p className="text-sm">This event uses the <b>{e.package.name}</b> package, valid until <b>{fmtDate(e.package.valid_until)}</b>.</p>
            ) : (
              <p className="text-sm text-slate-500">No package is assigned yet. Contact the platform owner to activate this event. You cannot add guests until a package is assigned.</p>
            )}
            <p className="mt-3 text-sm text-slate-500">{e.guest_count} guest(s) added.</p>
            {isAdmin && (
              <div className="mt-5 space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                <SelectField label="Event status" value={e.status} onChange={(ev) => setStatus.mutate(ev.target.value)} options={STATUSES} />
                <div className="flex flex-wrap gap-2">
                  <Button variant="ghost" size="sm" loading={duplicate.isPending} onClick={() => duplicate.mutate()}>Duplicate</Button>
                  <ConfirmButton label="Delete event" message="Delete this event and its guests? Events with invitations cannot be deleted." loading={remove.isPending} onConfirm={() => remove.mutate()} />
                </div>
              </div>
            )}
          </Card>
        </div>
      )}
      {tab === 'guests' && <GuestsTab event={e} onChanged={refresh} />}
      {tab === 'invitations' && <InvitationsTab event={e} />}
      {tab === 'design' && <DesignerTab event={e} />}
      {tab === 'send' && <SendTab event={e} />}
      {tab === 'staff' && isAdmin && <StaffTab event={e} />}
    </>
  )
}
