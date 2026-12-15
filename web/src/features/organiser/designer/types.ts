export const CARD_W = 600
export const CARD_H = 960

export type ElType = 'text' | 'image' | 'shape' | 'deco' | 'qr'
export interface BaseEl {
  id: string; type: ElType; x: number; y: number; w: number; h: number
  rotation: number; opacity: number; locked?: boolean; hidden?: boolean; name?: string
}
export interface TextEl extends BaseEl {
  type: 'text'; text: string; fontFamily: string; fontSize: number; fontWeight: number; italic: boolean
  color: string; align: 'left' | 'center' | 'right' | 'justify'; lineHeight: number; letterSpacing: number
  uppercase: boolean; shadowColor: string; shadowBlur: number
}
export interface ImageEl extends BaseEl {
  type: 'image'; src: string; fit: 'cover' | 'contain'; radius: number
  borderWidth: number; borderColor: string; placeholder?: string
}
export type ShapeKind = 'rect' | 'ellipse' | 'line' | 'heart' | 'diamond' | 'frame'
export interface ShapeEl extends BaseEl {
  type: 'shape'; shape: ShapeKind; fill: string; gradientTo: string; gradientAngle: number
  stroke: string; strokeWidth: number; radius: number
}
export interface DecoEl extends BaseEl { type: 'deco'; deco: string; color: string; color2: string; flipX: boolean; flipY: boolean }
export interface QrEl extends BaseEl { type: 'qr'; fg: string; bg: string }
export type El = TextEl | ImageEl | ShapeEl | DecoEl | QrEl

export interface Background {
  color: string; gradientTo: string; gradientAngle: number; image: string; imageFit: 'cover' | 'contain'
  pattern: '' | 'damask' | 'dots' | 'lines'; patternColor: string; patternOpacity: number
}
export interface Side { background: Background; elements: El[] }
export interface CardDoc { version: 1; width: number; height: number; sides: { front: Side; back: Side } }
export type SideKey = 'front' | 'back'

/** What a single guest's card shows in the dynamic fields. */
export interface GuestData { guestName: string; number: string; qrUrl: string }

export interface SavedDesignSummary { id: number; event: number; name: string; category: string; is_primary: boolean; updated_at: string }
export interface SavedDesign extends SavedDesignSummary { data: CardDoc }
export interface UserTemplate { id: number; name: string; category: string; data: CardDoc; created_at: string }
export interface LibraryAsset { id: number; kind: string; name: string; url: string; width: number; height: number }

export const CATEGORIES = [
  { value: 'wedding', label: 'Wedding' }, { value: 'birthday', label: 'Birthday' },
  { value: 'graduation', label: 'Graduation' }, { value: 'corporate', label: 'Corporate' },
  { value: 'engagement', label: 'Engagement' }, { value: 'traditional', label: 'Traditional' },
  { value: 'custom', label: 'Custom' },
]
export const emptyBackground = (): Background => ({
  color: '#ffffff', gradientTo: '', gradientAngle: 180, image: '', imageFit: 'cover',
  pattern: '', patternColor: '#000000', patternOpacity: 0.08,
})
