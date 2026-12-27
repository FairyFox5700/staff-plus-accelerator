import { describe, expect, it } from 'vitest'
import { recordRetentionReview, recordScenarioAttempt } from './progress'
import { evaluateResponse } from './engine'
import { initialState } from '../data'
import { makeScenario } from '../test/fixtures'
import type { AppState } from '../types'

const scenario = makeScenario('s1', 'roi-cost', { estimatedMinutes: 25 })
const result = evaluateResponse('I recommend a two-week experiment. Measure conversion and cost, compare the alternative, and align Product and Finance before the decision.')
const base: AppState = { ...initialState, weeklyUsed: 35, completedExercises: 7, scenarioProgress: [], reviewItems: [], conceptScores: {}, evaluations: [] }

describe('recording a scenario attempt', () => {
  const next = recordScenarioAttempt(base, scenario, result, '2026-12-27', 'eval-1')

  it('stores the evaluation with its scenario id and counts the exercise', () => {
    expect(next.evaluations[0]).toMatchObject({ id: 'eval-1', scenarioId: 's1', title: scenario.title, overall: result.overall, date: '2026-12-27' })
    expect(next.completedExercises).toBe(8)
  })

  it('adds the real scenario time to the weekly budget and never exceeds 90 minutes', () => {
    expect(next.weeklyUsed).toBe(60)
    expect(recordScenarioAttempt({ ...base, weeklyUsed: 80 }, scenario, result, '2026-12-27', 'e').weeklyUsed).toBe(90)
  })

  it('marks the scenario completed and schedules the first review for the next day', () => {
    expect(next.scenarioProgress).toEqual([{ scenarioId: 's1', attempts: 1, firstCompletedOn: '2026-12-27', lastCompletedOn: '2026-12-27', latestScore: result.overall, bestScore: result.overall }])
    expect(next.reviewItems).toEqual([{ scenarioId: 's1', stage: 0, dueOn: '2026-12-28', lapses: 0 }])
  })

  it('records demonstrated concept scores from the attempt', () => {
    expect(next.conceptScores).toEqual({ 'alpha-concept': result.overall, 'beta-concept': result.overall, 'gamma-concept': result.overall })
  })

  it('blends repeat attempts without resetting the existing review schedule', () => {
    const advanced = { ...next, reviewItems: [{ scenarioId: 's1', stage: 2, dueOn: '2027-01-05', lapses: 0 }] }
    const again = recordScenarioAttempt(advanced, scenario, { ...result, overall: 5 }, '2026-12-30', 'eval-2')
    expect(again.scenarioProgress[0]).toMatchObject({ attempts: 2, firstCompletedOn: '2026-12-27', lastCompletedOn: '2026-12-30', latestScore: 5, bestScore: 5 })
    expect(again.reviewItems).toEqual(advanced.reviewItems)
    expect(again.conceptScores['alpha-concept']).toBe(Math.round(((result.overall + 5) / 2) * 10) / 10)
  })

  it('does not mutate its input', () => {
    const frozen = structuredClone(base)
    recordScenarioAttempt(base, scenario, result, '2026-12-27', 'eval-1')
    expect(base).toEqual(frozen)
  })
})

describe('recording a retention review', () => {
  const start = recordScenarioAttempt(base, scenario, result, '2026-12-27', 'eval-1')
  const concepts = (s: AppState) => s.conceptScores

  it('advances the review on a pass and raises recalled concepts', () => {
    const next = recordRetentionReview(start, scenario, [true, true, false], '2026-12-28')
    expect(next.reviewItems[0]).toEqual({ scenarioId: 's1', stage: 1, dueOn: '2026-12-31', lapses: 0, lastReviewedOn: '2026-12-28' })
    expect(concepts(next)['alpha-concept']).toBeCloseTo(Math.min(5, (concepts(start)['alpha-concept'] ?? 0) + 0.5))
  })

  it('resets to one day, counts a lapse and lowers the missed concept on a fail', () => {
    const next = recordRetentionReview(start, scenario, [false, false, true], '2026-12-28')
    expect(next.reviewItems[0]).toEqual({ scenarioId: 's1', stage: 0, dueOn: '2026-12-29', lapses: 1, lastReviewedOn: '2026-12-28' })
    expect(concepts(next)['alpha-concept']).toBeCloseTo(Math.max(0, (concepts(start)['alpha-concept'] ?? 0) - 1))
    expect(concepts(next)['beta-concept']).toBeCloseTo(Math.max(0, (concepts(start)['beta-concept'] ?? 0) - 1))
  })

  it('adds five minutes to the weekly budget, capped at 90', () => {
    expect(recordRetentionReview(start, scenario, [true, true, true], '2026-12-28').weeklyUsed).toBe(start.weeklyUsed + 5)
    expect(recordRetentionReview({ ...start, weeklyUsed: 88 }, scenario, [true, true, true], '2026-12-28').weeklyUsed).toBe(90)
  })

  it('ignores a review for a scenario with no schedule', () => {
    expect(recordRetentionReview(base, scenario, [true, true, true], '2026-12-28')).toBe(base)
  })
})
