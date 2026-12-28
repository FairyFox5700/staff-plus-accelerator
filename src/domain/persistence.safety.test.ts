import { beforeEach, describe, expect, it } from 'vitest'
import { LEGACY_STATE_KEY, STATE_KEY, STATE_VERSION, completeRecovery, fitToBounds, loadState, parseState, saveState } from './persistence'
import { MAX_ACHIEVEMENTS, MAX_EVALUATIONS, MAX_TEXT } from './limits'
import { MemoryStorage } from '../test/memoryStorage'
import { initialState } from '../data'
import type { AppState } from '../types'

let storage: MemoryStorage
let tick = 0
const clock = () => `2026-12-27T10:00:${String(tick++).padStart(2, '0')}.000Z`
const withState = (patch: Record<string, unknown>) => ({ ...initialState, ...patch }) as AppState

beforeEach(() => { storage = new MemoryStorage(); tick = 0 })

describe('weekly reset fields', () => {
  const { weekStart: _w, weeklyReviewMinutes: _r, ...withoutWeek } = initialState

  it.each([
    ['weekStart that is not a date', { weekStart: 'monday' }],
    ['weekly review minutes above the cap', { weeklyReviewMinutes: 91 }],
  ])('rejects %s', (_name, patch) => expect(parseState(withState(patch)).ok).toBe(false))

  it('migrates a v2 payload saved before week tracking, dating the usage by when it was saved', () => {
    storage.setItem(STATE_KEY, JSON.stringify({ version: STATE_VERSION, savedAt: '2026-12-16T09:00:00.000Z', state: { ...withoutWeek, weeklyUsed: 45 } }))
    const result = loadState(storage, clock)
    expect(result.status).toBe('migrated')
    expect(result.state).toMatchObject({ weeklyUsed: 45, weeklyReviewMinutes: 0, weekStart: '2026-12-14' })
    expect(JSON.parse(storage.getItem(STATE_KEY)!).state.weekStart).toBe('2026-12-14')
    expect(loadState(storage, clock).status).toBe('loaded')
  })

  it('falls back to the current week when a v2 payload has no usable savedAt, keeping the progress', () => {
    storage.setItem(STATE_KEY, JSON.stringify({ version: STATE_VERSION, savedAt: 'sometime', state: withoutWeek }))
    const result = loadState(storage, clock)
    expect(result.status).toBe('migrated')
    expect(result.state.weekStart).toBe('2026-12-21')
  })

  it('gives migrated v1 data the current week so its usage is neither lost nor invented', () => {
    storage.setItem(LEGACY_STATE_KEY, JSON.stringify({ ...withoutWeek, weeklyUsed: 50 }))
    const result = loadState(storage, clock)
    expect(result.status).toBe('migrated')
    expect(result.state).toMatchObject({ weeklyUsed: 50, weekStart: '2026-12-21' }) // clock() is 2026-12-27, a Sunday
  })

  it('keeps a payload that already has the week fields as plain "loaded"', () => {
    saveState(storage, withState({ weekStart: '2026-12-21', weeklyUsed: 20 }), clock)
    expect(loadState(storage, clock)).toMatchObject({ status: 'loaded', state: { weekStart: '2026-12-21', weeklyUsed: 20 } })
  })
})

describe('keeping saves valid when history grows', () => {
  const evaluation = (i: number) => ({ ...initialState.evaluations[0], id: `e-${i}` })
  const achievement = (i: number) => ({ ...initialState.achievements[0], id: `a-${i}` })

  it('fitToBounds keeps the newest entries and returns a valid state', () => {
    const over = withState({ evaluations: Array.from({ length: MAX_EVALUATIONS + 3 }, (_, i) => evaluation(i)), achievements: Array.from({ length: MAX_ACHIEVEMENTS + 2 }, (_, i) => achievement(i)) })
    const fitted = fitToBounds(over)
    expect(fitted.evaluations).toHaveLength(MAX_EVALUATIONS)
    expect(fitted.evaluations[0].id).toBe('e-0')
    expect(fitted.achievements).toHaveLength(MAX_ACHIEVEMENTS)
    expect(parseState(fitted).ok).toBe(true)
  })

  it('fitToBounds truncates over-long achievement text and returns the same object when already valid', () => {
    const long = withState({ achievements: [{ ...initialState.achievements[0], detail: 'y'.repeat(MAX_TEXT + 1) }] })
    expect(fitToBounds(long).achievements[0].detail).toHaveLength(MAX_TEXT)
    expect(fitToBounds(initialState)).toBe(initialState)
  })

  it('saveState persists an over-long history by trimming the oldest entries instead of refusing', () => {
    const over = withState({ evaluations: Array.from({ length: MAX_EVALUATIONS + 1 }, (_, i) => evaluation(i)), achievements: [{ ...initialState.achievements[0], detail: 'z'.repeat(MAX_TEXT + 10) }] })
    expect(saveState(storage, over, clock)).toEqual({ ok: true })
    const reloaded = loadState(storage, clock)
    expect(reloaded.status).toBe('loaded')
    expect(reloaded.state.evaluations).toHaveLength(MAX_EVALUATIONS)
    expect(reloaded.state.evaluations[0].id).toBe('e-0')
    expect(reloaded.state.achievements[0].detail).toHaveLength(MAX_TEXT)
  })

  it('still refuses states that are invalid in ways trimming cannot fix', () => {
    expect(saveState(storage, withState({ weeklyUsed: 500 }), clock).ok).toBe(false)
  })
})

describe('quarantine write failure', () => {
  it('leaves the only copy of the corrupt payload in place and reports the pending recovery', () => {
    storage.setItem(STATE_KEY, '{corrupt')
    storage.failWrites = true
    const result = loadState(storage, clock)
    expect(result.status).toBe('recovered')
    expect(result.quarantineKey).toBeUndefined()
    expect(result.recovery).toEqual({ raw: '{corrupt', sourceKey: STATE_KEY })
    expect(storage.getItem(STATE_KEY)).toBe('{corrupt')
  })

  it('completeRecovery fails while storage cannot write and succeeds later, clearing the source', () => {
    storage.setItem(STATE_KEY, '{corrupt')
    storage.failWrites = true
    const { recovery } = loadState(storage, clock)
    expect(completeRecovery(storage, recovery!, clock)).toBeUndefined()
    expect(storage.getItem(STATE_KEY)).toBe('{corrupt')
    storage.failWrites = false
    const key = completeRecovery(storage, recovery!, clock)
    expect(key).toBeDefined()
    expect(storage.getItem(key!)).toBe('{corrupt')
    expect(storage.getItem(STATE_KEY)).toBeNull()
  })

  it('does not report a pending recovery when the copy was written', () => {
    storage.setItem(STATE_KEY, '{corrupt')
    expect(loadState(storage, clock).recovery).toBeUndefined()
  })
})
