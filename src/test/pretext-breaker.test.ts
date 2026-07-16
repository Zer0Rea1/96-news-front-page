/**
 * Integration tests for the Pretext-backed breaker, running the REAL
 * @chenglou/pretext line-breaking on Node via the @napi-rs/canvas polyfill
 * (see setup-canvas.ts).
 *
 * Notes on fidelity: napi-rs canvas resolves fonts from the OS, so the exact
 * pixel widths differ from a browser with Noto Nastaliq loaded — but the
 * properties tested here (no mid-word breaks for spaced Urdu text, full
 * reassembly of the original text, cursor-handoff behavior) hold for any font
 * the engine measures with, which is exactly Pretext's contract.
 */
import { describe, expect, it } from 'vitest'
import { createPretextLineBreaker } from '../lib/pretext-breaker'

const FAMILY = 'sans-serif'
const SIZE = 16

/** Urdu sentence with sentence-final punctuation (۔) and commas (،). */
const URDU_TEXT =
  'وزیراعلیٰ پنجاب نے کہا، صوبے بھر میں صحت کی سہولیات بہتر بنائی جائیں گی۔ عوام کو معیاری علاج، مفت ادویات اور عزت ملنی چاہیے۔'

function collectLines(text: string, maxWidth: number): string[] {
  const breaker = createPretextLineBreaker()
  const iter = breaker.layout(text, SIZE, FAMILY)
  const lines: string[] = []
  for (let line = iter.next(maxWidth); line !== null; line = iter.next(maxWidth)) {
    lines.push(line.text)
  }
  return lines
}

describe('createPretextLineBreaker (real Pretext)', () => {
  it('breaks a long Urdu paragraph into multiple lines at a narrow width', () => {
    const lines = collectLines(URDU_TEXT, 180)
    expect(lines.length).toBeGreaterThan(1)
  })

  it('never breaks mid-word: every source word survives intact on some line', () => {
    const lines = collectLines(URDU_TEXT, 180)
    const sourceWords = URDU_TEXT.split(' ')
    const laidOutWords = lines.flatMap(line => line.split(' ')).filter(w => w.length > 0)
    // Same words, same order — a mid-word break would produce fragments that
    // fail this equality.
    expect(laidOutWords).toEqual(sourceWords)
  })

  it('keeps RTL punctuation (۔ ،) attached to its word, never starting a line', () => {
    const lines = collectLines(URDU_TEXT, 140)
    for (const line of lines) {
      expect(line.startsWith('۔')).toBe(false)
      expect(line.startsWith('،')).toBe(false)
    }
  })

  it('every line fits the requested width', () => {
    const maxWidth = 200
    const breaker = createPretextLineBreaker()
    const iter = breaker.layout(URDU_TEXT, SIZE, FAMILY)
    for (let line = iter.next(maxWidth); line !== null; line = iter.next(maxWidth)) {
      expect(line.width).toBeLessThanOrEqual(maxWidth + 0.5)
    }
  })

  it('a fresh iterator restarts from the paragraph beginning (cursor is per-iterator)', () => {
    const breaker = createPretextLineBreaker()
    const first = breaker.layout(URDU_TEXT, SIZE, FAMILY).next(180)
    const again = breaker.layout(URDU_TEXT, SIZE, FAMILY).next(180)
    expect(first).not.toBeNull()
    expect(again?.text).toBe(first?.text)
  })
})
