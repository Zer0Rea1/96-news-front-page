/**
 * useColumnFlow — React glue for the column-flow core.
 *
 * Responsibilities:
 *  - Run {@link flowArticle} with the Pretext breaker whenever the body text,
 *    flow config, or font change.
 *  - Debounce the recompute (~150 ms) so typing in the textarea stays lag-free
 *    even with long articles; everything else in the form updates instantly
 *    because only the body flow is expensive.
 *  - Wait for `document.fonts.ready` (and the specific Urdu face) before the
 *    first measurement, and re-flow once fonts actually load — Pretext measures
 *    via canvas with the same font CSS uses, so measuring before the font
 *    loads would bake fallback-font break points into the layout.
 *
 * Column *width* is fixed by the page geometry (the A3 sheet never resizes; the
 * preview is scaled with a CSS transform), so no ResizeObserver is needed for
 * accuracy — geometry changes only when the config changes, which this hook
 * already reacts to.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { flowArticle, type BodyGeometry, type FlowResult } from '../lib/column-flow'
import { createPretextLineBreaker } from '../lib/pretext-breaker'
import type { FlowConfig } from '../lib/types'

const DEBOUNCE_MS = 150

/** True once the given CSS family has an actually-loaded face. */
function fontIsLoaded(cssFamily: string): boolean {
  try {
    // check() is synchronous; 16px is arbitrary but valid.
    return document.fonts.check(`16px ${cssFamily}`)
  } catch {
    return true // non-browser environments: proceed
  }
}

export function useColumnFlow(
  body: string,
  flow: FlowConfig,
  cssFamily: string,
  geom: BodyGeometry,
): FlowResult | null {
  const breaker = useMemo(() => createPretextLineBreaker(), [])
  const [result, setResult] = useState<FlowResult | null>(null)
  const [fontsReadyTick, setFontsReadyTick] = useState(0)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Re-flow once when the font face finishes loading (first load or font swap).
  useEffect(() => {
    if (fontIsLoaded(cssFamily)) return
    let cancelled = false
    void document.fonts.ready.then(() => {
      if (!cancelled) setFontsReadyTick(t => t + 1)
    })
    return () => {
      cancelled = true
    }
  }, [cssFamily])

  useEffect(() => {
    if (timerRef.current !== null) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => {
      const flowed = flowArticle(
        body,
        breaker,
        geom,
        {
          overflowMode: flow.overflowMode,
          baseFontSize: flow.baseFontSize,
          minFontSize: flow.minFontSize,
          maxFontSize: flow.maxFontSize,
        },
        cssFamily,
      )
      setResult(flowed)
    }, DEBOUNCE_MS)
    return () => {
      if (timerRef.current !== null) clearTimeout(timerRef.current)
    }
  }, [
    body,
    breaker,
    cssFamily,
    fontsReadyTick,
    flow.overflowMode,
    flow.baseFontSize,
    flow.minFontSize,
    flow.maxFontSize,
    geom,
  ])

  return result
}
