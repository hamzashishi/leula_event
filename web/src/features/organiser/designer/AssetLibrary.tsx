import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Button, ConfirmButton, Empty, Modal, SelectField, Spinner, useToast } from '../../../components/ui'
import { api } from '../../../services/api'
import type { LibraryAsset } from './types'

const KINDS = [
  { value: 'photo', label: 'Photo' }, { value: 'logo', label: 'Logo' },
  { value: 'decoration', label: 'Decoration' }, { value: 'background', label: 'Background' },
]

/** The organisation's picture library: upload once, use on any card. */
export default function AssetLibrary({ eventId, canUpload, onPick, onClose }: {
  eventId: number; canUpload: boolean; onPick: (url: string) => void; onClose: () => void
}) {
  const qc = useQueryClient()
  const toast = useToast()
  const [kind, setKind] = useState('photo')
  const [filter, setFilter] = useState('')
  const list = useQuery({ queryKey: ['assets', filter], queryFn: () => api.get<LibraryAsset[]>(`/design-assets/?kind=${filter}`) })
  const upload = useMutation({
    mutationFn: (file: File) => {
      if (file.size > 8 * 1024 * 1024) throw new Error('The picture must be smaller than 8 MB.')
      const form = new FormData()
      form.append('event', String(eventId))
      form.append('kind', kind)
      form.append('name', file.name)
      form.append('file', file)
      return api.upload<LibraryAsset>('/design-assets/', form)
    },
    onSuccess: () => { toast.success('Picture uploaded'); qc.invalidateQueries({ queryKey: ['assets'] }) },
    onError: toast.error,
  })
  const remove = useMutation({
    mutationFn: (id: number) => api.del(`/design-assets/${id}/`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['assets'] }), onError: toast.error,
  })
  return (
    <Modal open onClose={onClose} title="Your pictures" wide>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="w-40"><SelectField label="Upload as" value={kind} onChange={(e) => setKind(e.target.value)} options={KINDS} /></div>
        <label className={`inline-flex cursor-pointer items-center rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white ${!canUpload ? 'pointer-events-none opacity-50' : ''}`}>
          {upload.isPending ? 'Uploading...' : 'Upload picture'}
          <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" disabled={!canUpload}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) upload.mutate(f); e.target.value = '' }} />
        </label>
        <div className="w-40"><SelectField label="Show" value={filter} onChange={(e) => setFilter(e.target.value)} options={[{ value: '', label: 'All' }, ...KINDS]} /></div>
      </div>
      {!canUpload && <p className="mb-3 text-sm text-amber-700">This event's package does not include picture uploads. You can still use pictures that are already here.</p>}
      <p className="mb-3 text-xs text-slate-500">JPG, PNG or WEBP up to 8 MB. Use a PNG with a transparent background for flowers and logos.</p>
      {list.isLoading ? <Spinner /> : list.data && list.data.length ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {list.data.map((a) => (
            <div key={a.id} className="rounded-xl border border-slate-200 p-2 dark:border-slate-700">
              <button className="block w-full" onClick={() => onPick(a.url)} title="Use this picture">
                <div className="grid h-28 place-items-center overflow-hidden rounded-lg bg-[repeating-conic-gradient(#e5e7eb_0_25%,#fff_0_50%)] bg-[length:16px_16px]">
                  <img src={a.url} alt={a.name} crossOrigin="anonymous" className="max-h-28 max-w-full object-contain" />
                </div>
              </button>
              <div className="mt-1 truncate text-xs">{a.name || a.kind}</div>
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>{a.width}x{a.height}</span>
                <ConfirmButton label="Delete" message="Delete this picture? Cards that use it will show an empty frame." onConfirm={() => remove.mutate(a.id)} />
              </div>
            </div>
          ))}
        </div>
      ) : <Empty title="No pictures yet" hint="Upload photos, logos, flowers or backgrounds to use on your cards." />}
      <div className="mt-4 flex justify-end"><Button variant="ghost" onClick={onClose}>Close</Button></div>
    </Modal>
  )
}
