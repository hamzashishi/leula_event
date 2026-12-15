import AsyncStorage from '@react-native-async-storage/async-storage'
import { useCallback, useEffect, useState } from 'react'
import { ActivityIndicator, Alert, FlatList, Pressable, RefreshControl, Text, View } from 'react-native'
import { NetworkError, api } from '../api'
import { useAuth } from '../auth'
import { getQueue } from '../offline'
import { C } from '../theme'
import type { GateEvent } from '../types'
import { Btn, Screen } from '../ui'

const CACHE = 'leula.events'

export default function Events({ onOpen }: { onOpen: (e: GateEvent) => void }) {
  const { user, logout } = useAuth()
  const [events, setEvents] = useState<GateEvent[] | null>(null)
  const [offline, setOffline] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      const list = await api.get<GateEvent[]>('/gate/events/')
      await AsyncStorage.setItem(CACHE, JSON.stringify(list))
      setEvents(list); setOffline(false); setError('')
    } catch (e) {
      if (e instanceof NetworkError) {
        const saved = await AsyncStorage.getItem(CACHE)
        setEvents(saved ? (JSON.parse(saved) as GateEvent[]) : [])
        setOffline(true)
      } else setError('Could not load your events.')
    }
  }, [])
  useEffect(() => { void load() }, [load])

  const signOut = async () => {
    const pending = events ? (await Promise.all(events.map((e) => getQueue(e.id)))).reduce((n, q) => n + q.length, 0) : 0
    Alert.alert('Sign out?', pending ? `${pending} scan(s) have not reached the server yet. If you sign out now, connect to the internet and sign in again to send them.` : 'You will need a new SMS code to sign in again.',
      [{ text: 'Cancel', style: 'cancel' }, { text: 'Sign out', style: 'destructive', onPress: () => { void logout() } }])
  }

  return (
    <Screen>
      <View style={{ padding: 20, paddingBottom: 8 }}>
        <Text style={{ fontSize: 26, fontWeight: '800', color: C.text }}>Hello, {user?.full_name.split(' ')[0]} 👋</Text>
        <Text style={{ color: C.muted, marginTop: 2 }}>{user?.organization_name ?? 'Choose the event you are working at'}</Text>
        {offline && <Text style={{ color: C.warn, marginTop: 8, fontWeight: '600' }}>You are offline. Showing your saved events.</Text>}
      </View>
      {events === null ? <ActivityIndicator style={{ marginTop: 40 }} color={C.brand} size="large" /> : (
        <FlatList
          data={events} keyExtractor={(e) => String(e.id)} contentContainerStyle={{ padding: 20, gap: 14 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false) }} />}
          ListEmptyComponent={<Text style={{ color: C.muted, textAlign: 'center', marginTop: 40 }}>{error || 'No events are assigned to you yet. Ask your organiser to add you to an event.'}</Text>}
          renderItem={({ item: e }) => (
            <Pressable onPress={() => onOpen(e)} accessibilityRole="button" style={({ pressed }) => ({ backgroundColor: C.white, borderRadius: 20, padding: 18, borderWidth: 1, borderColor: C.border, opacity: pressed ? 0.85 : 1 })}>
              <Text style={{ fontSize: 19, fontWeight: '700', color: C.text }}>{e.title}</Text>
              <Text style={{ color: C.muted, marginTop: 3 }}>{new Date(e.date).toDateString()} · {e.venue || 'Venue not set'}</Text>
              <View style={{ height: 8, backgroundColor: C.brandSoft, borderRadius: 4, marginTop: 14, overflow: 'hidden' }}>
                <View style={{ height: 8, backgroundColor: C.ok, width: `${e.total ? Math.min(100, (e.checked_in / e.total) * 100) : 0}%` }} />
              </View>
              <Text style={{ marginTop: 6, color: C.text, fontWeight: '600' }}>{e.checked_in} of {e.total} checked in</Text>
            </Pressable>
          )}
        />
      )}
      <View style={{ padding: 20 }}><Btn title="Sign out" variant="ghost" onPress={signOut} /></View>
    </Screen>
  )
}
