import { describe, expect, it } from 'vitest'
import { rankScenarios, selectNextScenario } from './selection'
import type { SelectionInput } from './selection'
import { TOPICS } from './curriculum'
import type { Curriculum } from './curriculum'
import { skills } from '../data'
import { makeScenario } from '../test/fixtures'

const scenario = (id: string, topicId: string, concepts: [string, string, string] = ['c-one', 'c-two', 'c-three']) =>
  makeScenario(id, topicId, {
    concepts,
    retentionQuestions: concepts.map((conceptId, i) => ({ id: `${id}-q${i}`, conceptId, question: 'Question text here?', answer: 'Answer text here.', explanation: 'Explanation text here.' })),
  })

const curriculum: Curriculum = {
  version: 'test',
  topics: TOPICS,
  scenarios: [
    scenario('a-business-1', 'business-value', ['value-a', 'value-b', 'value-c']),
    scenario('a-business-2', 'roi-cost', ['roi-a', 'roi-b', 'roi-c']),
    scenario('b-strategy-1', 'prioritisation', ['prio-a', 'prio-b', 'prio-c']),
    scenario('c-exec-1', 'tradeoff-communication', ['comm-a', 'comm-b', 'comm-c']),
    scenario('d-influence-1', 'senior-influence', ['inf-a', 'inf-b', 'inf-c']),
  ],
}

const input = (overrides: Partial<SelectionInput> = {}): SelectionInput => ({
  curriculum, skills, scenarioProgress: [], reviewItems: [], conceptScores: {}, today: '2026-12-27', ...overrides,
})

const completed = (scenarioId: string) => ({ scenarioId, attempts: 1, firstCompletedOn: '2026-12-01', lastCompletedOn: '2026-12-01', latestScore: 3, bestScore: 3 })

describe('adaptive scenario selection', () => {
  it('chooses from the topic mapped to the biggest active skill gap', () => {
    const pick = selectNextScenario(input())
    expect(pick?.kind).toBe('new')
    expect(pick?.skillId).toBe('business')
    expect(['a-business-1', 'a-business-2']).toContain(pick?.scenario.id)
  })

  it('prefers the scenario holding the lowest demonstrated concept within the gap', () => {
    expect(selectNextScenario(input({ conceptScores: { 'roi-b': 1.0 } }))?.scenario.id).toBe('a-business-2')
    expect(selectNextScenario(input({ conceptScores: { 'value-c': 0.5, 'roi-b': 1.0 } }))?.scenario.id).toBe('a-business-1')
  })

  it('uses the skill demonstrated score as the prior for concepts with no evidence', () => {
    const businessDemonstrated = skills.find(s => s.id === 'business')!.demonstrated
    const pick = selectNextScenario(input({ conceptScores: { 'value-a': businessDemonstrated + 1, 'value-b': businessDemonstrated + 1, 'value-c': businessDemonstrated + 1 } }))
    expect(pick?.scenario.id).toBe('a-business-2')
  })

  it('never returns a completed scenario unless its review is due', () => {
    const progress = [completed('a-business-1'), completed('a-business-2')]
    const pick = selectNextScenario(input({ scenarioProgress: progress, reviewItems: [{ scenarioId: 'a-business-1', stage: 0, dueOn: '2026-12-28', lapses: 0 }] }))
    expect(pick?.scenario.id).toBe('b-strategy-1')
    const all = rankScenarios(input({ scenarioProgress: progress, reviewItems: [] }))
    expect(all.map(s => s.scenario.id)).not.toContain('a-business-1')
    expect(all.map(s => s.scenario.id)).not.toContain('a-business-2')
  })

  it('returns a completed scenario as a review when its review is due, ahead of new work', () => {
    const pick = selectNextScenario(input({ scenarioProgress: [completed('a-business-1')], reviewItems: [{ scenarioId: 'a-business-1', stage: 1, dueOn: '2026-12-27', lapses: 0 }] }))
    expect(pick?.kind).toBe('review')
    expect(pick?.scenario.id).toBe('a-business-1')
    expect(pick?.reason).toContain('Review due')
  })

  it('orders due reviews most overdue first with scenario id as the tie-break', () => {
    const progress = ['a-business-1', 'a-business-2', 'b-strategy-1'].map(completed)
    const reviews = [
      { scenarioId: 'b-strategy-1', stage: 0, dueOn: '2026-12-20', lapses: 0 },
      { scenarioId: 'a-business-2', stage: 0, dueOn: '2026-12-25', lapses: 0 },
      { scenarioId: 'a-business-1', stage: 0, dueOn: '2026-12-25', lapses: 0 },
    ]
    const order = rankScenarios(input({ scenarioProgress: progress, reviewItems: reviews })).filter(s => s.kind === 'review').map(s => s.scenario.id)
    expect(order).toEqual(['b-strategy-1', 'a-business-1', 'a-business-2'])
  })

  it('is deterministic and independent of manifest ordering', () => {
    const forward = rankScenarios(input()).map(s => s.scenario.id)
    const reversed = rankScenarios(input({ curriculum: { ...curriculum, scenarios: [...curriculum.scenarios].reverse() } })).map(s => s.scenario.id)
    expect(reversed).toEqual(forward)
    expect(rankScenarios(input())).toEqual(rankScenarios(input()))
  })

  it('breaks complete ties by topic order and then scenario id', () => {
    const tied: Curriculum = { ...curriculum, scenarios: [scenario('zz-late', 'business-value', ['t-a', 't-b', 't-c']), scenario('aa-early', 'business-value', ['u-a', 'u-b', 'u-c']), scenario('mm-roi', 'roi-cost', ['v-a', 'v-b', 'v-c'])] }
    expect(rankScenarios(input({ curriculum: tied })).map(s => s.scenario.id)).toEqual(['aa-early', 'zz-late', 'mm-roi'])
  })

  it('applies the demonstrated-skill stop rule to scenario topics', () => {
    const demonstrated = skills.map(s => (s.id === 'business' ? { ...s, demonstrated: s.target, impact: s.target } : s))
    const ids = rankScenarios(input({ skills: demonstrated })).map(s => s.scenario.id)
    expect(ids).not.toContain('a-business-1')
    expect(ids[0]).toBe('b-strategy-1')
  })

  it('honours an exclusion list and returns null when nothing is eligible', () => {
    expect(selectNextScenario(input({ exclude: ['a-business-1', 'a-business-2'] }))?.scenario.id).toBe('b-strategy-1')
    expect(selectNextScenario(input({ exclude: curriculum.scenarios.map(s => s.id) }))).toBeNull()
  })

  it('explains the choice with the gap and the lowest concept', () => {
    const pick = selectNextScenario(input({ conceptScores: { 'roi-b': 1.0 } }))
    expect(pick?.reason).toContain('Business impact')
    expect(pick?.reason).toContain('roi b')
  })
})
