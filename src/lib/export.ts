/**
 * Export utilities — capture the rendered page sheets exactly as shown.
 *
 * Capture uses `html-to-image`, which serializes the sheet into an SVG
 * `<foreignObject>` and lets the *browser itself* rasterize it. That is
 * critical for Urdu: libraries that re-draw text glyph-by-glyph (html2canvas)
 * break Nastaliq/RTL shaping and produce overlapping letters. With
 * foreignObject the output is pixel-identical to the on-screen preview.
 *
 * PNG: each `.page-sheet` at {@link PAGE.exportScale}× (≈288 dpi at A3 size),
 * one download per page.
 *
 * PDF: the same bitmaps placed full-bleed onto real A3 jsPDF pages, one sheet
 * per page, so the file prints at true A3 with no browser scaling.
 *
 * Both paths await `document.fonts.ready` first, and fonts are embedded into
 * the capture so the Nastaliq face survives serialization.
 */
import { toCanvas, getFontEmbedCSS } from 'html-to-image'
import { jsPDF } from 'jspdf'
import { PAGE } from '../config/page'

/**
 * Inline the @font-face rules (with the woff2 bytes as data URLs) once, then
 * reuse the string for every sheet. Fonts are self-hosted (same origin), so
 * this fetch always succeeds — the reason the Urdu font used to drop out on
 * mobile was that a cross-origin CDN font could not be embedded there.
 */
async function embedFontCss(sheet: HTMLElement): Promise<string> {
  try {
    return await getFontEmbedCSS(sheet)
  } catch {
    // If embedding fails for any reason, fall back to letting html-to-image
    // resolve fonts itself rather than aborting the export.
    return ''
  }
}

/** Rasterize one sheet element at export scale via SVG foreignObject. */
async function rasterizeSheet(sheet: HTMLElement, fontEmbedCSS: string): Promise<HTMLCanvasElement> {
  return toCanvas(sheet, {
    pixelRatio: PAGE.exportScale,
    backgroundColor: '#ffffff',
    // Reuse the pre-computed embedded fonts so the Nastaliq face is baked into
    // every capture, on every device.
    fontEmbedCSS,
    // The preview stack is CSS-scaled to fit the panel; capture at the
    // sheet's real layout size, not its visually transformed size.
    width: sheet.offsetWidth,
    height: sheet.offsetHeight,
    style: { transform: 'none' },
  })
}

function collectSheets(stack: HTMLElement): HTMLElement[] {
  return Array.from(stack.querySelectorAll<HTMLElement>('.page-sheet'))
}

function triggerDownload(href: string, filename: string): void {
  const a = document.createElement('a')
  a.href = href
  a.download = filename
  a.click()
}

/**
 * Export every sheet in the stack as a PNG. Multi-page issues produce
 * `basename-p1.png`, `basename-p2.png`, ...
 */
export async function exportPng(stack: HTMLElement, basename: string): Promise<void> {
  await document.fonts.ready
  const sheets = collectSheets(stack)
  if (sheets.length === 0) return
  const fontEmbedCSS = await embedFontCss(sheets[0]!)
  for (let i = 0; i < sheets.length; i++) {
    const canvas = await rasterizeSheet(sheets[i]!, fontEmbedCSS)
    const suffix = sheets.length > 1 ? `-p${i + 1}` : ''
    triggerDownload(canvas.toDataURL('image/png'), `${basename}${suffix}.png`)
  }
}

/**
 * Export the full issue as one portrait PDF, one sheet per page. Pages are A3
 * (297 mm wide); a sheet grown taller than A3 (overflow mode "grow") gets a
 * custom page height so nothing distorts.
 */
export async function exportPdf(stack: HTMLElement, basename: string): Promise<void> {
  await document.fonts.ready
  const sheets = collectSheets(stack)
  if (sheets.length === 0) return

  const A3_WIDTH_MM = 297
  const A3_HEIGHT_MM = 420
  const formatFor = (sheet: HTMLElement): [number, number] => {
    const ratio = sheet.offsetHeight / sheet.offsetWidth
    return [A3_WIDTH_MM, Math.max(A3_HEIGHT_MM, Math.round(A3_WIDTH_MM * ratio))]
  }

  const firstFormat = formatFor(sheets[0]!)
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: firstFormat })
  const fontEmbedCSS = await embedFontCss(sheets[0]!)

  for (let i = 0; i < sheets.length; i++) {
    const sheet = sheets[i]!
    const format = formatFor(sheet)
    if (i > 0) pdf.addPage(format, 'portrait')
    const canvas = await rasterizeSheet(sheet, fontEmbedCSS)
    // JPEG keeps the PDF size sane at 3× A3 raster; quality 0.95 is visually lossless here.
    const dataUrl = canvas.toDataURL('image/jpeg', 0.95)
    const imageHeightMm = format[0] * (sheet.offsetHeight / sheet.offsetWidth)
    pdf.addImage(dataUrl, 'JPEG', 0, 0, format[0], imageHeightMm, undefined, 'FAST')
  }

  pdf.save(`${basename}.pdf`)
}
