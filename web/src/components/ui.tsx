import {
  createContext, forwardRef, useCallback, useContext, useEffect, useState,
  type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes,
} from 'react'
import { Loader2, X } from 'lucide-react'
import { ApiError } from '../services/api'

export const cn = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

/* ---------- Button ---------- */
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'soft' | 'danger' | 'ghost'
  size?: 'sm' | 'md'
  loading?: boolean
}
const btnStyles = {
  primary: 'bg-brand text-white hover:opacity-90 shadow-sm shadow-brand/30',
  soft: 'bg-brand-soft text-brand hover:opacity-80 dark:bg-slate-800 dark:text-violet-300',
  danger: 'bg-red-600 text-white hover:bg-red-700',
  ghost: 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200',
}
export function Button({ variant = 'primary', size = 'md', loading, className, children, disabled, ...p }: BtnProps) {
  return (
    <button
      {...p}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition disabled:opacity-50',
        size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-5 py-2.5 text-sm',
        btnStyles[variant], className,
      )}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  )
}

/* ---------- Form fields ---------- */
const inputCls =
  'mt-1 block w-full rounded-xl border border-transparent bg-slate-100 px-3 py-2.5 text-sm outline-none transition focus:border-brand focus:bg-brand-soft dark:bg-slate-800 dark:focus:bg-slate-700'

export const Field = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string }>(
  ({ label, error, className, ...p }, ref) => (
    <label className="block text-sm">
      <span className="font-medium text-slate-600 dark:text-slate-300">{label}</span>
      <input ref={ref} className={cn(inputCls, error && 'border-red-500', className)} {...p} />
      {error && <span className="text-xs text-red-600">{error}</span>}
    </label>
  ),
)
Field.displayName = 'Field'

export const SelectField = forwardRef<
  HTMLSelectElement,
  SelectHTMLAttributes<HTMLSelectElement> & { label: string; options: { value: string; label: string }[]; error?: string }
>(({ label, options, error, className, ...p }, ref) => (
  <label className="block text-sm">
    <span className="font-medium text-slate-600 dark:text-slate-300">{label}</span>
    <select ref={ref} className={cn(inputCls, className)} {...p}>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
    {error && <span className="text-xs text-red-600">{error}</span>}
  </label>
))
SelectField.displayName = 'SelectField'

/* ---------- Layout bits ---------- */
export const Card = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={cn('rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900', className)}>
    {children}
  </div>
)

export const PageHeader = ({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) => (
  <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
    <div>
      <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      {subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}
    </div>
    {action}
  </div>
)

export const Stat = ({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) => (
  <Card>
    <div className="text-xs text-slate-500">{label}</div>
    <div className="mt-1 text-2xl font-bold">{value}</div>
    {hint && <div className="text-xs text-slate-500">{hint}</div>}
  </Card>
)

const tones = {
  green: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300',
  amber: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  red: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
  purple: 'bg-brand-soft text-brand dark:bg-violet-900/40 dark:text-violet-300',
  gray: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
}
export const Badge = ({ tone = 'gray', children }: { tone?: keyof typeof tones; children: ReactNode }) => (
  <span className={cn('inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold', tones[tone])}>{children}</span>
)
const statusTones: Record<string, keyof typeof tones> = {
  active: 'green', completed: 'green', upcoming: 'purple', ongoing: 'purple', pending: 'amber',
  draft: 'gray', suspended: 'red', cancelled: 'red',
}
export const StatusBadge = ({ status }: { status: string }) => (
  <Badge tone={statusTones[status] ?? 'gray'}>{status.replace('_', ' ')}</Badge>
)

export const td = 'whitespace-nowrap border-t border-slate-100 px-3 py-2.5 dark:border-slate-800'
export function Table({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="text-xs text-slate-500">
            {head.map((h) => <th key={h} className="px-3 py-2.5 font-medium">{h}</th>)}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

export const Spinner = () => (
  <div className="flex justify-center py-10 text-brand"><Loader2 className="h-6 w-6 animate-spin" /></div>
)
export const Empty = ({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) => (
  <Card className="py-10 text-center">
    <div className="font-semibold">{title}</div>
    {hint && <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">{hint}</p>}
    {action && <div className="mt-4">{action}</div>}
  </Card>
)
export const ErrorBox = ({ error }: { error: unknown }) => (
  <Card className="border-red-200 text-sm text-red-700 dark:text-red-300">
    {error instanceof ApiError ? error.message : 'Could not load data.'}
  </Card>
)

/* ---------- Modal ---------- */
export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog" aria-modal="true" aria-label={title}
        className={cn('max-h-[90vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 dark:bg-slate-900 sm:rounded-3xl', wide ? 'max-w-4xl' : 'max-w-lg')}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded-full p-1 hover:bg-slate-100 dark:hover:bg-slate-800"><X className="h-5 w-5" /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function ConfirmButton({ label, message, onConfirm, loading }: { label: string; message: string; onConfirm: () => void; loading?: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="danger" size="sm" onClick={() => setOpen(true)}>{label}</Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Please confirm">
        <p className="mb-5 text-sm text-slate-600 dark:text-slate-300">{message}</p>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="danger" loading={loading} onClick={() => { onConfirm(); setOpen(false) }}>{label}</Button>
        </div>
      </Modal>
    </>
  )
}

export function Pagination({ page, count, pageSize, onPage }: { page: number; count: number; pageSize: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(count / pageSize))
  if (pages <= 1) return null
  return (
    <div className="mt-3 flex items-center justify-between text-sm text-slate-500">
      <span>{count} total</span>
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button>
        <span>{page} / {pages}</span>
        <Button variant="ghost" size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</Button>
      </div>
    </div>
  )
}

/* ---------- Toasts ---------- */
interface ToastApi { success: (m: string) => void; error: (e: unknown) => void }
const ToastCtx = createContext<ToastApi | null>(null)
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<{ id: number; text: string; bad: boolean }[]>([])
  const push = useCallback((text: string, bad: boolean) => {
    const id = Date.now() + Math.random()
    setItems((x) => [...x, { id, text, bad }])
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 4000)
  }, [])
  const api: ToastApi = {
    success: (m) => push(m, false),
    error: (e) => push(e instanceof Error ? e.message : 'Something went wrong', true),
  }
  return (
    <ToastCtx.Provider value={api}>
      {children}
      <div className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 flex-col gap-2" aria-live="polite">
        {items.map((i) => (
          <div key={i.id} className={cn('rounded-xl px-4 py-2.5 text-sm text-white shadow-lg', i.bad ? 'bg-red-600' : 'bg-slate-900')}>{i.text}</div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}
export function useToast() {
  const c = useContext(ToastCtx)
  if (!c) throw new Error('useToast must be used inside ToastProvider')
  return c
}
