/**
 * Test-only canvas polyfill.
 *
 * Pretext measures text through `OffscreenCanvas` (or a DOM canvas). Neither
 * exists in Node, so tests provide a shim backed by @napi-rs/canvas, whose 2D
 * context implements `measureText` with real font metrics. This lets the
 * Pretext-backed breaker run for real inside plain `vitest` on Node — no
 * browser needed.
 */
import { createCanvas, type Canvas, type SKRSContext2D } from '@napi-rs/canvas'

class OffscreenCanvasShim {
  private readonly canvas: Canvas

  constructor(width: number, height: number) {
    this.canvas = createCanvas(width, height)
  }

  getContext(kind: '2d'): SKRSContext2D {
    return this.canvas.getContext(kind)
  }
}

if (typeof (globalThis as { OffscreenCanvas?: unknown }).OffscreenCanvas === 'undefined') {
  ;(globalThis as { OffscreenCanvas?: unknown }).OffscreenCanvas = OffscreenCanvasShim
}
