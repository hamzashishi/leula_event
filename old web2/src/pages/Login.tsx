import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { Button, Field, useToast } from '../components/ui'
import { homeFor, useAuth } from '../services/auth'
import AuthShell from './AuthShell'

const schema = z.object({
  identifier: z.string().min(3, 'Enter your email or phone number'),
  password: z.string().min(1, 'Enter your password'),
})
type Values = z.infer<typeof schema>

export default function Login() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(schema) })

  if (user) return <Navigate to={homeFor(user.role)} replace />

  const onSubmit = async (v: Values) => {
    try {
      const u = await login(v.identifier, v.password)
      navigate(homeFor(u.role), { replace: true })
    } catch (e) {
      toast.error(e)
    }
  }

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to manage your events.">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field label="Email or phone" autoComplete="username" error={errors.identifier?.message} {...register('identifier')} />
        <Field label="Password" type="password" autoComplete="current-password" error={errors.password?.message} {...register('password')} />
        <Button type="submit" loading={isSubmitting} className="w-full">Sign in</Button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-500">
        No account yet? <Link to="/register" className="font-semibold text-brand">Create one</Link>
      </p>
      <p className="mt-2 text-center text-xs text-slate-400">Gate staff use the Leula Event mobile app.</p>
    </AuthShell>
  )
}
