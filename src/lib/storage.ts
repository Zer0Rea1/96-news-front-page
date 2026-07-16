/**
 * Persistence layer (localStorage).
 *
 * Two independent collections are stored, which is the key ergonomic win for a
 * daily paper:
 *
 *   - **Drafts** ({@link SavedDraft}) — a full {@link FrontPageDoc}: branding +
 *     issue + flow config. This is "yesterday's whole front page".
 *   - **Templates** ({@link SavedTemplate}) — just the {@link BrandingSettings}
 *     (reg number, editor, legal advisor, contacts, masthead art). An editor
 *     applies a template to a fresh issue so the static branding is filled in
 *     without retyping.
 *
 * localStorage was chosen for simplicity (see README "Assumptions"). Photos are
 * embedded as data URLs, so a handful of image-heavy drafts can approach the
 * ~5 MB quota; writes therefore fail soft and surface a typed error the UI can
 * show, and IndexedDB is called out in the README as the upgrade path.
 */
import type { FrontPageDoc, SavedDraft, SavedTemplate, BrandingSettings } from './types'

const DRAFTS_KEY = 'ninetysix.drafts.v1'
const TEMPLATES_KEY = 'ninetysix.templates.v1'

export type StorageOk<T> = { ok: true; value: T }
export type StorageErr = { ok: false; error: string }
export type StorageResult<T> = StorageOk<T> | StorageErr

function ok<T>(value: T): StorageOk<T> {
  return { ok: true, value }
}
function err(error: string): StorageErr {
  return { ok: false, error }
}

/** A monotonic-ish id without external deps. Not cryptographic. */
export function makeId(): string {
  const rand = Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0')
  return `${Date.now().toString(36)}-${rand}`
}

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) return null
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

function writeJson(key: string, value: unknown): StorageResult<void> {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return ok(undefined)
  } catch (e) {
    const message =
      e instanceof DOMException && (e.name === 'QuotaExceededError' || e.code === 22)
        ? 'Storage is full. Delete an old draft or remove a photo, then try again.'
        : 'Could not save to local storage.'
    return err(message)
  }
}

/* ------------------------------- Drafts -------------------------------- */

export function listDrafts(): SavedDraft[] {
  const drafts = readJson<SavedDraft[]>(DRAFTS_KEY) ?? []
  return [...drafts].sort((a, b) => b.updatedAt - a.updatedAt)
}

export function saveDraft(name: string, doc: FrontPageDoc, existingId?: string): StorageResult<SavedDraft> {
  const drafts = listDrafts()
  const id = existingId ?? makeId()
  const draft: SavedDraft = { id, name, updatedAt: Date.now(), doc }
  const next = drafts.filter(d => d.id !== id)
  next.push(draft)
  const result = writeJson(DRAFTS_KEY, next)
  return result.ok ? ok(draft) : result
}

export function deleteDraft(id: string): StorageResult<void> {
  const next = listDrafts().filter(d => d.id !== id)
  return writeJson(DRAFTS_KEY, next)
}

/* ------------------------------ Templates ------------------------------ */

export function listTemplates(): SavedTemplate[] {
  const templates = readJson<SavedTemplate[]>(TEMPLATES_KEY) ?? []
  return [...templates].sort((a, b) => b.updatedAt - a.updatedAt)
}

export function saveTemplate(name: string, branding: BrandingSettings, existingId?: string): StorageResult<SavedTemplate> {
  const templates = listTemplates()
  const id = existingId ?? makeId()
  const template: SavedTemplate = { id, name, updatedAt: Date.now(), branding }
  const next = templates.filter(t => t.id !== id)
  next.push(template)
  const result = writeJson(TEMPLATES_KEY, next)
  return result.ok ? ok(template) : result
}

export function deleteTemplate(id: string): StorageResult<void> {
  const next = listTemplates().filter(t => t.id !== id)
  return writeJson(TEMPLATES_KEY, next)
}
