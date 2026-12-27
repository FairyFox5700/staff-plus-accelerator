import { describe, expect, it } from 'vitest'
import { DIMENSIONS, EXPECTED_DISTRIBUTION, TOPICS, validateCurriculum } from './curriculum'
import type { Curriculum, Scenario } from './curriculum'
import { makeCurriculum, makeScenario } from '../test/fixtures'

const issuesOf = (c: Curriculum) => validateCurriculum(c).issues.map(i => `${i.path}: ${i.message}`)

describe('curriculum constants', () => {
  it('declares eight topics distributed 3/3/3/3/2/2/2/2', () => {
    expect(TOPICS).toHaveLength(8)
    expect(TOPICS.map(t => EXPECTED_DISTRIBUTION[t.id])).toEqual([3, 3, 3, 3, 2, 2, 2, 2])
  })
  it('uses the six assessment dimensions from the evaluator', () => {
    expect(DIMENSIONS).toEqual(['Business understanding', 'Quantitative reasoning', 'Strategic judgment', 'Technical judgment', 'Communication', 'Influence'])
  })
})

describe('validateCurriculum', () => {
  it('accepts a complete 20-scenario curriculum', () => {
    const result = validateCurriculum(makeCurriculum())
    expect(result.issues).toEqual([])
    expect(result.valid).toBe(true)
  })

  it('rejects a wrong total count', () => {
    const c = makeCurriculum()
    c.scenarios.pop()
    expect(issuesOf(c)).toContain('scenarios: expected exactly 20 scenarios, found 19')
  })

  it('rejects a wrong per-topic distribution even when the total is 20', () => {
    const c = makeCurriculum()
    c.scenarios[0] = { ...c.scenarios[0], topicId: TOPICS[7].id }
    expect(issuesOf(c)).toContain(`topics.${TOPICS[0].id}: expected 3 scenarios, found 2`)
    expect(issuesOf(c)).toContain(`topics.${TOPICS[7].id}: expected 2 scenarios, found 3`)
  })

  it('rejects duplicate ids and unknown topics', () => {
    const c = makeCurriculum()
    c.scenarios[1] = { ...c.scenarios[1], id: c.scenarios[0].id }
    c.scenarios[2] = { ...c.scenarios[2], topicId: 'not-a-topic' }
    const issues = issuesOf(c)
    expect(issues.some(i => i.includes('duplicate id'))).toBe(true)
    expect(issues.some(i => i.includes('unknown topic'))).toBe(true)
  })

  it.each([
    ['empty title', { title: '' }, 'title'],
    ['empty prompt', { prompt: '  ' }, 'prompt'],
    ['empty context', { context: '' }, 'context'],
    ['too few constraints', { constraints: ['only one constraint written out fully'] }, 'constraints'],
    ['bad difficulty', { difficulty: 'Expert' as never }, 'difficulty'],
    ['too few concepts', { concepts: ['one-concept'] }, 'concepts'],
    ['missing exercise instructions', { workplaceExercise: { title: 'x', instructions: '', evidenceToCapture: 'y' } }, 'workplaceExercise.instructions'],
    ['empty model answer section', { modelAnswer: { recommendation: '', reasoning: 'r'.repeat(50), decisionRule: 'd'.repeat(50), alignment: 'a'.repeat(50) } }, 'modelAnswer.recommendation'],
  ])('rejects %s', (_name, override, field) => {
    const c = makeCurriculum()
    c.scenarios[0] = makeScenario(c.scenarios[0].id, c.scenarios[0].topicId, override as Partial<Scenario>)
    expect(issuesOf(c).some(i => i.startsWith(`scenarios.${c.scenarios[0].id}.${field}`))).toBe(true)
  })

  it.each([14, 31, 20.5, 0])('rejects estimatedMinutes of %s', minutes => {
    const c = makeCurriculum()
    c.scenarios[0] = makeScenario(c.scenarios[0].id, c.scenarios[0].topicId, { estimatedMinutes: minutes })
    expect(issuesOf(c).some(i => i.includes('estimatedMinutes'))).toBe(true)
  })

  it('accepts the 15 and 30 minute boundaries', () => {
    const c = makeCurriculum()
    c.scenarios[0] = makeScenario(c.scenarios[0].id, c.scenarios[0].topicId, { estimatedMinutes: 15 })
    c.scenarios[1] = makeScenario(c.scenarios[1].id, c.scenarios[1].topicId, { estimatedMinutes: 30 })
    expect(validateCurriculum(c).valid).toBe(true)
  })

  it('requires exactly three retention questions tied to the scenario concepts', () => {
    const c = makeCurriculum()
    const base = c.scenarios[0]
    c.scenarios[0] = { ...base, retentionQuestions: base.retentionQuestions.slice(0, 2) }
    c.scenarios[1] = { ...c.scenarios[1], retentionQuestions: c.scenarios[1].retentionQuestions.map((q, i) => (i === 0 ? { ...q, conceptId: 'unrelated' } : q)) }
    c.scenarios[2] = { ...c.scenarios[2], retentionQuestions: c.scenarios[2].retentionQuestions.map((q, i) => (i === 0 ? { ...q, answer: '' } : q)) }
    const issues = issuesOf(c)
    expect(issues).toContain(`scenarios.${base.id}.retentionQuestions: expected exactly 3, found 2`)
    expect(issues.some(i => i.startsWith(`scenarios.${c.scenarios[1].id}.retentionQuestions.0.conceptId`))).toBe(true)
    expect(issues.some(i => i.startsWith(`scenarios.${c.scenarios[2].id}.retentionQuestions.0.answer`))).toBe(true)
  })

  it('requires a five-level anchor for each of the six dimensions in canonical order', () => {
    const c = makeCurriculum()
    const base = c.scenarios[0]
    c.scenarios[0] = { ...base, rubric: base.rubric.slice(0, 5) }
    c.scenarios[1] = { ...c.scenarios[1], rubric: c.scenarios[1].rubric.map((r, i) => (i === 2 ? { ...r, anchors: ['', ...r.anchors.slice(1)] as typeof r.anchors } : r)) }
    const issues = issuesOf(c)
    expect(issues).toContain(`scenarios.${base.id}.rubric: expected the six dimensions in order, found 5 entries`)
    expect(issues.some(i => i.startsWith(`scenarios.${c.scenarios[1].id}.rubric.2.anchors.0`))).toBe(true)
  })

  it('is deterministic and reports issues in a stable order', () => {
    const c = makeCurriculum()
    c.scenarios.pop()
    c.scenarios[0] = { ...c.scenarios[0], title: '' }
    expect(validateCurriculum(c)).toEqual(validateCurriculum(c))
  })
})
