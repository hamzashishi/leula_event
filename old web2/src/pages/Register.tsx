import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { Button, Field, useToast } from '../components/ui'
import { homeFor, useAuth } from '../services/auth'
import AuthShell from './AuthShell'

const schema = z.object({
  organization_name: z.string().min(2, 'Enter your organisation name'),
  full_name: z.string().min(2, 'Enter your name'),
  email: z.string().email('Enter a valid email'),
  phone: z.string().min(9, 'Enter a valid phone number'),
  password: z.string().min(8, 'Use at least 8 characters'),
})
type Values = z.infer<typeof schema>

export default function Register() {
  const { user, register: signUp } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(schema) })

  if (user) return <Navigate to={homeFor(user.role)} replace />

  const onSubmit = async (v: Values) => {
    try {
      const u = await signUp(v)
      toast.success('Account created. The platform owner will approve it soon.')
      navigate(homeFor(u.role), { replace: true })
    } catch (e) {
      toast.error(e)
    }
  }

  return (
    <AuthShell title="Create your account" subtitle="The platform owner will assign a package to your event.">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-3" noValidate>
        <Field label="Organisation name" error={errors.organization_name?.message} {...register('organization_name')} />
        <Field label="Your name" error={errors.full_name?.message} {...register('full_name')} />
        <Field label="Email" type="email" error={errors.email?.message} {...register('email')} />
        <Field label="Phone number" type="tel" placeholder="0713 000 111" error={errors.phone?.message} {...register('phone')} />
        <Field label="Password" type="password" autoComplete="new-password" error={errors.password?.message} {...register('password')} />
        <Button type="submit" loading={isSubmitting} className="w-full">Sign up</Button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-500">
        Already have an account? <Link to="/login" className="font-semibold text-brand">Sign in</Link>
      </p>
    </AuthShell>
  )
}
