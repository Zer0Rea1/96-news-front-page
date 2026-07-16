# 96 News — Front-Page Generator

A Vite + React + TypeScript app for generating a print-ready **A3 front page** of the
Urdu daily *96 News*. An editor fills a form (headline, byline, dates, price, issue
number, article body, photos) and the app renders the full front page — masthead,
meta strip, headline block, and the article body auto-flowed into **justified RTL
columns** — ready to export as PNG or A3 PDF.

## Quick start

```bash
npm install
npm run dev        # dev server
npm run build      # tsc --noEmit && vite build  → dist/
npm run preview    # serve the production build
npm test           # vitest (runs the real Pretext line-breaker on Node)
```

## How the column flow works (Pretext)

Browsers cannot flow text into fixed-height newspaper columns with per-line
control, so line breaking is done manually with
[`@chenglou/pretext`](https://www.npmjs.com/package/@chenglou/pretext):

1. **Measure & break** — `src/lib/pretext-breaker.ts` wraps Pretext's
   `prepareWithSegments` + `layoutNextLine` cursor API. For a given font, size and
   column width it yields lines one at a time, each with its natural width.
   Prepared paragraphs are LRU-cached (512 entries) so re-flows while typing stay
   fast.
2. **Pack** — `src/lib/column-flow.ts` is a pure, breaker-injectable packing core:
   - `breakAllLines` breaks every paragraph into a flat list of tagged lines.
   - Lines are chunked per page (page 1 has less room than continuation pages).
   - `distributeIntoColumns` splits each page's lines across columns. With
     **balanced columns** (default) a water-fill round-robin gives every column an
     even share — like the original `script.js` prototype — while still respecting
     unequal per-column capacities (e.g. a column with an embedded image).
3. **Render** — `src/components/BodyColumns.tsx` renders each line as its own
   `dir="rtl"` div with `text-align: justify; text-align-last: justify`
   (paragraph-final lines get `text-align-last: right`). This is safe because
   Pretext guaranteed the line's natural width fits the column, so the browser
   only *stretches* — it never re-wraps.

Because the packing core takes a `LineBreaker` interface, the unit tests exercise
it with a deterministic fake breaker; a second suite runs the **real** Pretext
breaker on Node via an `OffscreenCanvas` shim backed by `@napi-rs/canvas`
(`src/test/setup-canvas.ts`).

### Overflow modes

| Mode | Behaviour |
|---|---|
| `continue` *(default)* | Extra continuation pages with a «بقیہ» banner; page 1 always reserves the banner height so showing it never shifts the footer. |
| `shrink` | Binary-searches the font size within `[min, max]`; if even `min` doesn't fit, the text is clipped and a warning badge is shown. |
| `grow` | Grows the body region (and the sheet) by whole line-heights until everything fits. PDF export uses a custom page height for grown sheets. |

### Column images

Images can be placed **inside** body columns (`src/lib/columnImages.ts`). The same
`columnImageBlockHeight` function is used by both the flow engine (to reserve
space) and the renderer (to size the figure), so reserved px always equal
rendered px and text flows exactly below the image.

## Page geometry

The page is a **fixed-pixel A3 canvas**: 1123 × 1587 px (A3 @ 96 dpi), defined in
`src/config/page.ts`. Every region has a fixed height (`REGION` constants) that
the CSS in `src/page.css` mirrors exactly — regions use `flex: 0 0 auto`, exact
`height`, and `overflow: hidden`, so nothing can squeeze or overlap the footer.
If you change a `REGION` constant, update the matching CSS rule too.

The on-screen preview is CSS-scaled to fit the panel; exports always render at
full resolution (`html2canvas` at 3× → ~3369 px wide PNG / A3 PDF via `jsPDF`).

## Swapping the fonts

Fonts are declared in `src/fonts.css` and registered in `src/config/fonts.ts`
(family name + line-height ratio). To add a font:

1. Drop the file in `public/fonts/` and add an `@font-face` in `src/fonts.css`.
2. Add an entry to `FONTS` in `src/config/fonts.ts`.
3. It appears in the layout section's font select. The flow hook waits on
   `document.fonts.ready` and re-flows once the font loads, so measurement always
   uses the real font.

## Swapping the masthead

Two options (Branding section of the form):

- **Uploaded image** *(current default)* — `public/masthead-default.jpg` is the
  real 96 News masthead scan; upload any replacement in the form. Pixel-faithful,
  but raster: it won't scale beyond its source resolution.
- **SVG recreation** — clear the masthead image and the app renders a built-in
  vector masthead (`src/components/MastheadBanner.tsx`: seven-segment red "96",
  tower graphic, editor/legal boxes). Infinitely sharp and text-editable, but an
  approximation of the original artwork.

## Persistence

Drafts and branding templates are saved to `localStorage`
(`ninetysix.drafts.v1` / `ninetysix.templates.v1`). This is per-browser,
per-device; quota errors are surfaced in the UI. Export a PDF/PNG for anything
you need to keep permanently.

## Assumptions & known limitations

- **A3 only**, fixed-pixel layout — not responsive print sizing.
- Headline region has a fixed height; extremely long headlines clip rather than
  reflow the page.
- `grow` mode produces sheets taller than A3; the PDF page height grows
  proportionally (297 mm wide, custom height).
- Continuation pages repeat the contact bar, meta strip and footer but not the
  masthead or headline block.
- Balanced columns are on by default; sequential fill is available in the code
  (`balanceColumns: false`) but not exposed in the UI.
- All numerals shown on the page are converted to Urdu digits; Hijri dates come
  from `Intl.DateTimeFormat` with the `islamic-umalqura` calendar.
