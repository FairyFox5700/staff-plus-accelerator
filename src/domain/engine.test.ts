import { describe, expect, it } from 'vitest'
import { biggestGap, evaluateResponse, recommendResources } from './engine'
import { resources, skills } from '../data'

describe('resource recommendation engine', () => {
  it('finds the largest skill gap', () => expect(biggestGap(skills).id).toBe('business'))
  it('returns at most two free, practical, uncompleted resources', () => {
    const result = recommendResources(skills, resources, [{ resourceId:'dora', status:'saved' }])
    expect(result.length).toBeLessThanOrEqual(2)
    expect(result.every(r => r.resource.access === 'Free' && r.resource.practical)).toBe(true)
  })
  it('is deterministic', () => expect(recommendResources(skills, resources, [])).toEqual(recommendResources(skills, resources, [])))
})

describe('demo evaluator', () => {
  it('scores all six dimensions within 1–5', () => {
    const result = evaluateResponse('I recommend a two-week experiment. Measure conversion and cost, compare the alternative, and align Product and Finance before the decision.')
    expect(result.scores).toHaveLength(6)
    expect(result.scores.every(s => s.score >= 1 && s.score <= 5)).toBe(true)
  })
  it('is deterministic', () => expect(evaluateResponse('test')).toEqual(evaluateResponse('test')))
})
