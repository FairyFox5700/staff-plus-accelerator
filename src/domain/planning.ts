import { rankScenarios } from './selection'
import type { SelectionInput } from './selection'

export const WEEKLY_BUDGET_MINUTES = 90
export const REVIEW_MINUTES = 5
export const WEEKLY_REVIEW_CAP_MINUTES = 10

export interface PlanInput extends Omit<SelectionInput, 'exclude'> {
  /** Minutes already spent this week. */
  usedMinutes: number
  /** Minutes of `usedMinutes` that went on retention reviews; they count against the weekly review cap. */
  usedReviewMinutes?: number
  /** Weekly budget; defaults to 90. */
  budgetMinutes?: number
}

export interface PlanItem {
  kind: 'new' | 'review'
  scenarioId: string
  title: string
  minutes: number
  reason: string
}

export interface WeeklyPlan {
  budgetMinutes: number
  usedMinutes: number
  remainingMinutes: number
  plannedMinutes: number
  reviewMinutes: number
  items: PlanItem[]
}

const clamp = (n: number) => (Number.isFinite(n) ? Math.max(0, n) : 0)

/**
 * Builds the learner's plan for the rest of the week. Due reviews come first (5 minutes each,
 * at most 10 minutes in total); the remaining time is filled in selection order with scenarios
 * that fit. The plan can never exceed the budget left after `usedMinutes`.
 */
export function buildWeeklyPlan(input: PlanInput): WeeklyPlan {
  const budgetMinutes = clamp(input.budgetMinutes ?? WEEKLY_BUDGET_MINUTES)
  const usedMinutes = clamp(input.usedMinutes)
  const remainingMinutes = Math.max(0, budgetMinutes - usedMinutes)
  const items: PlanItem[] = []
  let planned = 0
  let reviewMinutes = 0
  const priorReviewMinutes = clamp(input.usedReviewMinutes ?? 0)

  for (const pick of rankScenarios(input)) {
    const minutes = pick.kind === 'review' ? REVIEW_MINUTES : pick.scenario.estimatedMinutes
    if (planned + minutes > remainingMinutes) continue
    if (pick.kind === 'review' && priorReviewMinutes + reviewMinutes + minutes > WEEKLY_REVIEW_CAP_MINUTES) continue
    items.push({ kind: pick.kind, scenarioId: pick.scenario.id, title: pick.scenario.title, minutes, reason: pick.reason })
    planned += minutes
    if (pick.kind === 'review') reviewMinutes += minutes
  }

  return { budgetMinutes, usedMinutes, remainingMinutes, plannedMinutes: planned, reviewMinutes, items }
}
