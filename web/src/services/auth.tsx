import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { queryClient } from '../app/queryClient'
import type { AuthResponse, User } from '../types'
import { api, request, setUnauthorizedHandler, tokenStore } from './api'

export interface RegisterInput {
  organization_name: string; full_name: string; email: string; phone: string; password: string
}
interface AuthState {
  user: User | null
  loading: boolean
  login: (identifier: string, password: string) => Promise<User>
  register: (input: RegisterInput) => Promise<User>
  logout: () => void
}
const Ctx = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState<boolean>(!!tokenStore.get())

  const logout = useCallback(() => {
    tokenStore.clear()
    queryClient.clear()
    setUser(null)
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(logout)
    if (tokenStore.get()) {
      api.get<User>('/auth/me/').then(setUser).catch(() => tokenStore.clear()).finally(() => setLoading(false))
    }
  }, [logout])

  const finish = (r: AuthResponse) => {
    tokenStore.set({ access: r.access, refresh: r.refresh })
    setUser(r.user)
    return r.user
  }
  const login = async (identifier: string, password: string) =>
    finish(await request<AuthResponse>('/auth/login/', { method: 'POST', body: { identifier, password }, auth: false }))
  const register = async (input: RegisterInput) =>
    finish(await request<AuthResponse>('/auth/register/', { method: 'POST', body: input, auth: false }))

  const value = useMemo(() => ({ user, loading, login, register, logout }), [user, loading, logout])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useAuth must be used inside AuthProvider')
  return c
}

export const homeFor = (role: User['role']) =>
  role === 'super_admin' ? '/admin' : role === 'gate_staff' ? '/gate' : '/app'
