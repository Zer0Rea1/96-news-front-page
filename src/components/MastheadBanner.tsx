/**
 * Masthead banner — region 2 of the front page.
 *
 * Two modes:
 *  - **SVG/CSS recreation** (default): blue gradient banner, italic English
 *    wordmark, Lahore/Islamabad tower SVG, "روزنامہ" + editor, a
 *    seven-segment-style red "96", "نیوز", and the white legal-advisor box.
 *    Resolution-independent (stays crisp at print scale), themeable, and needs
 *    no asset pipeline.
 *  - **Uploaded image override**: when `branding.mastheadImage` is set, the
 *    banner renders that single image instead — pixel-faithful to the paper's
 *    real masthead scan. The tradeoff is documented in the README.
 */
import type { BrandingSettings } from '../lib/types'

/** Minimal skyline: Minar-e-Pakistan-ish tower flanked by low buildings. */
function TowerGraphic() {
  return (
    <svg width="72" height="110" viewBox="0 0 72 110" aria-hidden="true">
      {/* base platform */}
      <rect x="8" y="96" width="56" height="8" fill="#ffffff" opacity="0.9" />
      <rect x="16" y="88" width="40" height="8" fill="#ffffff" opacity="0.75" />
      {/* tower shaft */}
      <path d="M32 88 L34 30 L38 30 L40 88 Z" fill="#ffffff" />
      {/* petals at the base of the shaft */}
      <path d="M26 88 C28 74 32 70 36 68 C40 70 44 74 46 88 Z" fill="#ffffff" opacity="0.85" />
      {/* dome + finial */}
      <circle cx="36" cy="26" r="6" fill="#ffffff" />
      <rect x="35" y="12" width="2" height="10" fill="#ffffff" />
      <circle cx="36" cy="10" r="2.4" fill="#fbbf24" />
      {/* side buildings */}
      <rect x="10" y="70" width="10" height="18" fill="#ffffff" opacity="0.5" />
      <rect x="52" y="66" width="12" height="22" fill="#ffffff" opacity="0.5" />
      <rect x="12" y="74" width="2" height="3" fill="#1e3a8a" />
      <rect x="16" y="74" width="2" height="3" fill="#1e3a8a" />
      <rect x="55" y="70" width="2" height="3" fill="#1e3a8a" />
      <rect x="59" y="70" width="2" height="3" fill="#1e3a8a" />
    </svg>
  )
}

/**
 * Seven-segment style digits for the big red "96". Each digit is drawn from
 * the classic A–G segment set so it reads as a "digital" logo mark.
 */
const SEGMENTS: Record<'9' | '6', readonly string[]> = {
  // segment rects as [x, y, w, h] path strings inside a 46x80 digit box
  '9': [
    'M6 2 H40 V10 H6 Z', // A top
    'M38 4 H46 V38 H38 Z', // B top-right
    'M38 42 H46 V76 H38 Z', // C bottom-right
    'M6 70 H40 V78 H6 Z', // D bottom
    'M0 4 H8 V38 H0 Z', // F top-left
    'M6 36 H40 V44 H6 Z', // G middle
  ],
  '6': [
    'M6 2 H40 V10 H6 Z', // A top
    'M38 42 H46 V76 H38 Z', // C bottom-right
    'M6 70 H40 V78 H6 Z', // D bottom
    'M0 42 H8 V76 H0 Z', // E bottom-left
    'M0 4 H8 V38 H0 Z', // F top-left
    'M6 36 H40 V44 H6 Z', // G middle
  ],
}

function DigitalDigit({ digit }: { digit: '9' | '6' }) {
  return (
    <svg width="46" height="80" viewBox="0 0 46 80" aria-hidden="true">
      {SEGMENTS[digit].map((d, i) => (
        <path key={i} d={d} fill="var(--brand-red, #dc2626)" stroke="#7f1d1d" strokeWidth="1" />
      ))}
    </svg>
  )
}

export function MastheadBanner({ branding }: { branding: BrandingSettings }) {
  if (branding.mastheadImage !== null) {
    return (
      <div className="masthead masthead-image" style={{ minHeight: 190 }}>
        <img src={branding.mastheadImage.dataUrl} alt="Masthead" />
      </div>
    )
  }

  return (
    <div className="masthead">
      <div className="mh-left">
        <div className="mh-english">{branding.mastheadEnglish}</div>
        <div className="mh-urdu">{branding.mastheadUrdu}</div>
        <div className="mh-editor">{branding.editorName}</div>
      </div>

      <div className="mh-center">
        <TowerGraphic />
        <div className="mh-logo" style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
          <DigitalDigit digit="9" />
          <DigitalDigit digit="6" />
        </div>
        <div className="mh-news-urdu">نیوز</div>
      </div>

      <div className="mh-right">
        <div className="mh-legal">{branding.legalAdvisor}</div>
      </div>
    </div>
  )
}
