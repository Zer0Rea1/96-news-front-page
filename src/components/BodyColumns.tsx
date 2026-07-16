/**
 * BodyColumns — region 6: the Pretext-flowed, justified RTL columns.
 *
 * Receives one {@link FlowPage} (the lines already broken by Pretext for this
 * page) and renders each line as its own `dir="rtl"` block of exactly the
 * column width. Wrap lines get `text-align-last: justify` so the browser
 * stretches inter-word space to both edges; paragraph-final lines stay ragged.
 * Because every line's natural width already fits (Pretext guaranteed it at
 * this exact width/font), justification can only expand spaces — it can never
 * pull a word up — so the breaks shown are exactly the breaks measured.
 *
 * News pictures ({@link ColumnImage}) picked for a column render at its top;
 * the flow core already reserved their height, so the text below never
 * overflows the region.
 */
import type { FlowPage, FlowResult } from '../lib/column-flow'
import type { ColumnImage } from '../lib/types'
import { columnImageBlockHeight } from '../lib/columnImages'

type Props = {
  page: FlowPage
  flow: FlowResult
  cssFamily: string
  regionHeight: number
  columnGap: number
  /** Images for THIS page's columns (page 1 only; continuation pages pass []). */
  columnImages: ColumnImage[]
}

export function BodyColumns({ page, flow, cssFamily, regionHeight, columnGap, columnImages }: Props) {
  return (
    <div
      className="body-region"
      style={{
        height: regionHeight,
        ['--col-gap' as string]: `${columnGap}px`,
        ['--body-font' as string]: cssFamily,
      }}
    >
      {page.columns.map((column, colIdx) => {
        const images = columnImages.filter(ci => ci.column === colIdx)
        return (
          <div key={colIdx} className="body-column" style={{ width: flow.columnWidthPx }}>
            {images.map(ci => (
              <figure key={ci.id} className="column-image" style={{ margin: 0, height: columnImageBlockHeight(ci) }}>
                <img src={ci.image.dataUrl} alt={ci.caption} style={{ height: ci.heightPx }} />
                {ci.caption.length > 0 && <figcaption className="col-img-caption">{ci.caption}</figcaption>}
              </figure>
            ))}
            {column.lines.map((line, lineIdx) => (
              <div
                key={lineIdx}
                dir="rtl"
                className={[
                  'body-line',
                  line.paragraphEnd ? 'ragged' : 'justify',
                  line.paragraphStart ? 'para-start' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                style={{
                  width: flow.columnWidthPx,
                  fontSize: flow.fontSizePx,
                  lineHeight: `${flow.lineHeightPx}px`,
                  height: flow.lineHeightPx,
                }}
              >
                {line.text}
              </div>
            ))}
          </div>
        )
      })}
    </div>
  )
}
