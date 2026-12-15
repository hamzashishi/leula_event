import type { Tokens } from '../types'

const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:8000/api/v1'
const KEY = 'leula.tokens'

export class ApiError extends Error {
  status: number
  code: string
  fields: Record<string, string[]>
  constructor(status: number, code: string, message: string, fields: Record<string, string[]> = {}) {
    super(message)
    this.status = status
    this.code = code
    this.fields = fields
  }
}

export const tokenStore = {
  get(): Tokens | null {
    try {
      const v = localStorage.getItem(KEY)
      return v ? (JSON.parse(v) as Tokens) : null
    } catch {
      return null
    }
  },
  set(t: Tokens) { localStorage.setItem(KEY, JSON.stringify(t)) },
  clear() { localStorage.removeItem(KEY) },
}

let onUnauthorized: (() => void) | null = null
export const setUnauthorizedHandler = (fn: () => void) => { onUnauthorized = fn }

function parseError(status: number, data: unknown): ApiError {
  const d = data as Record<string, unknown> | null
  if (d && typeof d === 'object') {
    const err = d.error as { code: string; message: string } | undefined
    if (err) return new ApiError(status, err.code, err.message)
    if (d.detail) return new ApiError(status, 'error', String(d.detail))
    const fields: Record<string, string[]> = {}
    for (const [k, v] of Object.entries(d)) fields[k] = Array.isArray(v) ? v.map(String) : [String(v)]
    const first = Object.entries(fields)[0]
    if (first) return new ApiError(status, 'validation', `${first[0]}: ${first[1][0]}`, fields)
  }
  return new ApiError(status, 'error', 'Something went wrong. Please try again.')
}

let refreshing: Promise<boolean> | null = null
function refresh(): Promise<boolean> {
  const t = tokenStore.get()
  if (!t) return Promise.resolve(false)
  if (!refreshing) {
    refreshing = fetch(`${BASE}/auth/token/refresh/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh: t.refresh }),
    })
      .then(async (r) => {
        if (!r.ok) return false
        const d = (await r.json()) as { access: string; refresh?: string }
        tokenStore.set({ access: d.access, refresh: d.refresh ?? t.refresh })
        return true
      })
      .catch(() => false)
      .finally(() => { refreshing = null })
  }
  return refreshing
}

interface Opts { method?: string; body?: unknown; form?: FormData; auth?: boolean }

function send(path: string, o: Opts): Promise<Response> {
  const headers: Record<string, string> = {}
  const t = tokenStore.get()
  if (o.auth !== false && t) headers.Authorization = `Bearer ${t.access}`
  let body: BodyInit | undefined
  if (o.form) body = o.form
  else if (o.body !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(o.body)
  }
  return fetch(`${BASE}${path}`, { method: o.method ?? 'GET', headers, body })
}

async function exec(path: string, o: Opts): Promise<Response> {
  let res = await send(path, o)
  if (res.status === 401 && o.auth !== false && (await refresh())) res = await send(path, o)
  if (res.status === 401 && o.auth !== false) onUnauthorized?.()
  return res
}

export async function request<T>(path: string, o: Opts = {}): Promise<T> {
  const res = await exec(path, o)
  if (res.status === 204) return undefined as T
  const text = await res.text()
  let data: unknown = null
  try { data = text ? JSON.parse(text) : null } catch { /* non-JSON error page */ }
  if (!res.ok) throw parseError(res.status, data)
  return data as T
}

export async function fetchBlob(path: string): Promise<Blob> {
  const res = await exec(path, {})
  if (!res.ok) throw new ApiError(res.status, 'error', 'Could not load the file.')
  return res.blob()
}

export const api = {
  get: <T>(p: string) => request<T>(p),
  post: <T>(p: string, body?: unknown) => request<T>(p, { method: 'POST', body }),
  put: <T>(p: string, body?: unknown) => request<T>(p, { method: 'PUT', body }),
  patch: <T>(p: string, body?: unknown) => request<T>(p, { method: 'PATCH', body }),
  del: <T = void>(p: string) => request<T>(p, { method: 'DELETE' }),
  upload: <T>(p: string, form: FormData) => request<T>(p, { method: 'POST', form }),
}
