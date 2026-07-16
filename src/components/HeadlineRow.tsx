/**
 * HeadlineRow — region 4: photo box on one side, headline on the other
 * (line 1 plain, line 2 white-on-black). With no photo the row renders plain:
 * no placeholder box, headline text takes the full width.
 */
import type { IssueContent } from '../lib/types'
import {  BylineBar } from './Regions'
import '../page.css'
export function HeadlineRow({ issue }: { issue: IssueContent }) {
  const hasPhoto = issue.photo !== null
  return (
    <div className={`headline-row${hasPhoto ? '' : ' no-photo'}`}>
      {hasPhoto && (
        <div className="photo-box">
          <img src={issue.photo!.dataUrl} alt="خبر کی تصویر" />
          <BylineBar text={issue.byline} />
        </div>
      )}
      <div className="headline-text">
        <div className="hl-line1" dir="rtl">
          {issue.headlineLine1}
        </div>
        <div className="hl-line2" dir="rtl">
          {issue.headlineLine2}
        </div>
      </div>
    </div>
  )
}
