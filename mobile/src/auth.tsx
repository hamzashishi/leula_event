import AsyncStorage from '@react-native-async-storage/async-storage'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { NetworkError, api, setUnauthorizedHandler, tokenStore } from './api'
import type { User } from './types'

interface AuthState {
  user: User | null
  loading: boolean
  requestCode: (phone: string) => Promise<void>
  verifyCode: (phone: string, code: string) => Promise<void>
  logout: () => Promise<void>
}
const Ctx = createContext<AuthState | null>(null)
const USER_KEY = 'leula.user'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  const logout = useCallback(async () => {
    await tokenStore.clear()
    await AsyncStorage.removeItem(USER_KEY)
    setUser(null)
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(() => { void logout() })
    ;(async () => {
      try {
        if (await tokenStore.get()) {
          try {
            const me = await api.get<User>('/auth/me/')
            await AsyncStorage.setItem(USER_KEY, JSON.stringify(me))
            setUser(me)
          } catch (e) {
            // No internet at the gate: stay signed in with the saved profile so scanning can continue.
            if (e instanceof NetworkError) {
              const saved = await AsyncStorage.getItem(USER_KEY)
              if (saved) setUser(JSON.parse(saved) as User)
            }
          }
        }
      } finally { setLoading(false) }
    })()
  }, [logout])

  const requestCode = async (phone: string) => { await api.post('/auth/otp/request/', { phone }, false) }
  const verifyCode = async (phone: string, code: string) => {
    const r = await api.post<{ access: string; refresh: string; user: User }>('/auth/otp/verify/', { phone, code }, false)
    await tokenStore.set({ access: r.access, refresh: r.refresh })
    await AsyncStorage.setItem(USER_KEY, JSON.stringify(r.user))
    setUser(r.user)
  }
  const value = useMemo(() => ({ user, loading, requestCode, verifyCode, logout }), [user, loading, logout])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
export function useAuth() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useAuth must be used inside AuthProvider')
  return c
}
