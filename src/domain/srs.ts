import type { ReviewItem } from '../types'

export const REVIEW_INTERVAL_DAYS = [1, 3, 7, 16, 35] as const
const LAST_STAGE = REVIEW_INTERVAL_DAYS.length - 1
const DAY_MS = 86_400_000

/** Adds calendar days to an ISO `YYYY-MM-DD` date in UTC, avoiding local-timezone drift. */
export function addDays(isoDate: string, days: number): string {
  return new Date(Date.parse(`${isoDate}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10)
}

export function scheduleFirstReview(scenarioId: string, completedOn: string): ReviewItem {
  return { scenarioId, stage: 0, dueOn: addDays(completedOn, REVIEW_INTERVAL_DAYS[0]), lapses: 0 }
}

/** A pass advances one rung (holding at 35 days); a failure resets to 1 day and records a lapse. */
export function recordReview(item: ReviewItem, passed: boolean, today: string): ReviewItem {
  if (!passed) {
    return { ...item, stage: 0, dueOn: addDays(today, REVIEW_INTERVAL_DAYS[0]), lapses: item.lapses + 1, lastReviewedOn: today }
  }
  const stage = Math.min(item.stage + 1, LAST_STAGE)
  return { ...item, stage, dueOn: addDays(today, REVIEW_INTERVAL_DAYS[stage]), lastReviewedOn: today }
}

export function gradeRetention(recalled: boolean[]): boolean {
  return recalled.filter(Boolean).length >= 2
}

export function dueReviews(items: ReviewItem[], today: string): ReviewItem[] {
  return items
    .filter(item => item.dueOn <= today)
    .sort((a, b) => a.dueOn.localeCompare(b.dueOn) || a.scenarioId.localeCompare(b.scenarioId))
}

/** Whole calendar days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS)
}
