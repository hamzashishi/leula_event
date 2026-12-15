import type { El } from './types'

export type Handle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w'
export const MIN_SIZE = 8
const rad = (d: number) => (d * Math.PI) / 180

/** Resize an element from one handle while keeping the opposite side fixed, even when it is rotated. */
export function resizeEl(el: El, handle: Handle, dx: number, dy: number, keepAspect: boolean): { x: number; y: number; w: number; h: number } {
  const sx = handle.includes('e') ? 1 : handle.includes('w') ? -1 : 0
  const sy = handle.includes('s') ? 1 : handle.includes('n') ? -1 : 0
  const cos = Math.cos(rad(el.rotation)), sin = Math.sin(rad(el.rotation))
  const ldx = dx * cos + dy * sin
  const ldy = -dx * sin + dy * cos
  let nw = el.w + sx * ldx
  let nh = el.h + sy * ldy
  if (keepAspect && sx !== 0 && sy !== 0) {
    const kw = nw / el.w, kh = nh / el.h
    const k = Math.abs(kw - 1) > Math.abs(kh - 1) ? kw : kh
    nw = el.w * k
    nh = el.h * k
  }
  nw = Math.max(MIN_SIZE, nw)
  nh = Math.max(MIN_SIZE, nh)
  const cx = el.x + el.w / 2, cy = el.y + el.h / 2
  const ax = (-sx * el.w) / 2, ay = (-sy * el.h) / 2
  const awx = cx + ax * cos - ay * sin, awy = cy + ax * sin + ay * cos
  const nax = (-sx * nw) / 2, nay = (-sy * nh) / 2
  const ncx = awx - (nax * cos - nay * sin), ncy = awy - (nax * sin + nay * cos)
  return { x: ncx - nw / 2, y: ncy - nh / 2, w: nw, h: nh }
}

export function angleTo(el: El, px: number, py: number, snap: boolean): number {
  const cx = el.x + el.w / 2, cy = el.y + el.h / 2
  let a = (Math.atan2(py - cy, px - cx) * 180) / Math.PI + 90
  if (snap) a = Math.round(a / 15) * 15
  a = ((a + 540) % 360) - 180
  return Math.round(a)
}

/** Snap an element's centre to the card's centre lines. Returns the new position and which guides to show. */
export function snapMove(x: number, y: number, w: number, h: number, cw: number, ch: number, tol = 6) {
  let gx = false, gy = false
  if (Math.abs(x + w / 2 - cw / 2) < tol) { x = cw / 2 - w / 2; gx = true }
  if (Math.abs(y + h / 2 - ch / 2) < tol) { y = ch / 2 - h / 2; gy = true }
  return { x, y, gx, gy }
}
