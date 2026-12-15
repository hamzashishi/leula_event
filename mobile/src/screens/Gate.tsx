import { CameraView, useCameraPermissions } from 'expo-camera'
import * as Haptics from 'expo-haptics'
import { useKeepAwake } from 'expo-keep-awake'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Alert, FlatList, Pressable, Text, TextInput, View } from 'react-native'
import { api } from '../api'
import { useOnline } from '../net'
import { downloadList, getConflicts, getQueue, loadLocal, clearConflicts, performScan, syncQueue, type LocalList } from '../offline'
import { C } from '../theme'
import type { GateEvent, ServerResult, Shown } from '../types'
import { Btn, Screen } from '../ui'

const time = (iso?: string) => (iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '')

function toShown(res: ServerResult, offline: boolean): Shown {
  const base = { id: `${Date.now()}-${Math.random()}`, at: time(new Date().toISOString()), name: res.guest_name, number: res.invitation_number }
  switch (res.result) {
    case 'valid': return { ...base, tone: 'ok', title: 'Valid invitation', detail: offline ? 'Saved on this phone. It will sync when you are online.' : 'Allow entry', pending: offline }
    case 'already_checked_in': return { ...base, tone: 'bad', title: 'Already checked in', detail: res.checked_in_at ? `Entered at ${time(res.checked_in_at)}${res.gate ? ` · ${res.gate}` : ''}. Do not allow entry again.` : 'Do not allow entry again.' }
    case 'invalid': return { ...base, tone: 'bad', title: 'Invalid invitation', detail: res.message }
    case 'cancelled': return { ...base, tone: 'warn', title: 'Cancelled invitation', detail: 'Do not allow entry.' }
    case 'wrong_event': return { ...base, tone: 'warn', title: 'Wrong event', detail: 'This invitation belongs to another event.' }
    default: return { ...base, tone: 'bad', title: 'Problem', detail: res.message }
  }
}
const TONE = { ok: C.ok, bad: C.bad, warn: C.warn }
const ICON = { ok: '✓', bad: '✕', warn: '!' }

export default function Gate({ event, onBack }: { event: GateEvent; onBack: () => void }) {
  useKeepAwake()
  const online = useOnline()
  const [perm, askPerm] = useCameraPermissions()
  const [gateId, setGateId] = useState<number | null>(event.my_gate ?? (event.gates.length === 1 ? event.gates[0].id : null))
  const [mode, setMode] = useState<'scan' | 'number'>('scan')
  const [torch, setTorch] = useState(false)
  const [number, setNumber] = useState('')
  const [result, setResult] = useState<Shown | null>(null)
  const [recent, setRecent] = useState<Shown[]>([])
  const [base, setBase] = useState({ total: event.total, checked: event.checked_in })
  const [pending, setPending] = useState(0)
  const [conflicts, setConflicts] = useState(0)
  const [local, setLocal] = useState<LocalList | null>(null)
  const localRef = useRef<LocalList | null>(null)
  const busy = useRef(false)
  const last = useRef({ value: '', at: 0 })
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const gateName = event.gates.find((g) => g.id === gateId)?.name

  const setList = (l: LocalList | null) => { localRef.current = l; setLocal(l) }

  const refreshStats = useCallback(async () => {
    try {
      const list = await api.get<GateEvent[]>('/gate/events/')
      const me = list.find((e) => e.id === event.id)
      const queue = await getQueue(event.id)
      if (me) setBase({ total: me.total, checked: me.checked_in + queue.length })   // admissions still waiting are counted too
      setPending(queue.length)
    } catch { /* offline: keep the numbers we have */ }
  }, [event.id])

  /* guest list kept on the phone, so scanning keeps working without internet */
  const refreshList = useCallback(async () => {
    try { setList(await downloadList(event.id)) } catch { /* keep the saved list */ }
  }, [event.id])
  useEffect(() => {
    void (async () => {
      setList(await loadLocal(event.id))
      setPending((await getQueue(event.id)).length)
      setConflicts((await getConflicts(event.id)).length)
    })()
  }, [event.id])
  useEffect(() => {
    if (!online) return
    void refreshList()
    const t = setInterval(() => { void refreshList() }, 5 * 60 * 1000)
    return () => clearInterval(t)
  }, [online, refreshList])

  /* send waiting scans whenever there is a connection */
  const syncNow = useCallback(async () => {
    try {
      const r = await syncQueue(event.id)
      setPending(r.left)
      if (r.conflicts) setConflicts((await getConflicts(event.id)).length)
      await refreshStats()
    } catch { /* will retry */ }
  }, [event.id, refreshStats])
  useEffect(() => {
    if (!online) return
    void syncNow()
    const t = setInterval(() => { void syncNow() }, 20000)
    return () => clearInterval(t)
  }, [online, syncNow])

  const show = (res: ServerResult, offline: boolean) => {
    const s = toShown(res, offline)
    if (timer.current) clearTimeout(timer.current)
    setResult(s)
    setRecent((r) => [s, ...r].slice(0, 30))
    if (res.result === 'valid') {
      setBase((b) => ({ ...b, checked: b.checked + 1 }))
      if (offline) setPending((p) => p + 1)
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      timer.current = setTimeout(() => setResult(null), 2200)   // a good scan clears itself so the line keeps moving
    } else {
      void Haptics.notificationAsync(res.result === 'cancelled' || res.result === 'wrong_event' ? Haptics.NotificationFeedbackType.Warning : Haptics.NotificationFeedbackType.Error)
    }
  }

  const process = async (raw: string, method: 'qr' | 'manual') => {
    if (busy.current) return
    busy.current = true
    try {
      const { res, offline } = await performScan({ eventId: event.id, gateId, online, local: localRef.current }, raw, method)
      show(res, offline)
      if (method === 'manual' && res.result === 'valid') setNumber('')
    } catch (e) {
      show({ result: 'error', message: e instanceof Error ? e.message : 'Could not check this invitation.' }, false)
    } finally { busy.current = false }
  }

  const onScanned = ({ data }: { data: string }) => {
    const now = Date.now()
    if (busy.current || (data === last.current.value && now - last.current.at < 3000)) return
    last.current = { value: data, at: now }
    void process(data, 'qr')
  }
  const dismiss = () => { if (timer.current) clearTimeout(timer.current); setResult(null); last.current = { value: '', at: 0 } }

  const showConflicts = async () => {
    const list = await getConflicts(event.id)
    Alert.alert('Check these guests', 'These guests were scanned while offline, but the server had a different answer (for example another gate admitted them first):\n\n' +
      list.map((c) => `• ${c.guest} (${c.number}): ${c.result}`).join('\n'),
      [{ text: 'Clear list', onPress: async () => { await clearConflicts(event.id); setConflicts(0) } }, { text: 'Close' }])
  }

  /* more than one gate and none assigned: pick yours */
  if (gateId === null && event.gates.length > 1) {
    return (
      <Screen>
        <Pressable onPress={onBack} style={{ padding: 18 }}><Text style={{ color: C.brand, fontSize: 17, fontWeight: '600' }}>‹ Events</Text></Pressable>
        <View style={{ padding: 24, gap: 12 }}>
          <Text style={{ fontSize: 24, fontWeight: '800', color: C.text, marginBottom: 8 }}>Which gate are you at?</Text>
          {event.gates.map((g) => <Btn key={g.id} title={g.name} onPress={() => setGateId(g.id)} />)}
        </View>
      </Screen>
    )
  }

  const shownCount = Math.min(base.checked, base.total)
  return (
    <Screen>
      {/* top bar */}
      <View style={{ flexDirection: 'row', alignItems: 'center', padding: 14, gap: 10 }}>
        <Pressable onPress={onBack} accessibilityLabel="Back to events" style={{ padding: 6 }}><Text style={{ color: C.brand, fontSize: 28, lineHeight: 28 }}>‹</Text></Pressable>
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={{ fontSize: 18, fontWeight: '800', color: C.text }}>{event.title}</Text>
          <Text style={{ color: C.muted }}>{gateName ?? 'All gates'}</Text>
        </View>
        <View style={{ backgroundColor: online ? '#16a34a22' : '#e0a04a33', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14 }}>
          <Text style={{ fontWeight: '700', color: online ? C.ok : '#b9791d' }}>{online ? '● Online' : '● Offline'}</Text>
        </View>
      </View>

      {/* counter */}
      <View style={{ marginHorizontal: 14, backgroundColor: C.white, borderRadius: 18, padding: 14, borderWidth: 1, borderColor: C.border }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <Text style={{ fontSize: 34, fontWeight: '800', color: C.text }}>{shownCount}<Text style={{ fontSize: 20, color: C.muted }}> / {base.total}</Text></Text>
          <Text style={{ color: C.muted }}>checked in</Text>
        </View>
        <View style={{ height: 8, backgroundColor: C.brandSoft, borderRadius: 4, marginTop: 6, overflow: 'hidden' }}>
          <View style={{ height: 8, backgroundColor: C.ok, width: `${base.total ? (shownCount / base.total) * 100 : 0}%` }} />
        </View>
      </View>
      {(!online || pending > 0) && (
        <View style={{ marginHorizontal: 14, marginTop: 10, backgroundColor: '#e0a04a22', borderRadius: 14, padding: 12 }}>
          <Text style={{ color: '#8a5a0c', fontWeight: '700' }}>{online ? `${pending} scan(s) are being sent to the server…` : `Offline: ${pending} scan(s) waiting to sync.`}</Text>
          {!online && <Text style={{ color: '#8a5a0c', fontSize: 12, marginTop: 2 }}>{local ? 'Checking against the guest list saved on this phone. Results are provisional until they sync.' : 'No guest list saved on this phone. Connect once to download it.'}</Text>}
        </View>
      )}
      {conflicts > 0 && (
        <Pressable onPress={showConflicts} style={{ marginHorizontal: 14, marginTop: 10, backgroundColor: '#dc262622', borderRadius: 14, padding: 12 }}>
          <Text style={{ color: C.bad, fontWeight: '700' }}>{conflicts} offline scan(s) need your attention. Tap to see.</Text>
        </Pressable>
      )}

      {/* mode switch */}
      <View style={{ flexDirection: 'row', margin: 14, backgroundColor: C.brandSoft, borderRadius: 16, padding: 4 }}>
        {(['scan', 'number'] as const).map((m) => (
          <Pressable key={m} onPress={() => setMode(m)} style={{ flex: 1, minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: mode === m ? C.white : 'transparent' }}>
            <Text style={{ fontWeight: '700', fontSize: 16, color: mode === m ? C.brand : C.muted }}>{m === 'scan' ? '📷 Scan QR' : '⌨ Type number'}</Text>
          </Pressable>
        ))}
      </View>

      {/* scanner or manual entry */}
      <View style={{ flex: 1, marginHorizontal: 14, borderRadius: 20, overflow: 'hidden', backgroundColor: '#000' }}>
        {mode === 'scan' ? (
          perm?.granted ? (
            <>
              <CameraView style={{ flex: 1 }} facing="back" enableTorch={torch} barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={result ? undefined : onScanned} />
              <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' }}>
                <View style={{ width: 230, height: 230, borderRadius: 24, borderWidth: 4, borderColor: C.brand }} />
                <Text style={{ color: '#fff', marginTop: 14, fontWeight: '600' }}>Point at the guest's QR code</Text>
              </View>
              <Pressable onPress={() => setTorch((t) => !t)} accessibilityLabel="Flashlight" style={{ position: 'absolute', right: 14, bottom: 14, backgroundColor: '#ffffffdd', borderRadius: 24, paddingHorizontal: 16, paddingVertical: 12 }}>
                <Text style={{ fontWeight: '700' }}>{torch ? '🔦 On' : '🔦 Off'}</Text>
              </Pressable>
            </>
          ) : (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: C.white }}>
              <Text style={{ textAlign: 'center', color: C.text, fontSize: 16, marginBottom: 16 }}>Allow the camera to scan QR codes. You can also type the invitation number.</Text>
              <Btn title="Allow camera" onPress={() => { void askPerm() }} />
            </View>
          )
        ) : (
          <View style={{ flex: 1, backgroundColor: C.white, padding: 18, justifyContent: 'center' }}>
            <Text style={{ color: C.muted, marginBottom: 8 }}>Invitation number (on the card)</Text>
            <TextInput value={number} onChangeText={(t) => setNumber(t.toUpperCase())} autoCapitalize="characters" autoCorrect={false} placeholder="EVT-2026-000123" placeholderTextColor={C.muted}
              accessibilityLabel="Invitation number" onSubmitEditing={() => number.trim() && process(number, 'manual')}
              style={{ backgroundColor: C.bg, borderRadius: 16, borderWidth: 1.5, borderColor: C.border, padding: 18, fontSize: 22, fontWeight: '700', color: C.text }} />
            <View style={{ height: 14 }} />
            <Btn title="Verify number" onPress={() => process(number, 'manual')} disabled={!number.trim()} />
          </View>
        )}
      </View>

      {/* recent + actions */}
      <View style={{ padding: 14, gap: 8 }}>
        <FlatList horizontal data={recent.slice(0, 8)} keyExtractor={(r) => r.id} showsHorizontalScrollIndicator={false} ItemSeparatorComponent={() => <View style={{ width: 8 }} />}
          ListEmptyComponent={<Text style={{ color: C.muted }}>Recent scans appear here.</Text>}
          renderItem={({ item }) => (
            <View style={{ backgroundColor: C.white, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, borderLeftWidth: 5, borderLeftColor: TONE[item.tone] }}>
              <Text style={{ fontWeight: '700', color: C.text }}>{item.name ?? item.title}</Text>
              <Text style={{ color: C.muted, fontSize: 12 }}>{item.at} · {item.title}{item.pending ? ' · pending' : ''}</Text>
            </View>
          )} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Btn title="Refresh guest list" variant="soft" onPress={refreshList} disabled={!online} style={{ flex: 1, minHeight: 48 }} />
          {pending > 0 && <Btn title={`Sync now (${pending})`} onPress={syncNow} disabled={!online} style={{ flex: 1, minHeight: 48 }} />}
        </View>
        <Text style={{ color: C.muted, fontSize: 11, textAlign: 'center' }}>{local ? `Guest list saved on this phone: ${local.byHash.size} guests` : 'No guest list saved on this phone yet'}</Text>
      </View>

      {/* full-screen result */}
      {result && (
        <Pressable onPress={dismiss} style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: TONE[result.tone], alignItems: 'center', justifyContent: 'center', padding: 28 }}>
          <Text style={{ fontSize: 120, color: '#fff', fontWeight: '800', lineHeight: 130 }}>{ICON[result.tone]}</Text>
          <Text style={{ fontSize: 34, fontWeight: '800', color: '#fff', textAlign: 'center' }}>{result.title}</Text>
          {!!result.name && <Text style={{ fontSize: 28, color: '#fff', marginTop: 18, fontWeight: '700', textAlign: 'center' }}>{result.name}</Text>}
          {!!result.number && <Text style={{ fontSize: 16, color: '#ffffffcc', marginTop: 4 }}>{result.number}</Text>}
          {!!result.detail && <Text style={{ fontSize: 18, color: '#fff', marginTop: 18, textAlign: 'center' }}>{result.detail}</Text>}
          {result.pending && <View style={{ backgroundColor: '#00000033', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 6, marginTop: 14 }}><Text style={{ color: '#fff', fontWeight: '700' }}>Pending sync</Text></View>}
          <Text style={{ color: '#ffffffaa', marginTop: 40 }}>Tap anywhere to scan the next guest</Text>
        </Pressable>
      )}
    </Screen>
  )
}
