import { describe, expect, it } from 'vitest'
import { initialState, resources } from './data'
import { curriculum } from './content/curriculum'
import { selectNextScenario } from './domain/selection'
import { buildWeeklyPlan } from './domain/planning'

describe('demo seed data', () => {
  it('keeps the 21-resource catalogue', () => expect(resources).toHaveLength(21))

  it('starts with no completed scenarios, no reviews and prior concept evidence', () => {
    expect(initialState.scenarioProgress).toEqual([])
    expect(initialState.reviewItems).toEqual([])
    expect(initialState.conceptScores).toEqual({ 'roi-reasoning': 1.5, 'baseline-cost': 1.5 })
  })

  it('offers the original AI routing scenario first because it targets the weakest demonstrated concepts', () => {
    const pick = selectNextScenario({ curriculum, ...initialState, today: '2026-12-27' })
    expect(pick?.scenario.id).toBe('ai-routing-investment')
    expect(pick?.kind).toBe('new')
  })

  it('plans the first week within the 55 minutes left in the demo budget', () => {
    const plan = buildWeeklyPlan({ curriculum, ...initialState, today: '2026-12-27', usedMinutes: initialState.weeklyUsed })
    expect(plan.remainingMinutes).toBe(55)
    expect(plan.plannedMinutes).toBeLessThanOrEqual(55)
    expect(plan.items[0].scenarioId).toBe('ai-routing-investment')
  })
})
