import { describe, expect, it } from 'vitest'
import { nextWeekStart, rolloverWeek, weekStartOf } from './week'
import { initialState } from '../data'
import type { AppState } from '../types'

const state = (patch: Partial<AppState> = {}): AppState => ({ ...initialState, weekStart: '2026-12-21', weeklyUsed: 60, weeklyReviewMinutes: 10, ...patch })

describe('weekStartOf', () => {
  it.each([
    ['2026-12-21', '2026-12-21'], // Monday is its own week start
    ['2026-12-22', '2026-12-21'],
    ['2026-12-26', '2026-12-21'], // Saturday
    ['2026-12-27', '2026-12-21'], // Sunday still belongs to the week that began Monday
    ['2026-12-28', '2026-12-28'], // the next Monday starts a new week
    ['2027-01-01', '2026-12-28'], // across the year boundary
    ['2028-02-29', '2028-02-28'], // leap day (a Tuesday)
  ])('%s → %s', (day, expected) => expect(weekStartOf(day)).toBe(expected))
})

describe('nextWeekStart', () => {
  it('is the Monday after the given day, even when the day is itself a Monday', () => {
    expect(nextWeekStart('2026-12-27')).toBe('2026-12-28')
    expect(nextWeekStart('2026-12-28')).toBe('2027-01-04')
    expect(nextWeekStart('2026-12-23')).toBe('2026-12-28')
  })
})

describe('rolloverWeek', () => {
  it('keeps usage on Sunday, the last day of the week', () => {
    const s = state()
    expect(rolloverWeek(s, '2026-12-27')).toBe(s)
  })

  it('resets weekly minutes on Monday and stamps the new week', () => {
    const next = rolloverWeek(state(), '2026-12-28')
    expect(next).toMatchObject({ weekStart: '2026-12-28', weeklyUsed: 0, weeklyReviewMinutes: 0 })
  })

  it('resets after a long absence and leaves non-weekly progress alone', () => {
    const s = state({ completedExercises: 12 })
    const next = rolloverWeek(s, '2027-02-10')
    expect(next).toMatchObject({ weekStart: '2027-02-08', weeklyUsed: 0, completedExercises: 12, evaluations: s.evaluations })
  })

  it('does not reset when the clock moves backwards', () => {
    const s = state({ weekStart: '2026-12-28' })
    expect(rolloverWeek(s, '2026-12-27')).toBe(s)
  })

  it('does not mutate its input', () => {
    const s = state()
    const frozen = structuredClone(s)
    rolloverWeek(s, '2026-12-28')
    expect(s).toEqual(frozen)
  })
})
