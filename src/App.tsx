/**
 * App — top-level state and layout: editor form on the left, scaled live
 * preview on the right, export buttons above the preview.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { EditorForm } from './components/EditorForm'
import { FrontPage } from './components/FrontPage'
import { getFont } from './config/fonts'
import { PAGE, contentWidth, bodyRegionHeightBase, bodyRegionHeightContinuation } from './config/page'
import type { BodyGeometry } from './lib/column-flow'
import { reservedHeightsFor } from './lib/columnImages'
import { createDefaultDoc } from './lib/defaults'
import { exportPdf, exportPng } from './lib/export'
import * as storage from './lib/storage'
import type { FrontPageDoc, SavedDraft, SavedTemplate } from './lib/types'
import { useColumnFlow } from './hooks/useColumnFlow'

/** Scale the fixed-size A3 sheet down to fit the preview pane width. */
function PreviewScaler({ children }: { children: React.ReactNode }) {
  const outerRef = useRef<HTMLDivElement | null>(null)
  const [scale, setScale] = useState(0.5)

  useEffect(() => {
    const outer = outerRef.current
    if (outer === null) return
    const observer = new ResizeObserver(entries => {
      const width = entries[0]?.contentRect.width
      if (width !== undefined && width > 0) {
        setScale(Math.min(1, width / PAGE.widthPx))
      }
    })
    observer.observe(outer)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={outerRef} className="preview-scaler-outer">
      <div className="preview-scaler-inner" style={{ transform: `scale(${scale})`, transformOrigin: 'top left' }}>
        {children}
      </div>
    </div>
  )
}

export default function App() {
  const [doc, setDoc] = useState<FrontPageDoc>(createDefaultDoc)
  const [drafts, setDrafts] = useState<SavedDraft[]>(() => storage.listDrafts())
  const [templates, setTemplates] = useState<SavedTemplate[]>(() => storage.listTemplates())
  const [storageError, setStorageError] = useState<string | null>(null)
  const [exporting, setExporting] = useState<'png' | 'pdf' | null>(null)
  const stackRef = useRef<HTMLDivElement | null>(null)

  const font = getFont(doc.fontId)

  const geom = useMemo<BodyGeometry>(
    () => ({
      regionWidth: contentWidth(),
      regionHeight: bodyRegionHeightBase(),
      continuationRegionHeight: bodyRegionHeightContinuation(),
      baseReservedHeights: reservedHeightsFor(doc.issue.columnImages, doc.flow.columnCount),
      columnCount: doc.flow.columnCount,
      columnGap: doc.flow.columnGap,
      lineHeightRatio: doc.flow.lineHeightRatio,
    }),
    [doc.flow.columnCount, doc.flow.columnGap, doc.flow.lineHeightRatio, doc.issue.columnImages],
  )

  const flow = useColumnFlow(doc.issue.body, doc.flow, font.cssFamily, geom)

  const surface = useCallback(<T,>(result: storage.StorageResult<T>): T | null => {
    if (!result.ok) {
      setStorageError(result.error)
      return null
    }
    setStorageError(null)
    return result.value
  }, [])

  const handleExport = useCallback(
    async (kind: 'png' | 'pdf') => {
      const stack = stackRef.current
      if (stack === null || exporting !== null) return
      setExporting(kind)
      try {
        const basename = `96news-${doc.issue.isoDate}`
        if (kind === 'png') await exportPng(stack, basename)
        else await exportPdf(stack, basename)
      } finally {
        setExporting(null)
      }
    },
    [doc.issue.isoDate, exporting],
  )

  return (
    <div className="app-shell">
      <aside className="editor-pane">
        <h1>۹۶ نیوز — فرنٹ پیج جنریٹر</h1>
        <EditorForm
          doc={doc}
          onChange={setDoc}
          drafts={drafts}
          templates={templates}
          storageError={storageError}
          onSaveDraft={name => {
            if (surface(storage.saveDraft(name, doc)) !== null) setDrafts(storage.listDrafts())
          }}
          onLoadDraft={draft =>
            // Older drafts may predate columnImages — normalize on load.
            setDoc({
              ...draft.doc,
              issue: { ...draft.doc.issue, columnImages: draft.doc.issue.columnImages ?? [] },
            })
          }
          onDeleteDraft={id => {
            if (surface(storage.deleteDraft(id)) !== null) setDrafts(storage.listDrafts())
          }}
          onSaveTemplate={name => {
            if (surface(storage.saveTemplate(name, doc.branding)) !== null) setTemplates(storage.listTemplates())
          }}
          onApplyTemplate={template => setDoc({ ...doc, branding: { ...template.branding } })}
          onDeleteTemplate={id => {
            if (surface(storage.deleteTemplate(id)) !== null) setTemplates(storage.listTemplates())
          }}
        />
      </aside>

      <main className="preview-pane">
        <div className="preview-toolbar">
          <button type="button" disabled={exporting !== null} onClick={() => void handleExport('png')}>
            {exporting === 'png' ? '… PNG بن رہی ہے' : 'PNG ایکسپورٹ'}
          </button>
          <button type="button" disabled={exporting !== null} onClick={() => void handleExport('pdf')}>
            {exporting === 'pdf' ? '… PDF بن رہی ہے' : 'PDF ایکسپورٹ (A3)'}
          </button>
          {flow !== null && flow.overflowed && (
            <span className="flow-note">متن {flow.pages.length} صفحات پر جاری ہے</span>
          )}
          {flow !== null && doc.flow.overflowMode === 'shrink' && !flow.clipped && (
            <span className="flow-note">فونٹ سائز: {flow.fontSizePx}px</span>
          )}
        </div>
        <PreviewScaler>
          <FrontPage ref={stackRef} doc={doc} flow={flow} />
        </PreviewScaler>
      </main>
    </div>
  )
}
