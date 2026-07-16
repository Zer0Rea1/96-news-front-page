/**
 * Domain types shared across the front-page generator.
 *
 * These describe the editable content of a front page, the static branding that
 * an editor reuses day to day, and the geometry / config that drives the
 * Pretext-powered column flow. Keeping them in one place lets the form, the
 * page renderer, the storage layer and the column-flow core agree on shapes
 * without importing React or Pretext.
 */

/** A single image asset. Usually a data URL from an upload so drafts are
 * self-contained; may also be an app-relative URL for bundled assets. */
export type ImageAsset = {
  /** `data:image/...;base64,...` or an app-relative path like `/masthead-default.jpg`. */
  dataUrl: string
  /** Original filename, kept for display only. */
  name: string
}

/**
 * Static branding fields. These change rarely (registration number, editor
 * name, legal advisor, contact numbers, masthead art) and are what an editor
 * wants to carry over from yesterday's issue without retyping. Persisted
 * separately from {@link IssueContent} — see src/lib/storage.ts.
 */
export type BrandingSettings = {
  /** Registration number shown in the black contact bar (monospace, left). */
  registrationNumber: string
  /** WhatsApp number shown large + bold under the "واٹس ایپ نمبر" label. */
  whatsappNumber: string
  /** English masthead wordmark, e.g. "DAILY 96 NEWS LAHORE". */
  mastheadEnglish: string
  /** "روزنامہ" line — usually the paper's Urdu name / descriptor. */
  mastheadUrdu: string
  /** Editor name printed beside "روزنامہ". */
  editorName: string
  /** Small white legal-advisor box on the right of the masthead. */
  legalAdvisor: string
  /** Footer contact bar text (black, centered, bold). */
  footerContact: string
  /**
   * Optional uploaded masthead image. When present it overrides the built-in
   * SVG masthead recreation (see MastheadBanner). Lets an editor paste an
   * exact scan of the paper's masthead instead of relying on the CSS/SVG art.
   */
  mastheadImage: ImageAsset | null
}

/** An image placed inside a body column (page 1); text flows below it. */
export type ColumnImage = {
  id: string
  image: ImageAsset
  /** 0-based column index. Column 0 renders on the right in RTL order. */
  column: number
  /** Rendered height inside the column, in px. */
  heightPx: number
  /** Optional caption printed under the image. */
  caption: string
}

/**
 * Per-issue, per-day content. This is what changes every edition: the date,
 * issue/page numbers, price, the lead photo, headline, byline and article body.
 */
export type IssueContent = {
  /** Page number in the meta strip (e.g. "13"). Stored as string to allow Urdu digits. */
  pageNumber: string
  /** Issue / volume number in the meta strip. */
  issueNumber: string
  /** Cover price in the meta strip. */
  price: string
  /**
   * ISO date (yyyy-mm-dd) the issue is dated. Day name + Gregorian + Hijri are
   * derived from this at render time (see src/lib/dateUtils.ts).
   */
  isoDate: string
  /** Lead photo in the headline row. When null the headline takes the full width. */
  photo: ImageAsset | null
  /** Headline line 1 (plain). */
  headlineLine1: string
  /** Headline line 2 (rendered white-on-black bar). */
  headlineLine2: string
  /** Reporter / byline label shown on the full-width black bar. */
  byline: string
  /** The Urdu article body. Blank lines separate paragraphs. */
  body: string
  /** News pictures embedded at the top of body columns; text flows below them. */
  columnImages: ColumnImage[]
}

/** Overflow strategy when the body text does not fit the base page's columns. */
export type OverflowMode =
  /** Spawn additional full pages ("continued on page N"). Closest to real print. */
  | 'continue'
  /** Shrink the body font within [minFontSize, maxFontSize] to fit one page. */
  | 'shrink'
  /** Grow the article region (and the sheet) vertically until everything fits one page. */
  | 'grow'

/** Configuration for how the body flows and what happens on overflow. */
export type FlowConfig = {
  overflowMode: OverflowMode
  /** Body font size (px) at which flow starts. Also the max for shrink mode. */
  baseFontSize: number
  /** Lower bound for shrink mode (px). Ignored in continue mode. */
  minFontSize: number
  /** Upper bound for shrink mode (px). Defaults to baseFontSize. */
  maxFontSize: number
  /** Ratio of line-height to font-size (e.g. 1.9 for roomy Nastaliq). */
  lineHeightRatio: number
  /** Number of body columns on a page. The 96 News template is 2. */
  columnCount: number
  /** Gap between columns, in px. */
  columnGap: number
}

/** Everything needed to render + persist one front page. */
export type FrontPageDoc = {
  branding: BrandingSettings
  issue: IssueContent
  flow: FlowConfig
  /** Active font id (see src/config/fonts.ts). */
  fontId: string
}

/** A named, saved draft in localStorage. */
export type SavedDraft = {
  id: string
  name: string
  /** ms epoch; stored so we can sort drafts by recency. */
  updatedAt: number
  doc: FrontPageDoc
}

/** A saved reusable branding template (masthead settings only). */
export type SavedTemplate = {
  id: string
  name: string
  updatedAt: number
  branding: BrandingSettings
}
