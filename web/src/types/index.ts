export type Role = 'super_admin' | 'org_admin' | 'event_manager' | 'gate_staff'

export interface User {
  id: number
  full_name: string
  phone: string
  email: string | null
  role: Role
  organization: number | null
  organization_name: string | null
  organization_status: 'pending' | 'active' | 'suspended' | null
}
export interface Tokens { access: string; refresh: string }
export interface AuthResponse extends Tokens { user: User }
export interface Paged<T> { count: number; next: string | null; previous: string | null; results: T[] }

export interface Organization {
  id: number; name: string; email: string; phone: string; address: string
  status: 'pending' | 'active' | 'suspended'; created_at: string
}
export interface Pkg {
  id: number; code: string; name: string; description: string; price: string; currency: string
  max_guests: number; max_invitations: number; whatsapp_allowance: number; sms_allowance: number
  max_staff: number; allow_custom_design: boolean; allow_reports: boolean; is_active: boolean
}
export interface EventItem {
  id: number; organization: number; title: string; category: string; host_name: string
  description: string; date: string; start_time: string | null; end_time: string | null
  venue: string; address: string; map_link: string; dress_code: string; contact_phone: string
  status: string; guest_count: number; created_at: string
  package: { name: string; valid_until: string } | null
}
export interface Gate { id: number; event: number; name: string }
export interface Guest {
  id: number; event: number; full_name: string; phone: string | null; email: string
  category: string; invitation_number: string | null; checked_in: boolean
}
export interface Invitation {
  id: number; event: number; guest: number; guest_name: string; guest_phone: string | null
  category: string; number: string; status: 'active' | 'cancelled'
  checked_in_at: string | null; sent_at: string | null; sent_via: string; verify_url: string
}
export interface StaffMember {
  id: number; event: number; event_title: string; gate: number | null; gate_name: string | null
  full_name: string; phone: string; role: 'gate_staff' | 'event_manager'; is_active: boolean
}
export interface AuditLog {
  id: number; created_at: string; actor_name: string; action: string; summary: string
}
export interface ImportReport {
  created: number
  duplicates: { row: number; phone: string }[]
  errors: { row: number; error: string }[]
}

export interface DesignAssetInfo { id: number; kind: 'medallion' | 'panel' | 'top'; url: string }
export interface DesignResponse {
  data: Record<string, unknown>
  assets: DesignAssetInfo[]
  can_customize: boolean
}
