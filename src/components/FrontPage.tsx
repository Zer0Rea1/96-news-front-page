/**
 * FrontPage — renders the complete issue as one or more A3 sheets.
 *
 * Page 1 carries all seven regions. Continuation pages (produced when the
 * article overflows in `continue` mode) carry a slim header (contact bar +
 * meta strip + "بقیہ" banner) and the footer, with the body columns getting
 * the extra room — mirroring how real papers run remainder text.
 *
 * The sheets are rendered at their true pixel size; `PreviewScaler` in App.tsx
 * shrinks them visually with a CSS transform so exports stay pixel-exact.
 */
import { forwardRef } from 'react'
import type { FlowResult } from '../lib/column-flow'
import { toUrduDigits } from '../lib/dateUtils'
import type { FrontPageDoc } from '../lib/types'
import { PAGE, bodyRegionHeightBase, bodyRegionHeightContinuation } from '../config/page'
import { getFont } from '../config/fonts'
import { MastheadBanner } from './MastheadBanner'
import { ContactBar, MetaStrip, FooterBar } from './Regions'
import { HeadlineRow } from './HeadlineRow'
import { BodyColumns } from './BodyColumns'

type Props = {
  doc: FrontPageDoc
  flow: FlowResult | null
}

function PageSheet({
  children,
  pageIndex,
  extraHeight = 0,
}: {
  children: React.ReactNode
  pageIndex: number
  /** grow-mode: extra vertical px beyond the A3 base height. */
  extraHeight?: number
}) {
  return (
    <div
      className="page-sheet"
      data-page-index={pageIndex}
      style={{ width: PAGE.widthPx, height: PAGE.heightPx + extraHeight, padding: PAGE.paddingPx }}
    >
      <div className="page-inner">{children}</div>
    </div>
  )
}

export const FrontPage = forwardRef<HTMLDivElement, Props>(function FrontPage({ doc, flow }, ref) {
  const font = getFont(doc.fontId)
  const basePage = flow?.pages[0]
  const contdPages = flow !== null ? flow.pages.slice(1) : []
  // grow mode: the sheet stretches by however much the body region outgrew its slot.
  const baseRegionHeight = flow !== null ? flow.requiredRegionHeightPx : bodyRegionHeightBase()
  const extraHeight = Math.max(0, baseRegionHeight - bodyRegionHeightBase())

  return (
    <div ref={ref} className="front-page-stack" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <PageSheet pageIndex={0} extraHeight={extraHeight}>
        <ContactBar branding={doc.branding} />
        <MastheadBanner branding={doc.branding} />
        <MetaStrip issue={doc.issue} />
        <HeadlineRow issue={doc.issue} />
        {/* <BylineBar text={doc.issue.byline} /> */}
        {flow !== null && basePage !== undefined && (
          <BodyColumns
            page={basePage}
            flow={flow}
            cssFamily={font.cssFamily}
            regionHeight={baseRegionHeight}
            columnGap={doc.flow.columnGap}
            columnImages={doc.issue.columnImages}
          />
        )}
        {flow !== null && flow.overflowed && (
          <div className="contd-banner" style={{ borderBottom: 'none', borderTop: '2px solid #000' }}>
            بقیہ صفحہ {toUrduDigits(String(2))} پر ملاحظہ کریں
          </div>
        )}
        {flow !== null && flow.clipped && (
          <div className="clip-warning">
            متن کم از کم فونٹ سائز پر بھی پورا نہیں آ رہا — کچھ متن حذف ہو گیا ہے۔ اوور فلو موڈ
            &laquo;اضافی صفحہ&raquo; منتخب کریں یا متن کم کریں۔
          </div>
        )}
        <FooterBar text={doc.branding.footerContact} />
      </PageSheet>

      {contdPages.map((page, i) => (
        <PageSheet key={i + 1} pageIndex={i + 1}>
          <ContactBar branding={doc.branding} />
          <MetaStrip issue={doc.issue} />
          <div className="contd-banner">
            بقیہ — صفحہ {toUrduDigits(String(doc.issue.pageNumber))} سے جاری • صفحہ {toUrduDigits(String(i + 2))}
          </div>
          {flow !== null && (
            <BodyColumns
              page={page}
              flow={flow}
              cssFamily={font.cssFamily}
              regionHeight={bodyRegionHeightContinuation()}
              columnGap={doc.flow.columnGap}
              columnImages={[]}
            />
          )}
          <FooterBar text={doc.branding.footerContact} />
        </PageSheet>
      ))}
    </div>
  )
})
