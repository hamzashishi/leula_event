import * as SecureStore from 'expo-secure-store'
import { API_URL } from './config'

export class ApiError extends Error {
  status: number
  code: string
  constructor(status: number, code: string, message: string) { super(message); this.status = status; this.code = code }
}
/** Thrown when the phone cannot reach the server (no internet, server off). Scanning then switches to offline mode. */
export class NetworkError extends Error {}

const KEY = 'leula.tokens'
export interface Tokens { access: string; refresh: string }
export const tokenStore = {
  async get(): Promise<Tokens | null> {
    const v = await SecureStore.getItemAsync(KEY)
    return v ? (JSON.parse(v) as Tokens) : null
  },
  set: (t: Tokens) => SecureStore.setItemAsync(KEY, JSON.stringify(t)),
  clear: () => SecureStore.deleteItemAsync(KEY),
}

let onUnauthorized: (() => void) | null = null
export const setUnauthorizedHandler = (fn: () => void) => { onUnauthorized = fn }

async function fetchTimeout(url: string, init: RequestInit, ms = 15000): Promise<Response> {
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), ms)
  try { return await fetch(url, { ...init, signal: ctl.signal }) } catch { throw new NetworkError('No connection to the server.') } finally { clearTimeout(timer) }
}

let refreshing: Promise<boolean> | null = null
function refresh(): Promise<boolean> {
  if (!refreshing) {
    refreshing = (async () => {
      const t = await tokenStore.get()
      if (!t) return false
      const res = await fetchTimeout(`${API_URL}/auth/token/refresh/`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh: t.refresh }) })
      if (!res.ok) return false
      const d = (await res.json()) as { access: string; refresh?: string }
      await tokenStore.set({ access: d.access, refresh: d.refresh ?? t.refresh })
      return true
    })().catch(() => false).finally(() => { refreshing = null })
  }
  return refreshing
}

async function send(path: string, method: string, body: unknown, auth: boolean): Promise<Response> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (auth) { const t = await tokenStore.get(); if (t) headers.Authorization = `Bearer ${t.access}` }
  return fetchTimeout(`${API_URL}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
}

export async function request<T>(path: string, o: { method?: string; body?: unknown; auth?: boolean } = {}): Promise<T> {
  const auth = o.auth !== false
  let res = await send(path, o.method ?? 'GET', o.body, auth)
  if (res.status === 401 && auth && (await refresh())) res = await send(path, o.method ?? 'GET', o.body, auth)
  if (res.status === 401 && auth) onUnauthorized?.()
  const text = await res.text()
  let data: unknown = null
  try { data = text ? JSON.parse(text) : null } catch { /* not JSON */ }
  if (!res.ok) {
    const d = data as { error?: { code: string; message: string }; detail?: string } | null
    throw new ApiError(res.status, d?.error?.code ?? 'error', d?.error?.message ?? d?.detail ?? 'Something went wrong. Please try again.')
  }
  return data as T
}
export const api = {
  get: <T>(p: string) => request<T>(p),
  post: <T>(p: string, body?: unknown, auth = true) => request<T>(p, { method: 'POST', body, auth }),
}
