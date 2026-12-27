import { beforeEach, describe, expect, it } from 'vitest'
import { LEGACY_STATE_KEY, STATE_KEY, STATE_VERSION, loadState, parseState, saveState } from './persistence'
import { MemoryStorage } from '../test/memoryStorage'
import { initialState } from '../data'
import type { AppState } from '../types'


let storage: MemoryStorage
let tick = 0
const clock = () => `2026-12-27T10:00:${String(tick++).padStart(2, '0')}.000Z`
const envelope = (state: unknown, version: unknown = STATE_VERSION) => JSON.stringify({ version, savedAt: '2026-12-27T09:00:00.000Z', state })
const withState = (patch: Record<string, unknown>) => ({ ...initialState, ...patch })

beforeEach(() => { storage = new MemoryStorage(); tick = 0 })

describe('parseState', () => {
  it('accepts the seeded demo state', () => expect(parseState(initialState).ok).toBe(true))

  it.each([
    ['non-numeric weeklyUsed', { weeklyUsed: 'lots' }],
    ['weeklyUsed above the 90 minute cap', { weeklyUsed: 91 }],
    ['negative completed exercises', { completedExercises: -1 }],
    ['skill score above 5', { skills: [{ ...initialState.skills[0], score: 9 }] }],
    ['evaluation score of 0', { evaluations: [{ ...initialState.evaluations[0], scores: [{ dimension: 'Communication', score: 0, evidence: 'x' }] }] }],
    ['evaluation with a malformed date', { evaluations: [{ ...initialState.evaluations[0], date: 'yesterday' }] }],
    ['duplicate scenario progress', { scenarioProgress: [1, 2].map(() => ({ scenarioId: 'a', attempts: 1, firstCompletedOn: '2026-12-01', lastCompletedOn: '2026-12-01', latestScore: 3, bestScore: 3 })) }],
    ['review stage beyond the ladder', { reviewItems: [{ scenarioId: 'a', stage: 5, dueOn: '2026-12-28', lapses: 0 }] }],
    ['review with an impossible date', { reviewItems: [{ scenarioId: 'a', stage: 0, dueOn: '2026-13-45', lapses: 0 }] }],
    ['concept score above 5', { conceptScores: { 'roi-reasoning': 7 } }],
    ['concept key that is not a slug', { conceptScores: { 'Not A Slug': 3 } }],
    ['unknown resource status', { resourceProgress: [{ resourceId: 'dora', status: 'hacked' }] }],
    ['unknown achievement type', { achievements: [{ id: 'x', type: 'fame', title: 't', detail: 'd', date: '2026-12-01' }] }],
  ])('rejects %s', (_name, patch) => {
    const result = parseState(withState(patch))
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.issues.length).toBeGreaterThan(0)
  })

  it('rejects non-object values', () => {
    for (const value of [null, undefined, 'state', 42, []]) expect(parseState(value).ok).toBe(false)
  })

  it('does not let a __proto__ key pollute concept scores', () => {
    const hostile = JSON.parse('{"__proto__": 3}')
    const result = parseState(withState({ conceptScores: hostile }))
    if (result.ok) {
      expect(Object.keys(result.state.conceptScores)).toEqual([])
      expect(Object.getPrototypeOf(result.state.conceptScores)).toBe(Object.prototype)
    }
    expect(({} as Record<string, unknown>)['3']).toBeUndefined()
  })
})

describe('loadState', () => {
  it('returns the seeded state when nothing is stored', () => {
    const result = loadState(storage, clock)
    expect(result.status).toBe('fresh')
    expect(result.state).toEqual(initialState)
  })

  it('round-trips a saved state under the versioned key', () => {
    const next: AppState = { ...initialState, weeklyUsed: 60, conceptScores: { 'roi-reasoning': 3 } }
    expect(saveState(storage, next, clock)).toEqual({ ok: true })
    expect(JSON.parse(storage.getItem(STATE_KEY)!).version).toBe(STATE_VERSION)
    const result = loadState(storage, clock)
    expect(result.status).toBe('loaded')
    expect(result.state).toEqual(next)
  })

  it('quarantines malformed JSON, restores the seed and keeps the raw text', () => {
    storage.setItem(STATE_KEY, '{not json')
    const result = loadState(storage, clock)
    expect(result.status).toBe('recovered')
    expect(result.state).toEqual(initialState)
    expect(storage.getItem(STATE_KEY)).toBeNull()
    expect(result.quarantineKey).toBeDefined()
    expect(storage.getItem(result.quarantineKey!)).toBe('{not json')
  })

  it('quarantines a well-formed envelope whose state fails validation', () => {
    const raw = envelope(withState({ weeklyUsed: 'lots' }))
    storage.setItem(STATE_KEY, raw)
    const result = loadState(storage, clock)
    expect(result.status).toBe('recovered')
    expect(result.issues?.length).toBeGreaterThan(0)
    expect(storage.getItem(result.quarantineKey!)).toBe(raw)
  })

  it('quarantines data written by a newer version instead of overwriting it', () => {
    const raw = envelope(initialState, STATE_VERSION + 1)
    storage.setItem(STATE_KEY, raw)
    const result = loadState(storage, clock)
    expect(result.status).toBe('recovered')
    expect(storage.getItem(result.quarantineKey!)).toBe(raw)
  })

  it('quarantines an envelope missing its version', () => {
    storage.setItem(STATE_KEY, JSON.stringify({ state: initialState }))
    expect(loadState(storage, clock).status).toBe('recovered')
  })

  it('migrates valid v1 data, fills new fields, writes v2 and leaves v1 untouched', () => {
    const { scenarioProgress: _a, reviewItems: _b, conceptScores: _c, ...legacy } = { ...initialState, weeklyUsed: 50 }
    const raw = JSON.stringify(legacy)
    storage.setItem(LEGACY_STATE_KEY, raw)
    const result = loadState(storage, clock)
    expect(result.status).toBe('migrated')
    expect(result.state.weeklyUsed).toBe(50)
    expect(result.state.scenarioProgress).toEqual([])
    expect(result.state.reviewItems).toEqual([])
    expect(JSON.parse(storage.getItem(STATE_KEY)!).version).toBe(STATE_VERSION)
    expect(storage.getItem(LEGACY_STATE_KEY)).toBe(raw)
    expect(loadState(storage, clock).status).toBe('loaded')
  })

  it('quarantines malformed v1 data rather than silently merging it', () => {
    storage.setItem(LEGACY_STATE_KEY, JSON.stringify({ weeklyUsed: 'x', skills: 'nope' }))
    const result = loadState(storage, clock)
    expect(result.status).toBe('recovered')
    expect(result.state).toEqual(initialState)
    expect(storage.quarantined()).toHaveLength(1)
  })

  it('prefers v2 over v1 when both exist', () => {
    storage.setItem(LEGACY_STATE_KEY, JSON.stringify({ ...initialState, weeklyUsed: 10 }))
    saveState(storage, { ...initialState, weeklyUsed: 70 }, clock)
    expect(loadState(storage, clock).state.weeklyUsed).toBe(70)
  })

  it('keeps only the three most recent quarantined payloads', () => {
    for (let i = 0; i < 5; i++) {
      storage.setItem(STATE_KEY, `{bad ${i}`)
      loadState(storage, clock)
    }
    const kept = storage.quarantined()
    expect(kept).toHaveLength(3)
    expect(kept.map(k => storage.getItem(k))).toEqual(['{bad 2', '{bad 3', '{bad 4'])
  })

  it('falls back to the seed without throwing when storage is unavailable', () => {
    storage.failReads = true
    const result = loadState(storage, clock)
    expect(result.status).toBe('unavailable')
    expect(result.state).toEqual(initialState)
  })
})

describe('saveState', () => {
  it('reports failure instead of throwing when the quota is exceeded', () => {
    storage.failWrites = true
    const result = saveState(storage, initialState, clock)
    expect(result.ok).toBe(false)
  })

  it('refuses to persist an invalid state', () => {
    const result = saveState(storage, { ...initialState, weeklyUsed: 500 }, clock)
    expect(result.ok).toBe(false)
    expect(storage.getItem(STATE_KEY)).toBeNull()
  })
})
