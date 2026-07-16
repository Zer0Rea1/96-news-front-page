/**
 * Unit tests for the pure column-flow packing core.
 *
 * A deterministic fake {@link LineBreaker} stands in for Pretext: it breaks a
 * paragraph into lines of a fixed number of words, scaled by font size, so
 * "bigger font ⇒ fewer chars per line ⇒ more lines" behaves like real text
 * without any canvas. This isolates the logic this module owns: packing lines
 * into columns/pages, the continue-mode page spill, and the shrink-mode binary
 * search. The real Pretext path is covered in pretext-breaker.test.ts.
 */
import { describe, expect, it } from 'vitest'
import {
  computeColumnWidth,
  flowArticle,
  splitParagraphs,
  type BodyGeometry,
  type LineBreaker,
} from '../lib/column-flow'

/**
 * Fake breaker: fits `floor(maxWidth / (fontSize * CHAR_FACTOR))` characters
 * per line, breaking only at spaces (whole words). Deterministic and roughly
 * monotonic in font size, which is all the shrink search requires.
 */
const CHAR_FACTOR = 0.6

function createFakeBreaker(): LineBreaker {
  return {
    layout(paragraphText, fontSizePx) {
      const words = paragraphText.split(' ')
      let index = 0
      return {
        next(maxWidth) {
          if (index >= words.length) return null
          const charsPerLine = Math.max(1, Math.floor(maxWidth / (fontSizePx * CHAR_FACTOR)))
          let text = words[index]!
          index++
          while (index < words.length && text.length + 1 + words[index]!.length <= charsPerLine) {
            text += ` ${words[index]!}`
            index++
          }
          return { text, width: text.length * fontSizePx * CHAR_FACTOR }
        },
      }
    },
  }
}

const GEOM: BodyGeometry = {
  regionWidth: 500,
  regionHeight: 300,
  columnCount: 2,
  columnGap: 20,
  lineHeightRatio: 2,
}

const CONFIG = {
  overflowMode: 'continue' as const,
  baseFontSize: 15, // lineHeight 30 → 10 lines per column, 20 per page
  minFontSize: 10,
  maxFontSize: 15,
}

const words = (n: number) => Array.from({ length: n }, (_, i) => `لفظ${i}`).join(' ')

describe('splitParagraphs', () => {
  it('splits on newlines, trimming and dropping blanks', () => {
    expect(splitParagraphs('پہلا پیراگراف\n\n  دوسرا  \n')).toEqual(['پہلا پیراگراف', 'دوسرا'])
  })

  it('returns [] for empty input', () => {
    expect(splitParagraphs('')).toEqual([])
    expect(splitParagraphs('\n \n')).toEqual([])
  })
})

describe('computeColumnWidth', () => {
  it('divides region width minus gaps, floored', () => {
    // (500 - 20) / 2 = 240
    expect(computeColumnWidth(GEOM)).toBe(240)
  })
})

describe('flowArticle — continue mode', () => {
  it('fits a short text in a single page', () => {
    const result = flowArticle('خبر مختصر ہے', createFakeBreaker(), GEOM, CONFIG, 'Fake')

    expect(result.pages).toHaveLength(1)
    expect(result.overflowed).toBe(false)
    expect(result.clipped).toBe(false)
    const totalLines = result.pages[0]!.columns.reduce((n, c) => n + c.lines.length, 0)
    expect(totalLines).toBeGreaterThan(0)
    expect(result.fontSizePx).toBe(CONFIG.baseFontSize)
  })

  it('balances a partial page evenly across both columns (like the original prototype)', () => {
    // Enough words for several lines but well under one page.
    const result = flowArticle(words(40), createFakeBreaker(), GEOM, CONFIG, 'Fake')

    expect(result.pages).toHaveLength(1)
    const [col1, col2] = result.pages[0]!.columns
    const diff = Math.abs(col1!.lines.length - col2!.lines.length)
    expect(col1!.lines.length).toBeGreaterThan(0)
    expect(col2!.lines.length).toBeGreaterThan(0)
    // Even split: the two columns may differ by at most one line.
    expect(diff).toBeLessThanOrEqual(1)
    // Reading order: column 0 holds the earlier text.
    expect(col1!.lines[0]!.text.startsWith('لفظ0')).toBe(true)
  })

  it('keeps column 1 full and column 2 partial when balancing is off', () => {
    const result = flowArticle(words(40), createFakeBreaker(), GEOM, { ...CONFIG, balanceColumns: false }, 'Fake')

    const [col1, col2] = result.pages[0]!.columns
    expect(col1!.lines).toHaveLength(result.maxLinesPerColumn)
    expect(col2!.lines.length).toBeLessThan(result.maxLinesPerColumn)
  })

  it('spills long text onto continuation pages and flags overflow', () => {
    const result = flowArticle(words(400), createFakeBreaker(), GEOM, CONFIG, 'Fake')

    expect(result.overflowed).toBe(true)
    expect(result.pages.length).toBeGreaterThan(1)
    // Every column before the last must be filled to capacity.
    const maxLines = result.maxLinesPerColumn
    const page0 = result.pages[0]!
    expect(page0.columns[0]!.lines).toHaveLength(maxLines)
    expect(page0.columns[1]!.lines).toHaveLength(maxLines)
  })

  it('gives continuation pages more room when configured', () => {
    const geom: BodyGeometry = { ...GEOM, continuationRegionHeight: 600 }
    const result = flowArticle(words(400), createFakeBreaker(), geom, CONFIG, 'Fake')

    expect(result.overflowed).toBe(true)
    const contd = result.pages[1]!
    // 600 / 30 = 20 lines vs base 10.
    expect(contd.columns[0]!.lines.length).toBeGreaterThan(result.maxLinesPerColumn)
  })

  it('marks paragraph boundaries for the renderer', () => {
    const result = flowArticle('پہلا پیراگراف یہاں\nدوسرا پیراگراف یہاں', createFakeBreaker(), GEOM, CONFIG, 'Fake')

    const lines = result.pages[0]!.columns.flatMap(c => c.lines)
    const ends = lines.filter(l => l.paragraphEnd)
    const starts = lines.filter(l => l.paragraphStart)
    expect(ends).toHaveLength(2)
    expect(starts).toHaveLength(2)
    // The very last placed line closes the second paragraph.
    expect(lines[lines.length - 1]!.paragraphEnd).toBe(true)
  })
})

describe('flowArticle — grow mode', () => {
  const growConfig = { ...CONFIG, overflowMode: 'grow' as const }

  it('keeps the standard region height when text already fits', () => {
    const result = flowArticle('خبر مختصر ہے', createFakeBreaker(), GEOM, growConfig, 'Fake')

    expect(result.pages).toHaveLength(1)
    expect(result.requiredRegionHeightPx).toBe(GEOM.regionHeight)
  })

  it('grows the region instead of adding pages or shrinking the font', () => {
    const body = words(150)
    const atBase = flowArticle(body, createFakeBreaker(), GEOM, CONFIG, 'Fake')
    expect(atBase.pages.length).toBeGreaterThan(1) // sanity: it truly overflows

    const result = flowArticle(body, createFakeBreaker(), GEOM, growConfig, 'Fake')
    expect(result.pages).toHaveLength(1)
    expect(result.fontSizePx).toBe(growConfig.baseFontSize)
    expect(result.overflowed).toBe(false)
    expect(result.clipped).toBe(false)
    expect(result.requiredRegionHeightPx).toBeGreaterThan(GEOM.regionHeight)
    // Nothing dropped: every line landed on the single page.
    const grownLines = result.pages[0]!.columns.reduce((n, c) => n + c.lines.length, 0)
    const baseLines = atBase.pages.flatMap(p => p.columns).reduce((n, c) => n + c.lines.length, 0)
    expect(grownLines).toBe(baseLines)
  })
})

describe('flowArticle — column image reservations', () => {
  it('reduces a reserved column’s share of lines', () => {
    // Reserve 150px at the top of column 0 → 150/30 = 5 fewer lines there.
    const geom: BodyGeometry = { ...GEOM, baseReservedHeights: [150, 0] }
    const body = words(400) // overflows: page-1 columns fill to capacity
    const plain = flowArticle(body, createFakeBreaker(), GEOM, CONFIG, 'Fake')
    const reserved = flowArticle(body, createFakeBreaker(), geom, CONFIG, 'Fake')

    const plainCol0 = plain.pages[0]!.columns[0]!.lines.length
    const reservedCol0 = reserved.pages[0]!.columns[0]!.lines.length
    expect(plainCol0).toBe(10)
    expect(reservedCol0).toBe(5)
    // The unreserved column keeps its full capacity.
    expect(reserved.pages[0]!.columns[1]!.lines).toHaveLength(10)
  })

  it('keeps balanced distribution feasible around unequal capacities', () => {
    // Column 0 can hold only 2 lines; 12 lines must still all be placed.
    const geom: BodyGeometry = { ...GEOM, baseReservedHeights: [240, 0] }
    const result = flowArticle(words(48), createFakeBreaker(), geom, CONFIG, 'Fake')

    const placed = result.pages[0]!.columns.reduce((n, c) => n + c.lines.length, 0)
    const total = result.pages.flatMap(p => p.columns).reduce((n, c) => n + c.lines.length, 0)
    expect(result.pages[0]!.columns[0]!.lines.length).toBeLessThanOrEqual(2)
    expect(total).toBeGreaterThanOrEqual(placed) // nothing silently dropped
  })
})

describe('flowArticle — shrink mode', () => {
  const shrinkConfig = { ...CONFIG, overflowMode: 'shrink' as const }

  it('keeps the max size when text already fits', () => {
    const result = flowArticle('خبر مختصر ہے', createFakeBreaker(), GEOM, shrinkConfig, 'Fake')

    expect(result.fontSizePx).toBe(shrinkConfig.maxFontSize)
    expect(result.pages).toHaveLength(1)
    expect(result.clipped).toBe(false)
  })

  it('shrinks within [min, max] to fit one page', () => {
    // Sized to overflow at 15px but fit by 10px.
    const body = words(150)
    const atBase = flowArticle(body, createFakeBreaker(), GEOM, CONFIG, 'Fake')
    expect(atBase.pages.length).toBeGreaterThan(1) // sanity: it truly overflows

    const result = flowArticle(body, createFakeBreaker(), GEOM, shrinkConfig, 'Fake')
    expect(result.pages).toHaveLength(1)
    expect(result.clipped).toBe(false)
    expect(result.fontSizePx).toBeLessThan(shrinkConfig.maxFontSize)
    expect(result.fontSizePx).toBeGreaterThanOrEqual(shrinkConfig.minFontSize)
  })

  it('picks the LARGEST size that fits', () => {
    const body = words(150)
    const result = flowArticle(body, createFakeBreaker(), GEOM, shrinkConfig, 'Fake')
    // One size up must overflow a single page.
    const oneUp = flowArticle(
      body,
      createFakeBreaker(),
      GEOM,
      { ...CONFIG, baseFontSize: result.fontSizePx + 1 },
      'Fake',
    )
    expect(oneUp.pages.length).toBeGreaterThan(1)
  })

  it('clips at min size when even that overflows', () => {
    const result = flowArticle(words(2000), createFakeBreaker(), GEOM, shrinkConfig, 'Fake')

    expect(result.clipped).toBe(true)
    expect(result.pages).toHaveLength(1)
    expect(result.fontSizePx).toBe(shrinkConfig.minFontSize)
    // The single page is full.
    expect(result.pages[0]!.columns[1]!.lines).toHaveLength(result.maxLinesPerColumn)
  })
})
