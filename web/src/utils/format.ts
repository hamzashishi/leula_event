export const fmtDate = (d?: string | null) =>
  d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '-'
export const fmtDateTime = (d?: string | null) =>
  d ? new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-'

export const EVENT_CATEGORIES = [
  ['wedding', 'Wedding'], ['birthday', 'Birthday'], ['graduation', 'Graduation'], ['send_off', 'Send-off'],
  ['engagement', 'Engagement'], ['baby_shower', 'Baby shower'], ['corporate', 'Corporate event'],
  ['conference', 'Conference'], ['religious', 'Religious event'], ['anniversary', 'Anniversary'], ['other', 'Other'],
].map(([value, label]) => ({ value, label }))

export const GUEST_CATEGORIES = [
  ['vip', 'VIP'], ['family', 'Family'], ['friends', 'Friends'], ['general', 'General'],
  ['corporate', 'Corporate'], ['staff', 'Staff'], ['other', 'Other'],
].map(([value, label]) => ({ value, label }))

export const label = (list: { value: string; label: string }[], v: string) =>
  list.find((x) => x.value === v)?.label ?? v

/** Remove empty strings so the API treats them as "not given". */
export const clean = <T extends Record<string, unknown>>(o: T) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v !== undefined)) as Partial<T>
