import { measureTextHeight } from './measure'
import type { CardDoc, El, Side, SideKey, TextEl } from './types'

export interface H { past: CardDoc[]; present: CardDoc; future: CardDoc[]; lastKey: string; lastAt: number }
export type A =
  | { t: 'do'; fn: (d: CardDoc) => CardDoc; key?: string }
  | { t: 'live'; fn: (d: CardDoc) => CardDoc }
  | { t: 'begin' }
  | { t: 'undo' } | { t: 'redo' }
  | { t: 'load'; doc: CardDoc }

export const initHistory = (doc: CardDoc): H => ({ past: [], present: doc, future: [], lastKey: '', lastAt: 0 })

export function reducer(h: H, a: A): H {
  switch (a.t) {
    case 'do': {
      const next = a.fn(h.present)
      if (next === h.present) return h
      const now = Date.now()
      const merge = !!a.key && a.key === h.lastKey && now - h.lastAt < 900
      return { past: merge ? h.past : [...h.past.slice(-49), h.present], present: next, future: [], lastKey: a.key ?? '', lastAt: now }
    }
    case 'live': return { ...h, present: a.fn(h.present) }
    case 'begin': return { ...h, past: [...h.past.slice(-49), h.present], future: [], lastKey: '' }
    case 'undo': {
      const prev = h.past[h.past.length - 1]
      return prev ? { past: h.past.slice(0, -1), present: prev, future: [h.present, ...h.future], lastKey: '', lastAt: 0 } : h
    }
    case 'redo': {
      const next = h.future[0]
      return next ? { past: [...h.past, h.present], present: next, future: h.future.slice(1), lastKey: '', lastAt: 0 } : h
    }
    case 'load': return initHistory(a.doc)
  }
}

let counter = 0
export const uid = () => `e${Date.now().toString(36)}${(counter++).toString(36)}`

export const mapSide = (d: CardDoc, side: SideKey, fn: (s: Side) => Side): CardDoc =>
  ({ ...d, sides: { ...d.sides, [side]: fn(d.sides[side]) } })

const TEXT_KEYS = ['text', 'fontFamily', 'fontSize', 'fontWeight', 'italic', 'lineHeight', 'letterSpacing', 'uppercase', 'w']

export function patchEl(d: CardDoc, side: SideKey, id: string, patch: Partial<El>): CardDoc {
  return mapSide(d, side, (s) => ({
    ...s,
    elements: s.elements.map((e) => {
      if (e.id !== id) return e
      const merged = { ...e, ...patch } as El
      if (merged.type === 'text' && Object.keys(patch).some((k) => TEXT_KEYS.includes(k)) && !('h' in patch)) {
        merged.h = measureTextHeight(merged as TextEl)  // the box always fits its text
      }
      return merged
    }),
  }))
}
export const addEl = (d: CardDoc, side: SideKey, el: El): CardDoc => mapSide(d, side, (s) => ({ ...s, elements: [...s.elements, el] }))
export const removeEl = (d: CardDoc, side: SideKey, id: string): CardDoc => mapSide(d, side, (s) => ({ ...s, elements: s.elements.filter((e) => e.id !== id) }))

export function reorder(d: CardDoc, side: SideKey, id: string, to: 'front' | 'back' | 'up' | 'down'): CardDoc {
  return mapSide(d, side, (s) => {
    const arr = [...s.elements]
    const i = arr.findIndex((e) => e.id === id)
    if (i < 0) return s
    const [el] = arr.splice(i, 1)
    const j = to === 'front' ? arr.length : to === 'back' ? 0 : to === 'up' ? Math.min(arr.length, i + 1) : Math.max(0, i - 1)
    arr.splice(j, 0, el)
    return { ...s, elements: arr }
  })
}

export function duplicateEl(d: CardDoc, side: SideKey, id: string): { doc: CardDoc; newId: string | null } {
  const src = d.sides[side].elements.find((e) => e.id === id)
  if (!src) return { doc: d, newId: null }
  const copy = { ...src, id: uid(), x: src.x + 16, y: src.y + 16, locked: false } as El
  return { doc: addEl(d, side, copy), newId: copy.id }
}
