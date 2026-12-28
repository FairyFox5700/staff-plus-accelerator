// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, cleanup, renderHook } from '@testing-library/react'
import { useAppState } from './useAppState'
import { STATE_KEY, STATE_VERSION } from '../domain/persistence'
import { initialState } from '../data'
import { MemoryStorage } from '../test/memoryStorage'
import type { AppState } from '../types'

let storage: MemoryStorage
let day = '2026-12-27'
const clock = { now: () => `${day}T10:00:00.000Z`, today: () => day }
const stored = () => JSON.parse(storage.getItem(STATE_KEY)!).state as AppState
const seed = (patch: Partial<AppState>) => storage.setItem(STATE_KEY, JSON.stringify({ version: STATE_VERSION, savedAt: '2026-12-27T09:00:00.000Z', state: { ...initialState, ...patch } }))

beforeEach(() => { storage = new MemoryStorage(); day = '2026-12-27' })
afterEach(() => cleanup())

describe('update with a functional updater', () => {
  it('applies back-to-back updates to the latest state instead of a stale render snapshot', () => {
    const { result } = renderHook(() => useAppState(storage, clock))
    act(() => {
      result.current.update(s => ({ ...s, completedExercises: s.completedExercises + 1 }))
      result.current.update(s => ({ ...s, completedExercises: s.completedExercises + 1 }))
    })
    expect(result.current.state.completedExercises).toBe(initialState.completedExercises + 2)
    expect(stored().completedExercises).toBe(initialState.completedExercises + 2)
  })

  it('still accepts a plain next state, and returns what it stored', () => {
    const { result } = renderHook(() => useAppState(storage, clock))
    let returned: AppState | undefined
    act(() => { returned = result.current.update({ ...initialState, completedExercises: 99 }) })
    expect(returned?.completedExercises).toBe(99)
    expect(stored().completedExercises).toBe(99)
  })

  it('keeps stored history within the schema bounds', () => {
    const { result } = renderHook(() => useAppState(storage, clock))
    const many = Array.from({ length: 2001 }, (_, i) => ({ ...initialState.achievements[0], id: `a-${i}` }))
    act(() => { result.current.update(s => ({ ...s, achievements: many })) })
    expect(result.current.state.achievements).toHaveLength(2000)
    expect(stored().achievements).toHaveLength(2000)
    expect(result.current.notice).toBeNull()
  })
})

describe('weekly reset', () => {
  it('keeps this week’s usage through Sunday', () => {
    seed({ weekStart: '2026-12-21', weeklyUsed: 35 })
    const { result } = renderHook(() => useAppState(storage, clock))
    expect(result.current.state).toMatchObject({ weekStart: '2026-12-21', weeklyUsed: 35 })
  })

  it('starts a new week on Monday and persists the reset with the next save', () => {
    seed({ weekStart: '2026-12-21', weeklyUsed: 35, weeklyReviewMinutes: 5 })
    day = '2026-12-28'
    const { result } = renderHook(() => useAppState(storage, clock))
    expect(result.current.state).toMatchObject({ weekStart: '2026-12-28', weeklyUsed: 0, weeklyReviewMinutes: 0 })
    act(() => { result.current.update(s => ({ ...s, weeklyUsed: s.weeklyUsed + 20 })) })
    expect(stored()).toMatchObject({ weekStart: '2026-12-28', weeklyUsed: 20 })
  })

  it('resets when the day rolls past midnight into Monday while the app stays open', () => {
    seed({ weekStart: '2026-12-21', weeklyUsed: 35 })
    const { result } = renderHook(() => useAppState(storage, clock))
    day = '2026-12-28'
    act(() => { result.current.update(s => ({ ...s, completedExercises: s.completedExercises + 1 })) })
    expect(stored()).toMatchObject({ weekStart: '2026-12-28', weeklyUsed: 0, completedExercises: initialState.completedExercises + 1 })
  })
})

describe('corrupt progress that cannot be set aside', () => {
  const corrupt = '{corrupt payload'
  const openHeld = () => {
    storage.setItem(STATE_KEY, corrupt)
    storage.failWrites = true
    const hook = renderHook(() => useAppState(storage, clock))
    storage.failWrites = false
    return hook
  }

  it('shows a notice and never overwrites the only copy while recovery is pending', () => {
    const { result } = openHeld()
    expect(result.current.notice?.kind).toBe('recovery-held')
    act(() => { result.current.update(s => ({ ...s, completedExercises: 50 })) })
    expect(storage.getItem(STATE_KEY)).toBe(corrupt)
    expect(result.current.state.completedExercises).toBe(50) // the learner can keep working in memory
    expect(result.current.notice?.kind).toBe('recovery-held')
    expect(storage.quarantined()).toHaveLength(0)
  })

  it('cannot be dismissed away while the hold is active', () => {
    const { result } = openHeld()
    act(() => result.current.dismissNotice())
    expect(result.current.notice?.kind).toBe('recovery-held')
  })

  it('stays held when the retry fails too', () => {
    const { result } = openHeld()
    storage.failWrites = true
    act(() => result.current.retryRecovery())
    expect(result.current.notice?.kind).toBe('recovery-held')
    expect(storage.getItem(STATE_KEY)).toBe(corrupt)
  })

  it('sets the payload aside on retry, then saves the in-memory progress and resumes normal saving', () => {
    const { result } = openHeld()
    act(() => { result.current.update(s => ({ ...s, completedExercises: 50 })) })
    act(() => result.current.retryRecovery())
    expect(storage.quarantined()).toHaveLength(1)
    expect(storage.getItem(storage.quarantined()[0])).toBe(corrupt)
    expect(stored().completedExercises).toBe(50)
    expect(result.current.notice?.kind).toBe('recovered')
    act(() => { result.current.update(s => ({ ...s, completedExercises: 51 })) })
    expect(stored().completedExercises).toBe(51)
  })
})
