import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { Button, Card, Field, PageHeader, SelectField, useToast } from '../../components/ui'
import { api } from '../../services/api'
import type { EventItem } from '../../types'
import { EVENT_CATEGORIES, clean } from '../../utils/format'

const schema = z.object({
  title: z.string().min(2, 'Enter the event title'),
  category: z.string(),
  host_name: z.string(),
  date: z.string().min(1, 'Choose the date'),
  start_time: z.string(),
  end_time: z.string(),
  venue: z.string(),
  address: z.string(),
  dress_code: z.string(),
  contact_phone: z.string(),
})
type Values = z.infer<typeof schema>

export default function EventForm() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const toast = useToast()
  const { register, handleSubmit, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { category: 'wedding', title: '', host_name: '', date: '', start_time: '', end_time: '', venue: '', address: '', dress_code: '', contact_phone: '' },
  })
  const create = useMutation({
    mutationFn: (v: Values) => api.post<EventItem>('/events/', { ...clean(v), status: 'upcoming' }),
    onSuccess: (e) => { toast.success('Event created'); qc.invalidateQueries({ queryKey: ['events'] }); navigate(`/app/events/${e.id}`) },
    onError: toast.error,
  })
  return (
    <>
      <PageHeader title="Create event" subtitle="Tell us the basics. You can change them later." />
      <Card className="max-w-2xl">
        <form onSubmit={handleSubmit((v) => create.mutate(v))} className="space-y-4" noValidate>
          <Field label="Event title" error={errors.title?.message} {...register('title')} />
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField label="What are you celebrating?" options={EVENT_CATEGORIES} {...register('category')} />
            <Field label="Host or celebrant" {...register('host_name')} />
            <Field label="Date" type="date" error={errors.date?.message} {...register('date')} />
            <Field label="Start time" type="time" {...register('start_time')} />
            <Field label="End time" type="time" {...register('end_time')} />
            <Field label="Contact phone" type="tel" {...register('contact_phone')} />
            <Field label="Venue" {...register('venue')} />
            <Field label="Address" {...register('address')} />
          </div>
          <Field label="Dress code" {...register('dress_code')} />
          <div className="flex gap-2">
            <Button type="submit" loading={create.isPending}>Create event</Button>
            <Button type="button" variant="ghost" onClick={() => navigate(-1)}>Cancel</Button>
          </div>
        </form>
      </Card>
    </>
  )
}
