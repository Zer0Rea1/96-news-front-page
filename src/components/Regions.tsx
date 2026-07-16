/**
 * Small single-purpose page regions: contact bar (1), meta strip (3),
 * byline bar (5), footer (7). Kept together because each is a few lines of
 * markup driven directly by the doc model.
 */
import { formatIssueDate, toUrduDigits } from '../lib/dateUtils'
import type { BrandingSettings, IssueContent } from '../lib/types'

/** Region 1: black bar with registration number + WhatsApp contact. */
export function ContactBar({ branding }: { branding: BrandingSettings }) {
  return (
    <div className="contact-bar">
      <div className="reg">
        <span className="reg-label">REG NO.</span>
        {branding.registrationNumber}
      </div>
      <div className="whatsapp">
        <div className="wa-label">واٹس ایپ نمبر</div>
        <div className="wa-number">{branding.whatsappNumber}</div>
      </div>
    </div>
  )
}

/** Region 3: bordered strip with page no, dates, price, issue no. */
export function MetaStrip({ issue }: { issue: IssueContent }) {
  const date = formatIssueDate(issue.isoDate)
  return (
    <div className="meta-strip">
      <div className="meta-cell meta-right">صفحہ {toUrduDigits(issue.pageNumber)}</div>
      <div className="meta-cell meta-center">
        <span className="meta-day">{date.dayName}</span>
        {' — '}
        {date.gregorian}
        {' — '}
        {date.hijri}
      </div>
      <div className="meta-cell meta-left">
        قیمت {toUrduDigits(issue.price)} روپے • شمارہ {toUrduDigits(issue.issueNumber)}
      </div>
    </div>
  )
}

/** Region 5: full-width black reporter/byline bar. */
export function BylineBar({ text }: { text: string }) {
  return <div className="byline-bar">{text}</div>
}

/** Region 7: black centered footer contact bar. */
export function FooterBar({ text }: { text: string }) {
  return <div className="footer-bar">{text}</div>
}
