import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Crypto from 'expo-crypto'
import { NetworkError, api } from './api'
import type { Conflict, ManifestItem, QueueItem, ServerResult } from './types'

/* ---------- guest list kept on the phone ---------- */
export interface LocalList {
  at: string
  byHash: Map<string, ManifestItem>
  byNumber: Map<string, ManifestItem>
  entered: Map<string, string>      // hash -> time admitted (server knowledge + this phone)
  mine: Record<string, string>      // admitted on this phone, kept until the server confirms
}
const K = {
  manifest: (e: number) => `leula.manifest.${e}`,
  mine: (e: number) => `leula.mine.${e}`,
  queue: (e: number) => `leula.queue.${e}`,
  conflicts: (e: number) => `leula.conflicts.${e}`,
}
const read = async <T,>(key: string, fallback: T): Promise<T> => {
  const v = await AsyncStorage.getItem(key)
  return v ? (JSON.parse(v) as T) : fallback
}

export const sha256 = (s: string) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, s)
/** The QR holds a link ending in the secret token. */
export const tokenFrom = (raw: string) => raw.trim().replace(/\/+$/, '').split('/').pop()?.split('?')[0] ?? ''

function build(at: string, items: ManifestItem[], mine: Record<string, string>): LocalList {
  const byHash = new Map<string, ManifestItem>(), byNumber = new Map<string, ManifestItem>(), entered = new Map<string, string>()
  for (const it of items) {
    byHash.set(it.h, it); byNumber.set(it.n, it)
    if (it.ci) entered.set(it.h, it.ci)
  }
  for (const [h, t] of Object.entries(mine)) if (!entered.has(h)) entered.set(h, t)
  return { at, byHash, byNumber, entered, mine }
}
export async function loadLocal(eventId: number): Promise<LocalList | null> {
  const m = await read<{ at: string; items: ManifestItem[] } | null>(K.manifest(eventId), null)
  return m ? build(m.at, m.items, await read<Record<string, string>>(K.mine(eventId), {})) : null
}
export async function downloadList(eventId: number): Promise<LocalList> {
  const r = await api.get<{ generated_at: string; items: ManifestItem[] }>(`/gate/events/${eventId}/manifest/`)
  await AsyncStorage.setItem(K.manifest(eventId), JSON.stringify({ at: r.generated_at, items: r.items }))
  // keep only admissions the server has not confirmed yet
  const mine = await read<Record<string, string>>(K.mine(eventId), {})
  const known = new Set(r.items.filter((i) => i.ci).map((i) => i.h))
  for (const h of Object.keys(mine)) if (known.has(h)) delete mine[h]
  await AsyncStorage.setItem(K.mine(eventId), JSON.stringify(mine))
  return build(r.generated_at, r.items, mine)
}
async function remember(eventId: number, local: LocalList, hash: string, when: string) {
  local.entered.set(hash, when)
  local.mine[hash] = when
  await AsyncStorage.setItem(K.mine(eventId), JSON.stringify(local.mine))
}

/* ---------- queue of scans waiting to reach the server ---------- */
export const getQueue = (e: number) => read<QueueItem[]>(K.queue(e), [])
const setQueue = (e: number, q: QueueItem[]) => AsyncStorage.setItem(K.queue(e), JSON.stringify(q))
export const getConflicts = (e: number) => read<Conflict[]>(K.conflicts(e), [])
export const clearConflicts = (e: number) => AsyncStorage.removeItem(K.conflicts(e))

export async function syncQueue(eventId: number): Promise<{ left: number; conflicts: number }> {
  let newConflicts = 0
  for (;;) {
    const queue = await getQueue(eventId)
    if (!queue.length) return { left: 0, conflicts: newConflicts }
    const batch = queue.slice(0, 100)
    const r = await api.post<{ results: ServerResult[] }>('/checkin/sync/', {
      items: batch.map((i) => ({ event: i.event, gate: i.gate, value: i.value, method: i.method, client_id: i.client_id, device_time: i.device_time })),
    })
    const byId = new Map(r.results.map((x) => [x.client_id, x]))
    const found: Conflict[] = []
    for (const item of batch) {
      const res = byId.get(item.client_id)
      if (res && res.result !== 'valid') found.push({ guest: item.guest, number: item.number, result: res.message, at: item.device_time })
    }
    const done = new Set(batch.filter((i) => byId.has(i.client_id)).map((i) => i.client_id))
    if (!done.size) return { left: queue.length, conflicts: newConflicts }   // server answered nothing: try again later
    await setQueue(eventId, queue.filter((i) => !done.has(i.client_id)))
    if (found.length) {
      newConflicts += found.length
      await AsyncStorage.setItem(K.conflicts(eventId), JSON.stringify([...found, ...(await getConflicts(eventId))].slice(0, 100)))
    }
  }
}

/* ---------- one scan ---------- */
export interface Ctx { eventId: number; gateId: number | null; online: boolean; local: LocalList | null }
const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

async function hashFor(local: LocalList, raw: string, method: 'qr' | 'manual'): Promise<ManifestItem | undefined> {
  return method === 'qr' ? local.byHash.get(await sha256(tokenFrom(raw))) : local.byNumber.get(raw.trim().toUpperCase())
}

export async function performScan(ctx: Ctx, raw: string, method: 'qr' | 'manual'): Promise<{ res: ServerResult; offline: boolean }> {
  if (ctx.online) {
    try {
      const res = await api.post<ServerResult>('/checkin/verify/', { event: ctx.eventId, gate: ctx.gateId, value: raw, method })
      if (ctx.local && (res.result === 'valid' || res.result === 'already_checked_in')) {
        const item = await hashFor(ctx.local, raw, method)
        if (item) await remember(ctx.eventId, ctx.local, item.h, res.checked_in_at ?? new Date().toISOString())
      }
      return { res, offline: false }
    } catch (e) {
      if (!(e instanceof NetworkError)) throw e   // a real answer from the server (for example "not assigned")
    }
  }
  // No connection: decide from the guest list kept on this phone. This answer is provisional until it syncs.
  const local = ctx.local
  if (!local) return { res: { result: 'error', message: 'This phone has no guest list yet. Connect to the internet once and tap "Refresh guest list".' }, offline: true }
  const item = await hashFor(local, raw, method)
  if (!item) return { res: { result: 'invalid', message: 'Not on this event\'s guest list.' }, offline: true }
  const base = { guest_name: item.g, category: item.c, invitation_number: item.n }
  if (item.s === 'cancelled') return { res: { result: 'cancelled', message: 'Cancelled invitation.', ...base }, offline: true }
  const before = local.entered.get(item.h)
  if (before) return { res: { result: 'already_checked_in', message: 'Already checked in.', checked_in_at: before, ...base }, offline: true }
  const now = new Date().toISOString()
  await remember(ctx.eventId, local, item.h, now)
  const queue = await getQueue(ctx.eventId)
  queue.push({ client_id: newId(), event: ctx.eventId, gate: ctx.gateId, value: raw, method, device_time: now, guest: item.g, number: item.n })
  await setQueue(ctx.eventId, queue)
  return { res: { result: 'valid', message: 'Valid invitation.', ...base }, offline: true }
}
