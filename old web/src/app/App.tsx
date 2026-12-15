import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { Spinner } from '../components/ui'
import AppLayout from '../layouts/AppLayout'
import { useAuth, homeFor } from '../services/auth'
import type { Role } from '../types'
import AdminAudit from '../features/admin/AdminAudit'
import AdminCustomers from '../features/admin/AdminCustomers'
import AdminEvents from '../features/admin/AdminEvents'
import AdminOverview from '../features/admin/AdminOverview'
import AdminPackages from '../features/admin/AdminPackages'
import EventDetail from '../features/organiser/EventDetail'
import EventForm from '../features/organiser/EventForm'
import EventsList from '../features/organiser/EventsList'
import OrgDashboard from '../features/organiser/OrgDashboard'
import GateInfo from '../pages/GateInfo'
import Login from '../pages/Login'
import Register from '../pages/Register'

function RequireAuth() {
  const { user, loading } = useAuth()
  if (loading) return <Spinner />
  return user ? <Outlet /> : <Navigate to="/login" replace />
}
function RequireRole({ roles }: { roles: Role[] }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  return roles.includes(user.role) ? <Outlet /> : <Navigate to={homeFor(user.role)} replace />
}
function Home() {
  const { user, loading } = useAuth()
  if (loading) return <Spinner />
  return <Navigate to={user ? homeFor(user.role) : '/login'} replace />
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route element={<RequireAuth />}>
        <Route element={<RequireRole roles={['super_admin']} />}>
          <Route path="/admin" element={<AppLayout />}>
            <Route index element={<AdminOverview />} />
            <Route path="customers" element={<AdminCustomers />} />
            <Route path="packages" element={<AdminPackages />} />
            <Route path="events" element={<AdminEvents />} />
            <Route path="audit" element={<AdminAudit />} />
          </Route>
        </Route>
        <Route element={<RequireRole roles={['org_admin', 'event_manager']} />}>
          <Route path="/app" element={<AppLayout />}>
            <Route index element={<OrgDashboard />} />
            <Route path="events" element={<EventsList />} />
            <Route path="events/new" element={<EventForm />} />
            <Route path="events/:id" element={<EventDetail />} />
          </Route>
        </Route>
        <Route element={<RequireRole roles={['gate_staff']} />}>
          <Route path="/gate" element={<GateInfo />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
