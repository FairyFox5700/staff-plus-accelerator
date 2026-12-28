import { describe, expect, it } from 'vitest'
import { REVIEW_MINUTES, WEEKLY_BUDGET_MINUTES, WEEKLY_REVIEW_CAP_MINUTES, buildWeeklyPlan } from './planning'
import type { PlanInput } from './planning'
import { TOPICS } from './curriculum'
import type { Curriculum } from './curriculum'
import { skills } from '../data'
import { makeScenario } from '../test/fixtures'

const mk = (id: string, topicId: string, minutes: number, tag: string) =>
  makeScenario(id, topicId, {
    estimatedMinutes: minutes,
    concepts: [`${tag}-a`, `${tag}-b`, `${tag}-c`],
    retentionQuestions: ['a', 'b', 'c'].map(x => ({ id: `${id}-${x}`, conceptId: `${tag}-${x}`, question: 'Question text here?', answer: 'Answer text here.', explanation: 'Explanation text here.' })),
  })

const curriculum: Curriculum = {
  version: 'test',
  topics: TOPICS,
  scenarios: [
    mk('s1', 'business-value', 30, 'one'),
    mk('s2', 'roi-cost', 30, 'two'),
    mk('s3', 'kpis-outcomes', 30, 'three'),
    mk('s4', 'business-cases', 15, 'four'),
    mk('s5', 'prioritisation', 20, 'five'),
  ],
}

const base: PlanInput = { curriculum, skills, scenarioProgress: [], reviewItems: [], conceptScores: {}, today: '2026-12-27', usedMinutes: 0 }
const done = (scenarioId: string) => ({ scenarioId, attempts: 1, firstCompletedOn: '2026-12-01', lastCompletedOn: '2026-12-01', latestScore: 3, bestScore: 3 })
const due = (scenarioId: string) => ({ scenarioId, stage: 0, dueOn: '2026-12-26', lapses: 0 })

describe('weekly plan', () => {
  it('uses a 90 minute budget with reviews capped at 10 minutes', () => {
    expect(WEEKLY_BUDGET_MINUTES).toBe(90)
    expect(WEEKLY_REVIEW_CAP_MINUTES).toBe(10)
    expect(REVIEW_MINUTES).toBe(5)
  })

  it('never plans beyond the remaining budget for any budget and usage', () => {
    for (let budget = 0; budget <= 150; budget += 5) {
      for (let used = 0; used <= budget + 10; used += 5) {
        const plan = buildWeeklyPlan({ ...base, budgetMinutes: budget, usedMinutes: used })
        expect(plan.plannedMinutes, `budget ${budget} used ${used}`).toBeLessThanOrEqual(Math.max(0, budget - used))
        expect(plan.plannedMinutes).toBe(plan.items.reduce((sum, i) => sum + i.minutes, 0))
        expect(plan.remainingMinutes).toBe(Math.max(0, budget - used))
      }
    }
  })

  it('defaults to the 90 minute budget and fills it with the highest-priority scenarios that fit', () => {
    const plan = buildWeeklyPlan(base)
    expect(plan.budgetMinutes).toBe(90)
    expect(plan.plannedMinutes).toBeLessThanOrEqual(90)
    expect(plan.items.length).toBeGreaterThan(1)
  })

  it('skips a scenario that does not fit and uses a later one that does', () => {
    const plan = buildWeeklyPlan({ ...base, usedMinutes: 50 })
    expect(plan.remainingMinutes).toBe(40)
    expect(plan.plannedMinutes).toBeLessThanOrEqual(40)
    expect(plan.items.some(i => i.minutes === 30)).toBe(true)
    expect(plan.items.every(i => i.minutes <= 40)).toBe(true)
  })

  it('plans due reviews first and caps them at ten minutes a week', () => {
    const ids = ['s1', 's2', 's3', 's4']
    const plan = buildWeeklyPlan({ ...base, scenarioProgress: ids.map(done), reviewItems: ids.map(due) })
    const reviews = plan.items.filter(i => i.kind === 'review')
    expect(reviews).toHaveLength(2)
    expect(plan.reviewMinutes).toBe(10)
    expect(plan.items.slice(0, 2).every(i => i.kind === 'review')).toBe(true)
    expect(reviews.every(i => i.minutes === REVIEW_MINUTES)).toBe(true)
  })

  it('does not plan reviews that exceed the remaining budget', () => {
    const plan = buildWeeklyPlan({ ...base, scenarioProgress: [done('s1')], reviewItems: [due('s1')], usedMinutes: 88 })
    expect(plan.items).toEqual([])
  })

  it('does not repeat completed scenarios that are not due', () => {
    const plan = buildWeeklyPlan({ ...base, scenarioProgress: [done('s1')], reviewItems: [{ scenarioId: 's1', stage: 1, dueOn: '2027-01-02', lapses: 0 }] })
    expect(plan.items.map(i => i.scenarioId)).not.toContain('s1')
  })

  it('gives every item a reason, and is deterministic', () => {
    const plan = buildWeeklyPlan(base)
    expect(plan.items.every(i => i.reason.length > 20)).toBe(true)
    expect(buildWeeklyPlan(base)).toEqual(plan)
  })

  it('returns an empty plan when the budget is already spent', () => {
    const plan = buildWeeklyPlan({ ...base, usedMinutes: 120 })
    expect(plan.items).toEqual([])
    expect(plan.remainingMinutes).toBe(0)
  })

  it('counts review minutes already completed this week against the 10 minute review cap', () => {
    const reviewState = { ...base, scenarioProgress: [done('s1'), done('s2'), done('s3')], reviewItems: [due('s1'), due('s2'), due('s3')] }
    const reviews = (p: ReturnType<typeof buildWeeklyPlan>) => p.items.filter(i => i.kind === 'review').length
    expect(reviews(buildWeeklyPlan(reviewState))).toBe(2)
    expect(reviews(buildWeeklyPlan({ ...reviewState, usedMinutes: 5, usedReviewMinutes: 5 }))).toBe(1)
    expect(reviews(buildWeeklyPlan({ ...reviewState, usedMinutes: 10, usedReviewMinutes: 10 }))).toBe(0)
  })
})
