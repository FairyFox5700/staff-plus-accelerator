import { z } from 'zod'
import { initialState } from '../data'
import type { AppState } from '../types'

export const STATE_VERSION = 2
export const STATE_KEY = 'staffplus-accelerator:v2'
export const LEGACY_STATE_KEY = 'staffplus-accelerator:v1'
export const QUARANTINE_PREFIX = 'staffplus-accelerator:quarantine:'
export const MAX_QUARANTINED = 3

/** The subset of the Web Storage API the app needs; lets tests and future adapters substitute their own. */
export interface StorageLike {
  readonly length: number
  key(index: number): string | null
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v => {
  const parsed = new Date(`${v}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === v
}, 'must be a real calendar date')
const rating = z.number().min(0).max(5)
const text = (max = 4000) => z.string().max(max)
const unique = <T>(items: T[], key: (item: T) => string) => new Set(items.map(key)).size === items.length

const skillSchema = z.object({
  id: z.string().min(1).max(80), name: text(120), score: rating, target: rating, knowledge: rating, demonstrated: rating, impact: rating, trend: z.number().min(-5).max(5),
})
const resourceProgressSchema = z.object({
  resourceId: z.string().min(1).max(80),
  status: z.enum(['saved', 'in-progress', 'completed', 'dismissed']),
  assessmentScore: z.number().min(0).max(100).optional(),
})
const evaluationSchema = z.object({
  id: z.string().min(1).max(120),
  scenarioId: z.string().min(1).max(80).optional(),
  date: isoDate,
  title: text(200),
  overall: rating,
  summary: text(),
  scores: z.array(z.object({ dimension: text(80), score: z.number().int().min(1).max(5), evidence: text() })).max(12),
})
const achievementSchema = z.object({
  id: z.string().min(1).max(120), type: z.enum(['knowledge', 'demonstration', 'impact']), title: text(200), detail: text(), date: isoDate,
})
const scenarioProgressSchema = z.object({
  scenarioId: z.string().min(1).max(80),
  attempts: z.number().int().min(1).max(10_000),
  firstCompletedOn: isoDate, lastCompletedOn: isoDate, latestScore: rating, bestScore: rating,
})
const reviewItemSchema = z.object({
  scenarioId: z.string().min(1).max(80),
  stage: z.number().int().min(0).max(4),
  dueOn: isoDate,
  lapses: z.number().int().min(0).max(10_000),
  lastReviewedOn: isoDate.optional(),
})

export const appStateSchema = z.object({
  skills: z.array(skillSchema).max(50),
  resourceProgress: z.array(resourceProgressSchema).max(500),
  evaluations: z.array(evaluationSchema).max(2000),
  achievements: z.array(achievementSchema).max(2000),
  scenarioProgress: z.array(scenarioProgressSchema).max(500).refine(v => unique(v, p => p.scenarioId), 'duplicate scenario progress'),
  reviewItems: z.array(reviewItemSchema).max(500).refine(v => unique(v, r => r.scenarioId), 'duplicate review item'),
  conceptScores: z.record(z.string().regex(SLUG).max(80), rating),
  weeklyUsed: z.number().int().min(0).max(90),
  completedExercises: z.number().int().min(0).max(100_000),
})

export type ParseResult = { ok: true; state: AppState } | { ok: false; issues: string[] }

/** Validates untrusted data (parsed JSON, a future remote payload) against the persisted-state schema. */
export function parseState(value: unknown): ParseResult {
  const result = appStateSchema.safeParse(value)
  if (result.success) return { ok: true, state: result.data as AppState }
  return { ok: false, issues: result.error.issues.map(i => `${i.path.join('.') || '(root)'}: ${i.message}`) }
}

export type LoadStatus = 'fresh' | 'loaded' | 'migrated' | 'recovered' | 'unavailable'

export interface LoadResult {
  state: AppState
  status: LoadStatus
  /** Storage key holding the raw payload that failed validation, when one was set aside. */
  quarantineKey?: string
  issues?: string[]
}

type Clock = () => string

function parseJson(raw: string): { ok: true; value: unknown } | { ok: false } {
  try { return { ok: true, value: JSON.parse(raw) } } catch { return { ok: false } }
}

function quarantine(storage: StorageLike, raw: string, sourceKey: string, now: Clock): string | undefined {
  const stamp = now()
  let key = `${QUARANTINE_PREFIX}${stamp}`
  for (let n = 1; storage.getItem(key) !== null; n++) key = `${QUARANTINE_PREFIX}${stamp}-${n}`
  try {
    storage.setItem(key, raw)
  } catch {
    return undefined
  }
  storage.removeItem(sourceKey)
  const kept: string[] = []
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i)
    if (k?.startsWith(QUARANTINE_PREFIX)) kept.push(k)
  }
  kept.sort().slice(0, Math.max(0, kept.length - MAX_QUARANTINED)).forEach(k => storage.removeItem(k))
  return key
}

function recovered(storage: StorageLike, raw: string, sourceKey: string, now: Clock, fallback: AppState, issues: string[]): LoadResult {
  return { state: fallback, status: 'recovered', quarantineKey: quarantine(storage, raw, sourceKey, now), issues }
}

export function serializeState(state: AppState, now: Clock): string {
  return JSON.stringify({ version: STATE_VERSION, savedAt: now(), state })
}

export function saveState(storage: StorageLike, state: AppState, now: Clock): { ok: true } | { ok: false; error: string } {
  const checked = parseState(state)
  if (!checked.ok) return { ok: false, error: `Refusing to save invalid state: ${checked.issues[0]}` }
  try {
    storage.setItem(STATE_KEY, serializeState(checked.state, now))
    return { ok: true }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Storage write failed' }
  }
}

/**
 * Loads progress without ever throwing or rendering unvalidated data. Corrupt or newer-version
 * payloads are copied to a quarantine key (the three most recent are kept) and the seed state is used.
 * Valid v1 data is migrated to v2 and the original v1 entry is left untouched.
 */
export function loadState(storage: StorageLike, now: Clock, fallback: AppState = initialState): LoadResult {
  let raw: string | null
  let legacyRaw: string | null = null
  try {
    raw = storage.getItem(STATE_KEY)
    if (raw === null) legacyRaw = storage.getItem(LEGACY_STATE_KEY)
  } catch {
    return { state: fallback, status: 'unavailable' }
  }

  if (raw !== null) {
    const json = parseJson(raw)
    if (!json.ok) return recovered(storage, raw, STATE_KEY, now, fallback, ['Stored progress is not valid JSON.'])
    const envelope = json.value as { version?: unknown; state?: unknown } | null
    if (typeof envelope !== 'object' || envelope === null || typeof envelope.version !== 'number') {
      return recovered(storage, raw, STATE_KEY, now, fallback, ['Stored progress has no version.'])
    }
    if (envelope.version !== STATE_VERSION) {
      return recovered(storage, raw, STATE_KEY, now, fallback, [`Unsupported storage version ${envelope.version}.`])
    }
    const parsed = parseState(envelope.state)
    return parsed.ok ? { state: parsed.state, status: 'loaded' } : recovered(storage, raw, STATE_KEY, now, fallback, parsed.issues)
  }

  if (legacyRaw !== null) {
    const json = parseJson(legacyRaw)
    const legacy = json.ok && typeof json.value === 'object' && json.value !== null && !Array.isArray(json.value) ? (json.value as Record<string, unknown>) : null
    if (!legacy) return recovered(storage, legacyRaw, LEGACY_STATE_KEY, now, fallback, ['Legacy progress is not a valid object.'])
    const parsed = parseState({ scenarioProgress: [], reviewItems: [], conceptScores: {}, ...legacy })
    if (!parsed.ok) return recovered(storage, legacyRaw, LEGACY_STATE_KEY, now, fallback, parsed.issues)
    saveState(storage, parsed.state, now)
    return { state: parsed.state, status: 'migrated' }
  }

  return { state: fallback, status: 'fresh' }
}
