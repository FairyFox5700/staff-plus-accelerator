import { addDays } from './srs'
import type { AppState } from '../types'

/** Monday (UTC) of the week containing `isoDate`. Weeks run Monday to Sunday. */
export function weekStartOf(isoDate: string): string {
  const day = new Date(`${isoDate}T00:00:00Z`).getUTCDay() // 0 = Sunday
  return addDays(isoDate, -((day + 6) % 7))
}

/** The Monday on which the weekly budget next resets. Always after `isoDate`. */
export function nextWeekStart(isoDate: string): string {
  return addDays(weekStartOf(isoDate), 7)
}

/**
 * Starts a fresh week when `today` falls in a later week than the one the weekly counters belong to.
 * Returns the same object when nothing changes. A clock that moves backwards never wipes usage.
 */
export function rolloverWeek(state: AppState, today: string): AppState {
  const current = weekStartOf(today)
  if (state.weekStart >= current) return state
  return { ...state, weekStart: current, weeklyUsed: 0, weeklyReviewMinutes: 0 }
}
