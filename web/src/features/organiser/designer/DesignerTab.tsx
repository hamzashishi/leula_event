import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Badge, Button, Card, ConfirmButton, Empty, ErrorBox, Spinner, useToast } from '../../../components/ui'
import { api } from '../../../services/api'
import type { EventItem } from '../../../types'
import { fmtDateTime } from '../../../utils/format'
import Editor, { type EditorInit } from './Editor'
import TemplatePicker from './TemplatePicker'
import { CATEGORIES, type SavedDesign, type SavedDesignSummary } from './types'

/** The "Card design" tab: your saved designs for this event, and the full editor. */
export default function DesignerTab({ event }: { event: EventItem }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [editor, setEditor] = useState<EditorInit | null>(null)
  const [picking, setPicking] = useState(false)
  const list = useQuery({ queryKey: ['cards', event.id], queryFn: () => api.get<SavedDesignSummary[]>(`/cards/?event=${event.id}`) })
  const refresh = () => qc.invalidateQueries({ queryKey: ['cards', event.id] })

  const open = async (id: number) => {
    try {
      const d = await api.get<SavedDesign>(`/cards/${id}/`)
      setEditor({ id: d.id, name: d.name, category: d.category, doc: d.data, isPrimary: d.is_primary })
    } catch (e) { toast.error(e) }
  }
  const remove = useMutation({
    mutationFn: (id: number) => api.del(`/cards/${id}/`),
    onSuccess: () => { toast.success('Design deleted'); refresh() }, onError: toast.error,
  })
  const primary = useMutation({
    mutationFn: (id: number) => api.post(`/cards/${id}/primary/`),
    onSuccess: () => { toast.success('This card is now used for every guest invitation'); refresh() }, onError: toast.error,
  })

  if (editor) {
    return <Editor event={event} init={editor} canUpload={!!event.package} onClose={() => { setEditor(null); refresh() }} />
  }
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">Invitation card designs</h2>
          <p className="text-sm text-slate-500">Design the front and back of the card. The design marked “used for invitations” is created for every guest with their own QR code and number.</p>
        </div>
        <Button onClick={() => setPicking(true)}>New design</Button>
      </div>

      {list.isLoading ? <Spinner /> : list.error ? <ErrorBox error={list.error} /> :
        list.data && list.data.length ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {list.data.map((d) => (
              <Card key={d.id}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0"><div className="truncate font-semibold">{d.name}</div>
                    <div className="text-xs text-slate-500">{CATEGORIES.find((c) => c.value === d.category)?.label ?? d.category} · edited {fmtDateTime(d.updated_at)}</div></div>
                  {d.is_primary && <Badge tone="green">Used for invitations</Badge>}
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => open(d.id)}>Open editor</Button>
                  {!d.is_primary && <Button size="sm" variant="soft" loading={primary.isPending && primary.variables === d.id} onClick={() => primary.mutate(d.id)}>Use for invitations</Button>}
                  <ConfirmButton label="Delete" message={`Delete the design "${d.name}"?`} onConfirm={() => remove.mutate(d.id)} />
                </div>
              </Card>
            ))}
          </div>
        ) : <Empty title="No card designs yet" hint="Start from a ready-made wedding, birthday, graduation, corporate, engagement or traditional design, or from a blank card." action={<Button onClick={() => setPicking(true)}>Create your first card</Button>} />}

      {picking && (
        <TemplatePicker event={event} onClose={() => setPicking(false)}
          onPick={(doc, category, name) => { setPicking(false); setEditor({ name, category, doc, isPrimary: false }) }} />
      )}
    </>
  )
}
