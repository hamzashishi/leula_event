export type Role = 'super_admin' | 'org_admin' | 'event_manager' | 'gate_staff'
export interface User { id: number; full_name: string; phone: string; role: Role; organization_name: string | null }
export interface GateEvent {
  id: number; title: string; date: string; venue: string; status: string
  total: number; checked_in: number; my_gate: number | null; gates: { id: number; name: string }[]
}
export type ResultKind = 'valid' | 'already_checked_in' | 'invalid' | 'cancelled' | 'wrong_event' | 'error'
export interface ServerResult {
  result: ResultKind; message: string; guest_name?: string; category?: string
  invitation_number?: string; checked_in_at?: string; gate?: string | null; client_id?: string
}
export interface ManifestItem { h: string; n: string; g: string; c: string; s: 'active' | 'cancelled'; ci: string | null }
export interface QueueItem {
  client_id: string; event: number; gate: number | null; value: string; method: 'qr' | 'manual'
  device_time: string; guest: string; number: string
}
export interface Conflict { guest: string; number: string; result: string; at: string }
export interface Shown {
  id: string; tone: 'ok' | 'bad' | 'warn'; title: string; name?: string; detail?: string; number?: string
  pending?: boolean; at: string
}
