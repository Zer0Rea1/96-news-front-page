/**
 * Urdu date formatting for the meta strip.
 *
 * Ported and typed from the original prototype's script.js. All functions are
 * pure so they are trivially testable and safe to call during render. We use
 * the platform `Intl` APIs for the heavy lifting (day name + Hijri calendar)
 * and only hand-roll the Western→Urdu digit mapping.
 */

const URDU_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'] as const

/** Replace ASCII digits 0-9 with Urdu (Eastern Arabic) numerals. */
export function toUrduDigits(input: string): string {
  let out = ''
  for (const ch of input) {
    const code = ch.charCodeAt(0)
    if (code >= 48 && code <= 57) {
      out += URDU_DIGITS[code - 48]
    } else {
      out += ch
    }
  }
  return out
}

/** Parse a yyyy-mm-dd string into a local Date, or null if malformed. */
export function parseIsoDate(iso: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (match === null) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(year, month - 1, day)
  // Guard against overflow like 2026-02-30 rolling into March.
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null
  }
  return date
}

export type FormattedIssueDate = {
  /** Urdu weekday, e.g. "منگل". */
  dayName: string
  /** Gregorian date in Urdu digits, e.g. "۱۴ جولائی ۲۰۲۶". */
  gregorian: string
  /** Hijri date in Urdu digits, e.g. "۲۹ محرم ۱۴۴۸ ہجری". */
  hijri: string
}

const URDU_MONTHS = [
  'جنوری', 'فروری', 'مارچ', 'اپریل', 'مئی', 'جون',
  'جولائی', 'اگست', 'ستمبر', 'اکتوبر', 'نومبر', 'دسمبر',
] as const

/**
 * Format an ISO date for the meta strip. Returns em-dashes for an unparseable
 * date rather than throwing, so a half-typed field never breaks the preview.
 */
export function formatIssueDate(iso: string): FormattedIssueDate {
  const date = parseIsoDate(iso)
  if (date === null) {
    return { dayName: '—', gregorian: '—', hijri: '—' }
  }

  const dayName = new Intl.DateTimeFormat('ur-PK', { weekday: 'long' }).format(date)

  // Gregorian, assembled from parts so we control the Urdu month spelling and
  // digit set explicitly rather than relying on locale digit rendering.
  const monthName = URDU_MONTHS[date.getMonth()] ?? ''
  const gregorian = toUrduDigits(`${date.getDate()} ${monthName} ${date.getFullYear()}`)

  // Hijri via the Umm al-Qura calendar. Intl already returns Urdu digits for
  // the ur-PK locale, but we normalize through toUrduDigits defensively.
  const hijriRaw = new Intl.DateTimeFormat('ur-PK-u-ca-islamic-umalqura', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date)
  const hijri = toUrduDigits(hijriRaw)

  return { dayName, gregorian, hijri }
}
