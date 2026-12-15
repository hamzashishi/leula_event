import type { TextEl } from './types'

let ctx: CanvasRenderingContext2D | null = null

/** Height a text box needs for its text at its width (wraps like the browser does, close enough to fit the box). */
export function measureTextHeight(el: Pick<TextEl, 'text' | 'fontFamily' | 'fontSize' | 'fontWeight' | 'italic' | 'lineHeight' | 'letterSpacing' | 'uppercase' | 'w'>): number {
  if (!ctx) ctx = document.createElement('canvas').getContext('2d')
  const c = ctx
  const text = el.uppercase ? el.text.toUpperCase() : el.text
  let lines = 0
  if (!c) {
    lines = text.split('\n').reduce((n, p) => n + Math.max(1, Math.ceil((p.length * el.fontSize * 0.55) / el.w)), 0)
  } else {
    c.font = `${el.italic ? 'italic ' : ''}${el.fontWeight} ${el.fontSize}px ${el.fontFamily}`
    for (const para of text.split('\n')) {
      let line = '', count = 1
      for (const word of para.split(/\s+/).filter(Boolean)) {
        const test = line ? `${line} ${word}` : word
        if (c.measureText(test).width + el.letterSpacing * test.length > el.w && line) { count++; line = word } else line = test
      }
      lines += count
    }
  }
  return Math.max(Math.ceil(lines * el.fontSize * el.lineHeight), Math.ceil(el.fontSize * el.lineHeight))
}
