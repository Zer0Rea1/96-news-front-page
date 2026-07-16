/**
 * Fixed page geometry.
 *
 * The page is rendered at a fixed pixel size so that Pretext measurement, the
 * on-screen preview, and the exported PNG/PDF all agree exactly. We target A3
 * proportions (see README) at 96 CSS px/inch scaled up for print sharpness.
 *
 * A3 is 297 × 420 mm = 11.69 × 16.54 in. At 96 px/in that is ~1123 × 1587 px.
 * We author at that pixel size; export re-rasterizes at a higher device scale
 * for print resolution, and jsPDF places the bitmap on a real A3 PDF page.
 */

export const PAGE = {
  /** A3 portrait width in px at 96dpi. */
  widthPx: 1123,
  /** A3 portrait height in px at 96dpi. */
  heightPx: 1587,
  /** Outer white margin inside the page border, in px. */
  paddingPx: 28,
  /** Device scale used when rasterizing for export (higher = sharper print). */
  exportScale: 3,
  /** PDF page format passed to jsPDF. */
  pdfFormat: 'a3',
} as const

/**
 * Heights of the static top regions, in px. The body region gets whatever
 * vertical space remains, which is what {@link bodyRegionHeight} computes.
 */
export const REGION = {
  contactBarPx: 96,
  mastheadPx: 190,
  metaStripPx: 52,
  headlineRowPx: 250,
  bylineBarPx: 44,
  footerPx: 46,
  /** "بقیہ" continued-from banner on continuation pages. */
  contdBannerPx: 48,
  /** Vertical gaps between stacked regions. */
  gapPx: 10,
} as const

/** Inner content width (page width minus both paddings). */
export function contentWidth(): number {
  return PAGE.widthPx - PAGE.paddingPx * 2
}

/**
 * Height available to the two-column body on the *base* page (page 1), after
 * subtracting the fixed regions above and the footer below. The
 * continued-on-page-2 banner's height is always reserved so showing it never
 * pushes the footer off the sheet; when there is no overflow the slack simply
 * becomes breathing room above the footer.
 */
export function bodyRegionHeightBase(): number {
  const fixed =
    REGION.contactBarPx +
    REGION.mastheadPx +
    REGION.metaStripPx +
    REGION.headlineRowPx +
    REGION.bylineBarPx +
    REGION.contdBannerPx +
    REGION.footerPx +
    REGION.gapPx * 7
  return PAGE.heightPx - PAGE.paddingPx * 2 - fixed
}

/**
 * Height available to the body on a *continuation* page (page 2+), which omits
 * the headline row and byline bar but keeps a slim masthead + footer and adds
 * the "بقیہ" banner.
 */
export function bodyRegionHeightContinuation(): number {
  const fixed =
    REGION.contactBarPx + REGION.metaStripPx + REGION.contdBannerPx + REGION.footerPx + REGION.gapPx * 4
  return PAGE.heightPx - PAGE.paddingPx * 2 - fixed
}
