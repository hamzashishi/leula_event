import { toPng } from 'html-to-image'
import { jsPDF } from 'jspdf'
import JSZip from 'jszip'
import QRCode from 'qrcode'

/** Wait for web fonts and pictures so the exported image matches the screen. */
export async function waitForRender(node: HTMLElement) {
  await document.fonts.ready
  await Promise.all(Array.from(node.querySelectorAll('img')).map((i) => (i.decode ? i.decode().catch(() => undefined) : undefined)))
  await new Promise((r) => requestAnimationFrame(() => r(null)))
}

export async function nodeToPng(node: HTMLElement, pixelRatio = 3): Promise<string> {
  await waitForRender(node)
  return toPng(node, { pixelRatio, backgroundColor: '#ffffff' })
}

export function download(href: string, filename: string) {
  const a = document.createElement('a')
  a.href = href
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
}

export const qrDataUrl = (text: string) =>
  QRCode.toDataURL(text, { margin: 1, width: 480, errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#ffffff' } })

/** A print-ready PDF: one page per side, sized 100 x 160 mm (the card ratio), image at the full captured resolution. */
export function pdfFromImages(images: string[], cardW: number, cardH: number): Blob {
  const wMm = 100
  const hMm = (wMm * cardH) / cardW
  const pdf = new jsPDF({ unit: 'mm', format: [wMm, hMm], orientation: 'portrait', compress: true })
  images.forEach((img, i) => {
    if (i > 0) pdf.addPage([wMm, hMm], 'portrait')
    pdf.addImage(img, 'PNG', 0, 0, wMm, hMm, undefined, 'FAST')
  })
  return pdf.output('blob')
}

export async function zipFiles(files: { name: string; dataUrl: string }[]): Promise<Blob> {
  const zip = new JSZip()
  files.forEach((f) => zip.file(f.name, f.dataUrl.split(',')[1], { base64: true }))
  return zip.generateAsync({ type: 'blob' })
}

export const safeName = (s: string) => s.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 60)
