/**
 * EditorForm — every editable field of the front page, grouped into:
 * issue content (changes daily), branding (rarely changes), layout/overflow
 * config, and draft/template management.
 *
 * All inputs write straight into App state (instant), so the preview's static
 * regions update on every keystroke; only the Pretext body re-flow is
 * debounced (see useColumnFlow).
 */
import { useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { FONTS } from '../config/fonts'
import { makeId } from '../lib/storage'
import { toUrduDigits } from '../lib/dateUtils'
import type {
  BrandingSettings,
  ColumnImage,
  FlowConfig,
  FrontPageDoc,
  ImageAsset,
  IssueContent,
  OverflowMode,
  SavedDraft,
  SavedTemplate,
} from '../lib/types'

type Props = {
  doc: FrontPageDoc
  onChange: (doc: FrontPageDoc) => void
  drafts: SavedDraft[]
  templates: SavedTemplate[]
  onSaveDraft: (name: string) => void
  onLoadDraft: (draft: SavedDraft) => void
  onDeleteDraft: (id: string) => void
  onSaveTemplate: (name: string) => void
  onApplyTemplate: (template: SavedTemplate) => void
  onDeleteTemplate: (id: string) => void
  storageError: string | null
}

/** Read a chosen file as a data URL. */
function readFileAsAsset(file: File): Promise<ImageAsset> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve({ dataUrl: String(reader.result), name: file.name })
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`))
    reader.readAsDataURL(file)
  })
}

function Field({ label, children, rtl = false }: { label: string; children: React.ReactNode; rtl?: boolean }) {
  return (
    <label className={`field${rtl ? ' field-rtl' : ''}`}>
      <span className="field-label">{label}</span>
      {children}
    </label>
  )
}

function ImagePicker({
  label,
  asset,
  onPick,
  onClear,
}: {
  label: string
  asset: ImageAsset | null
  onPick: (asset: ImageAsset) => void
  onClear: () => void
}) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const handle = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file === undefined) return
    void readFileAsAsset(file).then(onPick)
  }
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <div className="image-picker">
        <input ref={inputRef} type="file" accept="image/*" onChange={handle} />
        {asset !== null && (
          <button
            type="button"
            onClick={() => {
              onClear()
              if (inputRef.current !== null) inputRef.current.value = ''
            }}
          >
            ہٹائیں ({asset.name})
          </button>
        )}
      </div>
    </div>
  )
}

/**
 * Manage the pictures embedded inside body columns. Each picture carries its
 * own column choice (column ۱ renders on the RIGHT — RTL reading order),
 * height, and optional caption; the flow core reserves the space so text
 * wraps below the image.
 */
function ColumnImagesEditor({
  images,
  columnCount,
  onChange,
}: {
  images: ColumnImage[]
  columnCount: number
  onChange: (images: ColumnImage[]) => void
}) {
  const inputRef = useRef<HTMLInputElement | null>(null)

  const add = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file === undefined) return
    void readFileAsAsset(file).then(image => {
      onChange([...images, { id: makeId(), image, column: 0, heightPx: 160, caption: '' }])
      if (inputRef.current !== null) inputRef.current.value = ''
    })
  }

  const patch = (id: string, p: Partial<ColumnImage>) =>
    onChange(images.map(ci => (ci.id === id ? { ...ci, ...p } : ci)))

  return (
    <div className="field">
      <span className="field-label">کالم کے اندر تصاویر (متن تصویر کے نیچے چلے گا)</span>
      <input ref={inputRef} type="file" accept="image/*" onChange={add} />
      {images.map(ci => (
        <div key={ci.id} className="column-image-row">
          <img src={ci.image.dataUrl} alt="" className="col-img-thumb" />
          <select
            value={Math.min(ci.column, columnCount - 1)}
            onChange={e => patch(ci.id, { column: Number(e.target.value) })}
            title="کالم"
          >
            {Array.from({ length: columnCount }, (_, i) => (
              <option key={i} value={i}>
                کالم {toUrduDigits(String(i + 1))}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={60}
            max={600}
            value={ci.heightPx}
            onChange={e => patch(ci.id, { heightPx: Number(e.target.value) || ci.heightPx })}
            title="اونچائی (px)"
          />
          <input
            dir="rtl"
            placeholder="کیپشن (اختیاری)"
            value={ci.caption}
            onChange={e => patch(ci.id, { caption: e.target.value })}
          />
          <button type="button" className="delete" onClick={() => onChange(images.filter(x => x.id !== ci.id))}>
            ✕
          </button>
        </div>
      ))}
    </div>
  )
}

export function EditorForm(props: Props) {
  const { doc, onChange } = props
  const [draftName, setDraftName] = useState('')
  const [templateName, setTemplateName] = useState('')

  const setIssue = (patch: Partial<IssueContent>) => onChange({ ...doc, issue: { ...doc.issue, ...patch } })
  const setBranding = (patch: Partial<BrandingSettings>) =>
    onChange({ ...doc, branding: { ...doc.branding, ...patch } })
  const setFlow = (patch: Partial<FlowConfig>) => onChange({ ...doc, flow: { ...doc.flow, ...patch } })

  return (
    <div className="editor-form">
      {props.storageError !== null && <div className="storage-error">{props.storageError}</div>}

      <details open>
        <summary>آج کی خبر — Issue content</summary>

        <Field label="سرخی (پہلی سطر)" rtl>
          <input dir="rtl" value={doc.issue.headlineLine1} onChange={e => setIssue({ headlineLine1: e.target.value })} />
        </Field>
        <Field label="سرخی (دوسری سطر — سیاہ پٹی)" rtl>
          <input dir="rtl" value={doc.issue.headlineLine2} onChange={e => setIssue({ headlineLine2: e.target.value })} />
        </Field>
        <Field label="رپورٹر / بائی لائن" rtl>
          <input dir="rtl" value={doc.issue.byline} onChange={e => setIssue({ byline: e.target.value })} />
        </Field>
        <Field label="خبر کا متن (ہر سطر = نیا پیراگراف)" rtl>
          <textarea
            dir="rtl"
            rows={18}
            value={doc.issue.body}
            onChange={e => setIssue({ body: e.target.value })}
          />
        </Field>
        <ImagePicker
          label="خبر کی تصویر (اختیاری — نہ ہو تو سرخی پوری چوڑائی لے گی)"
          asset={doc.issue.photo}
          onPick={photo => setIssue({ photo })}
          onClear={() => setIssue({ photo: null })}
        />

        <ColumnImagesEditor
          images={doc.issue.columnImages}
          columnCount={doc.flow.columnCount}
          onChange={columnImages => setIssue({ columnImages })}
        />
        <div className="field-row">
          <Field label="تاریخ">
            <input type="date" value={doc.issue.isoDate} onChange={e => setIssue({ isoDate: e.target.value })} />
          </Field>
          <Field label="صفحہ نمبر">
            <input value={doc.issue.pageNumber} onChange={e => setIssue({ pageNumber: e.target.value })} />
          </Field>
          <Field label="شمارہ">
            <input value={doc.issue.issueNumber} onChange={e => setIssue({ issueNumber: e.target.value })} />
          </Field>
          <Field label="قیمت (روپے)">
            <input value={doc.issue.price} onChange={e => setIssue({ price: e.target.value })} />
          </Field>
        </div>
      </details>

      <details>
        <summary>مستقل شناخت — Branding / masthead</summary>

        <Field label="رجسٹریشن نمبر">
          <input value={doc.branding.registrationNumber} onChange={e => setBranding({ registrationNumber: e.target.value })} />
        </Field>
        <Field label="واٹس ایپ نمبر">
          <input value={doc.branding.whatsappNumber} onChange={e => setBranding({ whatsappNumber: e.target.value })} />
        </Field>
        <Field label="English wordmark">
          <input value={doc.branding.mastheadEnglish} onChange={e => setBranding({ mastheadEnglish: e.target.value })} />
        </Field>
        <Field label="روزنامہ سطر" rtl>
          <input dir="rtl" value={doc.branding.mastheadUrdu} onChange={e => setBranding({ mastheadUrdu: e.target.value })} />
        </Field>
        <Field label="مدیر" rtl>
          <input dir="rtl" value={doc.branding.editorName} onChange={e => setBranding({ editorName: e.target.value })} />
        </Field>
        <Field label="قانونی مشیر" rtl>
          <input dir="rtl" value={doc.branding.legalAdvisor} onChange={e => setBranding({ legalAdvisor: e.target.value })} />
        </Field>
        <Field label="فوٹر رابطہ" rtl>
          <input dir="rtl" value={doc.branding.footerContact} onChange={e => setBranding({ footerContact: e.target.value })} />
        </Field>
        <ImagePicker
          label="ماسٹ ہیڈ تصویر (خالی چھوڑیں تو SVG ماسٹ ہیڈ استعمال ہوگا)"
          asset={doc.branding.mastheadImage}
          onPick={mastheadImage => setBranding({ mastheadImage })}
          onClear={() => setBranding({ mastheadImage: null })}
        />
      </details>

      <details>
        <summary>ترتیب — Layout &amp; overflow</summary>

        <Field label="اوور فلو رویہ">
          <select
            value={doc.flow.overflowMode}
            onChange={e => setFlow({ overflowMode: e.target.value as OverflowMode })}
          >
            <option value="continue">اضافی صفحہ پر جاری رکھیں (اخباری انداز)</option>
            <option value="shrink">فونٹ چھوٹا کر کے ایک صفحہ میں سمائیں</option>
            <option value="grow">صفحہ لمبا کر کے سارا متن سمائیں</option>
          </select>
        </Field>
        <div className="field-row">
          <Field label="بنیادی فونٹ سائز (px)">
            <input
              type="number"
              min={10}
              max={28}
              value={doc.flow.baseFontSize}
              onChange={e => setFlow({ baseFontSize: Number(e.target.value) || doc.flow.baseFontSize })}
            />
          </Field>
          <Field label="کم از کم (shrink)">
            <input
              type="number"
              min={8}
              max={28}
              value={doc.flow.minFontSize}
              onChange={e => setFlow({ minFontSize: Number(e.target.value) || doc.flow.minFontSize })}
            />
          </Field>
          <Field label="زیادہ سے زیادہ (shrink)">
            <input
              type="number"
              min={10}
              max={32}
              value={doc.flow.maxFontSize}
              onChange={e => setFlow({ maxFontSize: Number(e.target.value) || doc.flow.maxFontSize })}
            />
          </Field>
        </div>
        <div className="field-row">
          <Field label="کالموں کی تعداد">
            <select
              value={doc.flow.columnCount}
              onChange={e => setFlow({ columnCount: Number(e.target.value) })}
            >
              {[1, 2, 3, 4, 5].map(n => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </Field>
          <Field label="کالم گیپ (px)">
            <input
              type="number"
              min={8}
              max={64}
              value={doc.flow.columnGap}
              onChange={e => setFlow({ columnGap: Number(e.target.value) || doc.flow.columnGap })}
            />
          </Field>
        </div>
        <Field label="فونٹ">
          <select value={doc.fontId} onChange={e => onChange({ ...doc, fontId: e.target.value })}>
            {FONTS.map(f => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
        </Field>
      </details>

      <details>
        <summary>ڈرافٹس — Drafts &amp; templates</summary>

        <div className="save-row">
          <input
            placeholder="ڈرافٹ کا نام"
            value={draftName}
            onChange={e => setDraftName(e.target.value)}
          />
          <button
            type="button"
            disabled={draftName.trim().length === 0}
            onClick={() => {
              props.onSaveDraft(draftName.trim())
              setDraftName('')
            }}
          >
            ڈرافٹ محفوظ کریں
          </button>
        </div>
        <ul className="saved-list">
          {props.drafts.map(d => (
            <li key={d.id}>
              <button type="button" className="load" onClick={() => props.onLoadDraft(d)}>
                {d.name}
              </button>
              <span className="stamp">{new Date(d.updatedAt).toLocaleDateString()}</span>
              <button type="button" className="delete" onClick={() => props.onDeleteDraft(d.id)}>
                ✕
              </button>
            </li>
          ))}
          {props.drafts.length === 0 && <li className="empty">کوئی محفوظ ڈرافٹ نہیں</li>}
        </ul>

        <div className="save-row">
          <input
            placeholder="ٹیمپلیٹ کا نام (صرف branding)"
            value={templateName}
            onChange={e => setTemplateName(e.target.value)}
          />
          <button
            type="button"
            disabled={templateName.trim().length === 0}
            onClick={() => {
              props.onSaveTemplate(templateName.trim())
              setTemplateName('')
            }}
          >
            ماسٹ ہیڈ ٹیمپلیٹ محفوظ کریں
          </button>
        </div>
        <ul className="saved-list">
          {props.templates.map(t => (
            <li key={t.id}>
              <button type="button" className="load" onClick={() => props.onApplyTemplate(t)}>
                {t.name}
              </button>
              <span className="stamp">{new Date(t.updatedAt).toLocaleDateString()}</span>
              <button type="button" className="delete" onClick={() => props.onDeleteTemplate(t.id)}>
                ✕
              </button>
            </li>
          ))}
          {props.templates.length === 0 && <li className="empty">کوئی ٹیمپلیٹ نہیں</li>}
        </ul>
      </details>
    </div>
  )
}
