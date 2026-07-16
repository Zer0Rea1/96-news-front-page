/**
 * Column-flow core.
 *
 * This module owns the "how does the article body pack into fixed-size columns
 * and pages" logic, and the two overflow strategies (continue onto more pages,
 * or shrink the font to fit one page). It is deliberately free of React,
 * Pretext, and the DOM: line breaking is delegated to an injected
 * {@link LineBreaker}, so the packing/overflow logic can be unit-tested with a
 * trivial fake breaker, and exercised for real via the Pretext implementation
 * in ./pretext-breaker.ts.
 *
 * ## Why this shape
 *
 * Pretext gives us *logical-order* line breaks and per-line widths without ever
 * touching the DOM. It does not do RTL visual reordering or justification — we
 * leave those to the browser. So the contract here is: produce, for each
 * column, the exact sequence of lines (as logical strings) that Pretext decided
 * fit at the column's pixel width, tagging each line with whether it ends a
 * paragraph (so the renderer can render it ragged instead of justified). The
 * renderer then drops each line into its own `dir="rtl"` block; because every
 * line's natural width already fits the column, CSS `text-align: justify` only
 * ever *expands* whitespace and can never pull a word up from the next line —
 * so Pretext's break points survive rendering exactly.
 */

/** One laid-out line, ready to hand to the renderer. */
export type FlowLine = {
  /** Logical-order text of the line (browser handles RTL reordering on render). */
  text: string
  /** Pretext's measured natural width of the line, in px. */
  width: number
  /** True when this is the last line of its paragraph → render ragged, not justified. */
  paragraphEnd: boolean
  /** True when this is the first line of its paragraph → renderer may indent it. */
  paragraphStart: boolean
}

/** A single column's worth of lines. */
export type FlowColumn = {
  lines: FlowLine[]
}

/** One page: `columnCount` columns side by side. */
export type FlowPage = {
  columns: FlowColumn[]
}

/** The fixed pixel geometry of the body region on one page. */
export type BodyGeometry = {
  /** Total width available to all columns + gaps, in px. */
  regionWidth: number
  /** Height available to each column on the base page (page 1), in px. */
  regionHeight: number
  /**
   * Height available to each column on continuation pages (page 2+), in px.
   * Continuation pages omit the headline/byline so they usually have *more*
   * body room. Defaults to {@link regionHeight} when omitted.
   */
  continuationRegionHeight?: number
  /**
   * Pixels reserved at the TOP of each base-page column (index-aligned), e.g.
   * for embedded news pictures. Text capacity of column i on page 1 shrinks by
   * `baseReservedHeights[i]`. Continuation pages are never reserved.
   */
  baseReservedHeights?: number[]
  /** Number of columns (96 News template = 2). */
  columnCount: number
  /** Horizontal gap between columns, in px. */
  columnGap: number
  /** line-height / font-size ratio. */
  lineHeightRatio: number
}

/** Result of flowing an article into pages. */
export type FlowResult = {
  pages: FlowPage[]
  /** Font size actually used (differs from the requested base in shrink mode). */
  fontSizePx: number
  /** Line height used, in px (fontSizePx * lineHeightRatio). */
  lineHeightPx: number
  /** Integer column width used for both measurement and CSS, in px. */
  columnWidthPx: number
  /** Max lines that fit in one column at this size (before image reservations). */
  maxLinesPerColumn: number
  /**
   * Body-region height the renderer should use for page 1. Equals the
   * configured `geom.regionHeight` except in `grow` mode, where it expands to
   * whatever the text needs.
   */
  requiredRegionHeightPx: number
  /**
   * True when the article needed more than the base single page. In `continue`
   * mode this means extra pages were produced; in `shrink`/`grow` modes this
   * stays false (they always fit one page) unless {@link clipped} is set.
   */
  overflowed: boolean
  /**
   * True only in `shrink` mode when the article does not fit one page even at
   * `minFontSize`. The remainder is dropped and the renderer should warn.
   */
  clipped: boolean
}

/**
 * A per-paragraph line iterator. Calling {@link LineIterator.next} repeatedly at
 * a given max width yields successive lines until the paragraph is exhausted,
 * then returns `null`. State (the cursor) lives inside the iterator so a
 * paragraph can be continued seamlessly across a column or page boundary.
 */
export type LineIterator = {
  next(maxWidth: number): { text: string; width: number } | null
}

/**
 * Abstraction over a line-breaking engine. The real implementation wraps
 * Pretext (see ./pretext-breaker.ts); tests inject a deterministic fake.
 */
export type LineBreaker = {
  /**
   * Begin laying out one paragraph at the given font size/family. Returns a
   * fresh iterator positioned at the paragraph start.
   */
  layout(paragraphText: string, fontSizePx: number, fontFamily: string): LineIterator
}

/** Split raw textarea input into paragraphs: one per non-empty line. */
export function splitParagraphs(body: string): string[] {
  return body
    .split('\n')
    .map(line => line.trim())
    .filter(line => line.length > 0)
}

/** Integer column width shared by Pretext measurement and CSS layout. */
export function computeColumnWidth(geom: BodyGeometry): number {
  const { regionWidth, columnCount, columnGap } = geom
  const usable = regionWidth - columnGap * (columnCount - 1)
  return Math.max(1, Math.floor(usable / columnCount))
}

/** Line height in px for a given font size. */
function lineHeightFor(geom: BodyGeometry, fontSizePx: number): number {
  return fontSizePx * geom.lineHeightRatio
}

/** How many whole lines fit in one column of `regionHeight` at a given line height. */
function linesInHeight(regionHeight: number, lineHeightPx: number): number {
  return Math.max(1, Math.floor(regionHeight / lineHeightPx))
}

/** Same, but a heavily-reserved column may legitimately hold zero lines. */
function linesInHeightAllowZero(regionHeight: number, lineHeightPx: number): number {
  return Math.max(0, Math.floor(regionHeight / lineHeightPx))
}

/** Per-column line capacities on the base page, after image reservations. */
function baseCapacities(geom: BodyGeometry, fontSizePx: number): number[] {
  const lineHeight = lineHeightFor(geom, fontSizePx)
  const capacities: number[] = []
  for (let i = 0; i < geom.columnCount; i++) {
    const reserved = geom.baseReservedHeights?.[i] ?? 0
    capacities.push(linesInHeightAllowZero(geom.regionHeight - reserved, lineHeight))
  }
  return capacities
}

/** Max lines per column on the base page (page 1). */
function baseMaxLines(geom: BodyGeometry, fontSizePx: number): number {
  return linesInHeight(geom.regionHeight, lineHeightFor(geom, fontSizePx))
}

/** Max lines per column on a continuation page (page 2+). */
function continuationMaxLines(geom: BodyGeometry, fontSizePx: number): number {
  const height = geom.continuationRegionHeight ?? geom.regionHeight
  return linesInHeight(height, lineHeightFor(geom, fontSizePx))
}

/** An empty page with the right number of empty columns. */
function emptyPage(columnCount: number): FlowPage {
  const columns: FlowColumn[] = []
  for (let i = 0; i < columnCount; i++) columns.push({ lines: [] })
  return { columns }
}

type FillResult = {
  pages: FlowPage[]
  /** True when every paragraph's every line was placed. */
  exhausted: boolean
}

/** Break every paragraph into a flat list of tagged lines at the column width. */
function breakAllLines(
  paragraphs: string[],
  breaker: LineBreaker,
  columnWidth: number,
  fontSizePx: number,
  fontFamily: string,
): FlowLine[] {
  const all: FlowLine[] = []
  for (const paragraph of paragraphs) {
    const iterator = breaker.layout(paragraph, fontSizePx, fontFamily)
    const raw: { text: string; width: number }[] = []
    for (let line = iterator.next(columnWidth); line !== null; line = iterator.next(columnWidth)) {
      raw.push(line)
    }
    for (let i = 0; i < raw.length; i++) {
      const source = raw[i]!
      all.push({
        text: source.text,
        width: source.width,
        paragraphStart: i === 0,
        paragraphEnd: i === raw.length - 1,
      })
    }
  }
  return all
}

/**
 * Distribute one page's lines across its columns honoring per-column
 * capacities (image reservations make them unequal). When `balance` is set and
 * the page is not full, lines are spread as evenly as the capacities allow
 * (8+7 instead of 10+5) — the even-split look of the original prototype.
 * Reading order is preserved: column 0 (rendered on the right in RTL) gets the
 * earlier lines.
 */
function distributeIntoColumns(
  lines: FlowLine[],
  capacities: number[],
  balance: boolean,
): FlowPage {
  const columnCount = capacities.length
  const page = emptyPage(columnCount)

  let targets: number[]
  if (balance) {
    // Water-fill: hand out lines one per column round-robin, respecting caps.
    targets = new Array<number>(columnCount).fill(0)
    let remaining = lines.length
    while (remaining > 0) {
      let placedThisRound = 0
      for (let col = 0; col < columnCount && remaining > 0; col++) {
        if (targets[col]! < capacities[col]!) {
          targets[col]!++
          remaining--
          placedThisRound++
        }
      }
      if (placedThisRound === 0) break // all columns at capacity
    }
  } else {
    targets = capacities
  }

  let cursor = 0
  for (let col = 0; col < columnCount && cursor < lines.length; col++) {
    const take = Math.min(targets[col]!, lines.length - cursor)
    page.columns[col]!.lines = lines.slice(cursor, cursor + take)
    cursor += take
  }
  return page
}

/**
 * Core packing pass. Breaks all paragraphs into lines at the fixed column
 * width, then chunks them into pages (page 1's columns may hold fewer lines —
 * headline row above, image reservations inside) and distributes each page's
 * chunk across its columns. Stops early — returning `exhausted: false` — if it
 * runs out of pages before the text is consumed.
 */
function fillPages(
  paragraphs: string[],
  breaker: LineBreaker,
  geom: BodyGeometry,
  fontSizePx: number,
  fontFamily: string,
  maxPages: number,
  balance: boolean,
): FillResult {
  const columnWidth = computeColumnWidth(geom)
  const { columnCount } = geom
  const allLines = breakAllLines(paragraphs, breaker, columnWidth, fontSizePx, fontFamily)

  const pages: FlowPage[] = []
  let cursor = 0
  let pageIdx = 0

  // Always emit at least one (possibly empty) page so the renderer has a body region.
  do {
    const capacities =
      pageIdx === 0
        ? baseCapacities(geom, fontSizePx)
        : new Array<number>(columnCount).fill(continuationMaxLines(geom, fontSizePx))
    const capacity = capacities.reduce((a, b) => a + b, 0)
    const chunk = allLines.slice(cursor, cursor + capacity)
    pages.push(distributeIntoColumns(chunk, capacities, balance))
    cursor += chunk.length
    pageIdx++
  } while (cursor < allLines.length && pageIdx < maxPages)

  return { pages, exhausted: cursor >= allLines.length }
}

/**
 * Flow an article body into pages, honoring the overflow strategy.
 *
 * - `continue`: lay out at `baseFontSize`, spilling onto as many pages as
 *   needed. `overflowed` is true when more than one page results.
 * - `shrink`: binary-search the largest font size in `[minFontSize, maxFontSize]`
 *   that fits the whole article on one page. If even `minFontSize` overflows,
 *   render at `minFontSize`, drop the remainder, and set `clipped`.
 * - `grow`: keep `baseFontSize` and instead expand the page-1 body region
 *   vertically until every line fits — the sheet gets taller than A3 and the
 *   renderer/export follow `requiredRegionHeightPx`.
 */
export function flowArticle(
  body: string,
  breaker: LineBreaker,
  geom: BodyGeometry,
  config: {
    overflowMode: 'continue' | 'shrink' | 'grow'
    baseFontSize: number
    minFontSize: number
    maxFontSize: number
    /**
     * When true (default), a page that is not full splits its lines evenly
     * across the columns (8+7 instead of 10+5) — the even-split look of the
     * original prototype. Full pages are unaffected.
     */
    balanceColumns?: boolean
  },
  fontFamily: string,
): FlowResult {
  const paragraphs = splitParagraphs(body)
  const columnWidthPx = computeColumnWidth(geom)
  const balance = config.balanceColumns ?? true

  const finalize = (
    pages: FlowPage[],
    fontSizePx: number,
    overflowed: boolean,
    clipped: boolean,
    requiredRegionHeightPx = geom.regionHeight,
  ): FlowResult => {
    const lineHeightPx = lineHeightFor(geom, fontSizePx)
    const maxLinesPerColumn = baseMaxLines(geom, fontSizePx)
    return {
      pages,
      fontSizePx,
      lineHeightPx,
      columnWidthPx,
      maxLinesPerColumn,
      requiredRegionHeightPx,
      overflowed,
      clipped,
    }
  }

  if (config.overflowMode === 'continue') {
    const { pages } = fillPages(paragraphs, breaker, geom, config.baseFontSize, fontFamily, Number.POSITIVE_INFINITY, balance)
    return finalize(pages, config.baseFontSize, pages.length > 1, false)
  }

  if (config.overflowMode === 'grow') {
    // Lay out at the base size; if one page isn't enough, raise the region
    // height to exactly what the longest column (text + reserved image space)
    // needs and re-flow with the taller single page.
    const lineHeight = lineHeightFor(geom, config.baseFontSize)
    const columnWidth = computeColumnWidth(geom)
    const allLines = breakAllLines(paragraphs, breaker, columnWidth, config.baseFontSize, fontFamily)
    const reserved = geom.baseReservedHeights ?? []

    // Smallest region height H such that the per-column line capacities sum to
    // allLines.length. Solved directly: each column contributes
    // floor((H - reserved[i]) / lineHeight) lines; grow H until the sum fits.
    let regionHeight = geom.regionHeight
    const capacityAt = (h: number): number => {
      let total = 0
      for (let i = 0; i < geom.columnCount; i++) {
        total += Math.max(0, Math.floor((h - (reserved[i] ?? 0)) / lineHeight))
      }
      return total
    }
    while (capacityAt(regionHeight) < allLines.length) {
      regionHeight += lineHeight
    }

    const grownGeom: BodyGeometry = { ...geom, regionHeight }
    const { pages } = fillPages(paragraphs, breaker, grownGeom, config.baseFontSize, fontFamily, 1, balance)
    return finalize(pages, config.baseFontSize, false, false, regionHeight)
  }

  // shrink mode — binary search for the largest single-page fit.
  const lo0 = Math.min(config.minFontSize, config.maxFontSize)
  const hi0 = Math.max(config.minFontSize, config.maxFontSize)
  let lo = lo0
  let hi = hi0
  let bestSize = -1
  let bestPages: FlowPage[] | null = null

  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2)
    const { pages, exhausted } = fillPages(paragraphs, breaker, geom, mid, fontFamily, 1, balance)
    if (exhausted) {
      bestSize = mid
      bestPages = pages
      lo = mid + 1
    } else {
      hi = mid - 1
    }
  }

  if (bestPages !== null && bestSize > 0) {
    return finalize(bestPages, bestSize, false, false)
  }

  // Even the smallest size overflows one page: render at min, drop remainder.
  const { pages } = fillPages(paragraphs, breaker, geom, lo0, fontFamily, 1, balance)
  return finalize(pages, lo0, false, true)
}
