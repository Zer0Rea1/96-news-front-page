/**
 * Font registry.
 *
 * The whole app derives its Urdu body/headline typeface from a single active
 * entry here. To swap fonts you change exactly one line — `DEFAULT_FONT_ID`
 * below — or pick a font in the UI (persisted per draft as `doc.fontId`).
 *
 * ## Adding a self-hosted font (e.g. Jameel Noori Nastaleeq)
 *
 * 1. Drop the file into `public/fonts/`, e.g.
 *    `public/fonts/JameelNooriNastaleeq.woff2`.
 * 2. Add a matching `@font-face` block to `src/fonts.css` (there is a
 *    commented-out template there).
 * 3. Add an entry to `FONTS` below whose `cssFamily` matches the `@font-face`
 *    `font-family` name, and set `source: 'local'`.
 * 4. Optionally set `DEFAULT_FONT_ID` to your new id.
 *
 * `cssFamily` is used verbatim in both the CSS `font-family` and the canvas
 * `font` string Pretext measures with, so the two can never drift apart.
 */

export type FontSource = 'google' | 'local'

export type FontDef = {
  id: string
  /** Human-readable label for the font picker. */
  label: string
  /**
   * The CSS font-family value. Used identically for on-screen CSS and for the
   * canvas font string Pretext measures with — keeping measurement and render
   * in lockstep. Include fallbacks after the primary family.
   */
  cssFamily: string
  source: FontSource
  /**
   * A roomy line-height ratio suited to this face. Nastaliq needs generous
   * vertical space because of its steep descending ligatures.
   */
  suggestedLineHeightRatio: number
}

export const FONTS: readonly FontDef[] = [
  {
    id: 'noto-nastaliq',
    label: 'Noto Nastaliq Urdu (Google)',
    cssFamily: '"Noto Nastaliq Urdu", serif',
    source: 'google',
    suggestedLineHeightRatio: 2.0,
  },
  {
    id: 'jameel-noori',
    label: 'Jameel Noori Nastaleeq (self-hosted)',
    // Matches the @font-face family in src/fonts.css. Falls back to Noto so the
    // app still renders if the file has not been added yet.
    cssFamily: '"Jameel Noori Nastaleeq", "Noto Nastaliq Urdu", serif',
    source: 'local',
    suggestedLineHeightRatio: 1.8,
  },
] as const

/** Change this one line to swap the default typeface app-wide. */
export const DEFAULT_FONT_ID = 'noto-nastaliq'

export function getFont(id: string): FontDef {
  const found = FONTS.find(f => f.id === id)
  if (found !== undefined) return found
  const fallback = FONTS.find(f => f.id === DEFAULT_FONT_ID)
  if (fallback !== undefined) return fallback
  // FONTS is a non-empty literal, so index 0 is always present.
  return FONTS[0]!
}

/** Monospace family for the registration number in the contact bar. */
export const MONO_FAMILY = '"Roboto Mono", ui-monospace, monospace'
