import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import { ActivityIndicator, BackHandler, View } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { AuthProvider, useAuth } from './src/auth'
import Code from './src/screens/Code'
import Events from './src/screens/Events'
import Gate from './src/screens/Gate'
import Login from './src/screens/Login'
import { C } from './src/theme'
import type { GateEvent } from './src/types'

type Route = { name: 'login' } | { name: 'code'; phone: string } | { name: 'events' } | { name: 'gate'; event: GateEvent }

function Root() {
  const { user, loading } = useAuth()
  const [route, setRoute] = useState<Route>({ name: 'login' })

  useEffect(() => { if (!user) setRoute({ name: 'login' }); else if (route.name === 'login' || route.name === 'code') setRoute({ name: 'events' }) }, [user]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (route.name === 'gate') { setRoute({ name: 'events' }); return true }
      if (route.name === 'code') { setRoute({ name: 'login' }); return true }
      return false
    })
    return () => sub.remove()
  }, [route])

  if (loading) return <View style={{ flex: 1, justifyContent: 'center', backgroundColor: C.bg }}><ActivityIndicator size="large" color={C.brand} /></View>
  if (!user) return route.name === 'code'
    ? <Code phone={route.phone} onBack={() => setRoute({ name: 'login' })} />
    : <Login onSent={(phone) => setRoute({ name: 'code', phone })} />
  if (route.name === 'gate') return <Gate event={route.event} onBack={() => setRoute({ name: 'events' })} />
  return <Events onOpen={(event) => setRoute({ name: 'gate', event })} />
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <AuthProvider><Root /></AuthProvider>
    </SafeAreaProvider>
  )
}
