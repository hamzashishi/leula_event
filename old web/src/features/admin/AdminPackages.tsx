import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Button, Card, ErrorBox, Field, PageHeader, Spinner, useToast } from '../../components/ui'
import { api } from '../../services/api'
import type { Pkg } from '../../types'

const num = z.number({ invalid_type_error: 'Enter a number' }).int().min(0)
const schema = z.object({
  price: z.number({ invalid_type_error: 'Enter a number' }).min(0),
  max_guests: num, max_invitations: num, whatsapp_allowance: num, sms_allowance: num, max_staff: num,
  allow_custom_design: z.boolean(), allow_reports: z.boolean(),
})
type Values = z.infer<typeof schema>

function PackageForm({ pkg }: { pkg: Pkg }) {
  const qc = useQueryClient()
  const toast = useToast()
  const { register, handleSubmit, formState: { errors, isDirty } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      price: Number(pkg.price), max_guests: pkg.max_guests, max_invitations: pkg.max_invitations,
      whatsapp_allowance: pkg.whatsapp_allowance, sms_allowance: pkg.sms_allowance, max_staff: pkg.max_staff,
      allow_custom_design: pkg.allow_custom_design, allow_reports: pkg.allow_reports,
    },
  })
  const save = useMutation({
    mutationFn: (v: Values) => api.patch(`/packages/${pkg.id}/`, v),
    onSuccess: () => { toast.success(`${pkg.name} saved`); qc.invalidateQueries({ queryKey: ['packages'] }) },
    onError: toast.error,
  })
  const n = (name: keyof Values) => register(name, { valueAsNumber: true })
  return (
    <Card>
      <form onSubmit={handleSubmit((v) => save.mutate(v))} className="space-y-3" noValidate>
        <h2 className="text-lg font-bold">{pkg.name}</h2>
        <div className="grid grid-cols-2 gap-3">
          <Field label={`Price (${pkg.currency})`} type="number" error={errors.price?.message} {...n('price')} />
          <Field label="Max guests" type="number" error={errors.max_guests?.message} {...n('max_guests')} />
          <Field label="Max invitations" type="number" error={errors.max_invitations?.message} {...n('max_invitations')} />
          <Field label="Max staff" type="number" error={errors.max_staff?.message} {...n('max_staff')} />
          <Field label="WhatsApp messages" type="number" error={errors.whatsapp_allowance?.message} {...n('whatsapp_allowance')} />
          <Field label="SMS messages" type="number" error={errors.sms_allowance?.message} {...n('sms_allowance')} />
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" {...register('allow_custom_design')} /> Custom card design</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" {...register('allow_reports')} /> Reports and exports</label>
        <Button type="submit" loading={save.isPending} disabled={!isDirty}>Save package</Button>
      </form>
    </Card>
  )
}

export default function AdminPackages() {
  const q = useQuery({ queryKey: ['packages'], queryFn: () => api.get<Pkg[]>('/packages/') })
  return (
    <>
      <PageHeader title="Packages" subtitle="Four packages. Limits are stored in the database and enforced by the server." />
      {q.isLoading ? <Spinner /> : q.error ? <ErrorBox error={q.error} /> : (
        <div className="grid gap-4 md:grid-cols-2">{q.data?.map((p) => <PackageForm key={p.id} pkg={p} />)}</div>
      )}
    </>
  )
}
