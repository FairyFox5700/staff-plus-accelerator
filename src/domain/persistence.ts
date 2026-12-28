import { z } from 'zod'
import { initialState } from '../data'
import type { AppState } from '../types'
import { MAX_ACHIEVEMENTS, MAX_EVALUATIONS, MAX_TEXT, MAX_WEEKLY_MINUTES } from './limits'
import { weekStartOf } from './week'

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
const text = (max = MAX_TEXT) => z.string().max(max)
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
  evaluations: z.array(evaluationSchema).max(MAX_EVALUATIONS),
  achievements: z.array(achievementSchema).max(MAX_ACHIEVEMENTS),
  scenarioProgress: z.array(scenarioProgressSchema).max(500).refine(v => unique(v, p => p.scenarioId), 'duplicate scenario progress'),
  reviewItems: z.array(reviewItemSchema).max(500).refine(v => unique(v, r => r.scenarioId), 'duplicate review item'),
  conceptScores: z.record(z.string().regex(SLUG).max(80), rating),
  weeklyUsed: z.number().int().min(0).max(MAX_WEEKLY_MINUTES),
  weeklyReviewMinutes: z.number().int().min(0).max(MAX_WEEKLY_MINUTES),
  weekStart: isoDate,
  completedExercises: z.number().int().min(0).max(100_000),
})

/** Payloads written before week tracking lack these two fields; loading fills them in. */
const storedStateSchema = appStateSchema.partial({ weeklyReviewMinutes: true, weekStart: true })

export type ParseResult = { ok: true; state: AppState } | { ok: false; issues: string[] }

const describeIssues = (error: z.ZodError) => error.issues.map(i => `${i.path.join('.') || '(root)'}: ${i.message}`)

/** Validates untrusted data (parsed JSON, a future remote payload) against the persisted-state schema. */
export function parseState(value: unknown): ParseResult {
  const result = appStateSchema.safeParse(value)
  return result.success ? { ok: true, state: result.data as AppState } : { ok: false, issues: describeIssues(result.error) }
}

type StoredParse = { ok: true; state: AppState; filledWeek: boolean } | { ok: false; issues: string[] }

/** Like `parseState`, but accepts older payloads without week tracking, filling `weekStart` from `fallbackWeek`. */
function parseStoredState(value: unknown, fallbackWeek: string): StoredParse {
  const result = storedStateSchema.safeParse(value)
  if (!result.success) return { ok: false, issues: describeIssues(result.error) }
  const filledWeek = result.data.weekStart === undefined || result.data.weeklyReviewMinutes === undefined
  const state = { ...result.data, weekStart: result.data.weekStart ?? fallbackWeek, weeklyReviewMinutes: result.data.weeklyReviewMinutes ?? 0 } as AppState
  return { ok: true, state, filledWeek }
}

/**
 * Brings history back inside the schema bounds so a long-running learner never hits a refused save:
 * the oldest evaluations and achievements (the arrays are newest first) are dropped and over-long
 * achievement text is truncated. Returns the same object when nothing needed trimming.
 */
export function fitToBounds(state: AppState): AppState {
  const cut = (value: string, max: number) => (value.length > max ? value.slice(0, max) : value)
  const evaluations = Array.isArray(state.evaluations) && state.evaluations.length > MAX_EVALUATIONS ? state.evaluations.slice(0, MAX_EVALUATIONS) : state.evaluations
  let achievements = Array.isArray(state.achievements) && state.achievements.length > MAX_ACHIEVEMENTS ? state.achievements.slice(0, MAX_ACHIEVEMENTS) : state.achievements
  if (Array.isArray(achievements) && achievements.some(a => typeof a?.title === 'string' && typeof a?.detail === 'string' && (a.title.length > 200 || a.detail.length > MAX_TEXT))) {
    achievements = achievements.map(a => ({ ...a, title: cut(a.title, 200), detail: cut(a.detail, MAX_TEXT) }))
  }
  return evaluations === state.evaluations && achievements === state.achievements ? state : { ...state, evaluations, achievements }
}

export type LoadStatus = 'fresh' | 'loaded' | 'migrated' | 'recovered' | 'unavailable'

export interface LoadResult {
  state: AppState
  status: LoadStatus
  /** Storage key holding the raw payload that failed validation, when one was set aside. */
  quarantineKey?: string
  /**
   * Set when the payload failed validation but could not be copied aside. The original is still in
   * storage and must not be overwritten until `completeRecovery` succeeds.
   */
  recovery?: PendingRecovery
  issues?: string[]
}

type Clock = () => string

export interface PendingRecovery {
  raw: string
  sourceKey: string
}

/** Monday of the week a save timestamp falls in, or undefined when it is not a usable ISO timestamp. */
function weekOfTimestamp(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const day = value.slice(0, 10)
  return isoDate.safeParse(day).success ? weekStartOf(day) : undefined
}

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
  // Only clear the source if it still holds this payload; a newer write must never be deleted.
  try { if (storage.getItem(sourceKey) === raw) storage.removeItem(sourceKey) } catch { /* the copy exists; the source stays */ }
  const kept: string[] = []
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i)
    if (k?.startsWith(QUARANTINE_PREFIX)) kept.push(k)
  }
  kept.sort().slice(0, Math.max(0, kept.length - MAX_QUARANTINED)).forEach(k => storage.removeItem(k))
  return key
}

/** Retries setting a corrupt payload aside after an earlier attempt failed. Returns the quarantine key on success. */
export function completeRecovery(storage: StorageLike, recovery: PendingRecovery, now: Clock): string | undefined {
  return quarantine(storage, recovery.raw, recovery.sourceKey, now)
}

function recovered(storage: StorageLike, raw: string, sourceKey: string, now: Clock, fallback: AppState, issues: string[]): LoadResult {
  const quarantineKey = quarantine(storage, raw, sourceKey, now)
  return quarantineKey ? { state: fallback, status: 'recovered', quarantineKey, issues } : { state: fallback, status: 'recovered', recovery: { raw, sourceKey }, issues }
}

export function serializeState(state: AppState, now: Clock): string {
  return JSON.stringify({ version: STATE_VERSION, savedAt: now(), state })
}

export function saveState(storage: StorageLike, state: AppState, now: Clock): { ok: true } | { ok: false; error: string } {
  const checked = parseState(fitToBounds(state))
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
    const envelope = json.value as { version?: unknown; savedAt?: unknown; state?: unknown } | null
    if (typeof envelope !== 'object' || envelope === null || typeof envelope.version !== 'number') {
      return recovered(storage, raw, STATE_KEY, now, fallback, ['Stored progress has no version.'])
    }
    if (envelope.version !== STATE_VERSION) {
      return recovered(storage, raw, STATE_KEY, now, fallback, [`Unsupported storage version ${envelope.version}.`])
    }
    const parsed = parseStoredState(envelope.state, weekOfTimestamp(envelope.savedAt) ?? weekStartOf(now().slice(0, 10)))
    if (!parsed.ok) return recovered(storage, raw, STATE_KEY, now, fallback, parsed.issues)
    if (!parsed.filledWeek) return { state: parsed.state, status: 'loaded' }
    saveState(storage, parsed.state, now)
    return { state: parsed.state, status: 'migrated' }
  }

  if (legacyRaw !== null) {
    const json = parseJson(legacyRaw)
    const legacy = json.ok && typeof json.value === 'object' && json.value !== null && !Array.isArray(json.value) ? (json.value as Record<string, unknown>) : null
    if (!legacy) return recovered(storage, legacyRaw, LEGACY_STATE_KEY, now, fallback, ['Legacy progress is not a valid object.'])
    const parsed = parseStoredState({ scenarioProgress: [], reviewItems: [], conceptScores: {}, ...legacy }, weekStartOf(now().slice(0, 10)))
    if (!parsed.ok) return recovered(storage, legacyRaw, LEGACY_STATE_KEY, now, fallback, parsed.issues)
    saveState(storage, parsed.state, now)
    return { state: parsed.state, status: 'migrated' }
  }

  return { state: fallback, status: 'fresh' }
}
