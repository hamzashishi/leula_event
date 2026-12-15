import { Button } from '../components/ui'
import { useAuth } from '../services/auth'

export default function GateInfo() {
  const { user, logout } = useAuth()
  return (
    <div className="grid min-h-full place-items-center p-6 text-center">
      <div className="max-w-sm">
        <div className="mb-3 text-5xl">📱</div>
        <h1 className="text-xl font-bold">Hello, {user?.full_name}</h1>
        <p className="mt-2 text-sm text-slate-500">
          Gate check-in is done in the Leula Event mobile app, where the camera scanner and offline mode are available.
        </p>
        <Button variant="ghost" className="mt-5" onClick={logout}>Sign out</Button>
      </div>
    </div>
  )
}
