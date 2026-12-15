import { CalendarDays, LayoutDashboard, LogOut, Menu, Moon, Package, ScrollText, Sun, Users } from 'lucide-react'
import { useState, type ComponentType } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { cn } from '../components/ui'
import { useAuth } from '../services/auth'

interface Item { to: string; label: string; icon: ComponentType<{ className?: string }>; end?: boolean }
const ADMIN: Item[] = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/customers', label: 'Customers', icon: Users },
  { to: '/admin/packages', label: 'Packages', icon: Package },
  { to: '/admin/events', label: 'Events', icon: CalendarDays },
  { to: '/admin/audit', label: 'Audit logs', icon: ScrollText },
]
const ORG: Item[] = [
  { to: '/app', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/app/events', label: 'My events', icon: CalendarDays },
]

export default function AppLayout() {
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const items = user?.role === 'super_admin' ? ADMIN : ORG

  const toggleTheme = () => {
    const dark = document.documentElement.classList.toggle('dark')
    localStorage.setItem('leula.theme', dark ? 'dark' : 'light')
  }

  return (
    <div className="flex min-h-full">
      <aside className={cn(
        'fixed inset-y-0 left-0 z-30 w-60 -translate-x-full bg-brand-dark p-4 text-slate-300 transition md:static md:translate-x-0',
        open && 'translate-x-0',
      )}>
        <Link to="/" className="mb-6 flex items-center gap-2 px-2 text-lg font-bold text-white">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-brand">✉</span> Leula Event
        </Link>
        <nav className="space-y-1">
          {items.map((i) => (
            <NavLink
              key={i.to} to={i.to} end={i.end} onClick={() => setOpen(false)}
              className={({ isActive }) => cn(
                'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-white/10',
                isActive && 'bg-brand text-white',
              )}
            >
              <i.icon className="h-4 w-4" /> {i.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      {open && <div className="fixed inset-0 z-20 bg-black/40 md:hidden" onClick={() => setOpen(false)} />}

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
          <button className="md:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu className="h-5 w-5" /></button>
          <div className="flex-1 text-sm text-slate-500">
            {user?.organization_name ?? 'Platform owner'}
          </div>
          <button onClick={toggleTheme} aria-label="Toggle dark mode" className="rounded-full p-2 hover:bg-slate-100 dark:hover:bg-slate-800">
            <Sun className="hidden h-4 w-4 dark:block" /><Moon className="h-4 w-4 dark:hidden" />
          </button>
          <div className="hidden text-sm font-medium sm:block">{user?.full_name}</div>
          <button onClick={logout} aria-label="Sign out" className="rounded-full p-2 hover:bg-slate-100 dark:hover:bg-slate-800"><LogOut className="h-4 w-4" /></button>
        </header>
        {user?.organization_status === 'pending' && (
          <div className="bg-amber-100 px-4 py-2 text-sm text-amber-800">
            Your account is waiting for approval by the platform owner. You can look around, but you cannot create events yet.
          </div>
        )}
        <main className="mx-auto max-w-6xl p-4 md:p-6"><Outlet /></main>
      </div>
    </div>
  )
}
