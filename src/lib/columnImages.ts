/**
 * Column-image helpers shared by the renderer (to size the figure block) and
 * the flow geometry (to reserve exactly the same pixels). One source of truth
 * keeps measurement and rendering in lockstep.
 */
import type { ColumnImage } from './types'

/** Vertical px a caption adds under a column image. */
const CAPTION_HEIGHT_PX = 24
/** Gap under the whole image block before text resumes. */
const BLOCK_MARGIN_PX = 4

/** Total height one image block occupies inside its column. */
export function columnImageBlockHeight(ci: ColumnImage): number {
  return ci.heightPx + (ci.caption.length > 0 ? CAPTION_HEIGHT_PX : 0) + BLOCK_MARGIN_PX
}

/**
 * Per-column reserved heights for the flow geometry: index i = total pixels
 * of image blocks sitting at the top of column i on page 1.
 */
export function reservedHeightsFor(columnImages: ColumnImage[], columnCount: number): number[] {
  const reserved = new Array<number>(columnCount).fill(0)
  for (const ci of columnImages) {
    if (ci.column >= 0 && ci.column < columnCount) {
      reserved[ci.column]! += columnImageBlockHeight(ci)
    }
  }
  return reserved
}
