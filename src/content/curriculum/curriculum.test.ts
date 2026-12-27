import { describe, expect, it } from 'vitest'
import { curriculum } from './index'
import { DIMENSIONS, EXPECTED_DISTRIBUTION, TOPICS, validateCurriculum } from '../../domain/curriculum'

const { scenarios } = curriculum

describe('Business Impact curriculum manifest', () => {
  it('validates against the canonical schema with no issues', () => {
    expect(validateCurriculum(curriculum).issues).toEqual([])
  })

  it('contains exactly 20 scenarios distributed 3/3/3/3/2/2/2/2 across the 8 topics', () => {
    expect(scenarios).toHaveLength(20)
    const counts = TOPICS.map(t => scenarios.filter(s => s.topicId === t.id).length)
    expect(counts).toEqual([3, 3, 3, 3, 2, 2, 2, 2])
    expect(counts).toEqual(TOPICS.map(t => EXPECTED_DISTRIBUTION[t.id]))
  })

  it('has unique scenario ids, titles, prompts and retention question ids', () => {
    expect(new Set(scenarios.map(s => s.id)).size).toBe(20)
    expect(new Set(scenarios.map(s => s.title)).size).toBe(20)
    expect(new Set(scenarios.map(s => s.prompt)).size).toBe(20)
    expect(new Set(scenarios.flatMap(s => s.retentionQuestions.map(q => q.id))).size).toBe(60)
  })

  it('gives every scenario the required fields', () => {
    for (const s of scenarios) {
      for (const field of ['title', 'summary', 'prompt', 'context'] as const) expect(s[field].trim().length, `${s.id}.${field}`).toBeGreaterThan(20)
      expect(s.constraints.length, s.id).toBeGreaterThanOrEqual(3)
      expect(s.concepts.length, s.id).toBeGreaterThanOrEqual(3)
      expect(['Beginner', 'Intermediate', 'Advanced']).toContain(s.difficulty)
      expect(Object.values(s.modelAnswer).every(v => v.length > 60), s.id).toBe(true)
      expect(s.workplaceExercise.instructions.length, s.id).toBeGreaterThan(60)
    }
  })

  it('estimates every scenario at 15 to 30 minutes', () => {
    for (const s of scenarios) {
      expect(Number.isInteger(s.estimatedMinutes)).toBe(true)
      expect(s.estimatedMinutes).toBeGreaterThanOrEqual(15)
      expect(s.estimatedMinutes).toBeLessThanOrEqual(30)
    }
  })

  it('has exactly three retention questions per scenario, each tied to a scenario concept', () => {
    for (const s of scenarios) {
      expect(s.retentionQuestions, s.id).toHaveLength(3)
      for (const q of s.retentionQuestions) {
        expect(s.concepts, `${s.id}/${q.id}`).toContain(q.conceptId)
        expect(q.answer.length).toBeGreaterThan(20)
        expect(q.explanation.length).toBeGreaterThan(20)
      }
    }
  })

  it('provides distinct 1–5 behavioural anchors for all six dimensions', () => {
    for (const s of scenarios) {
      expect(s.rubric.map(r => r.dimension)).toEqual([...DIMENSIONS])
      for (const r of s.rubric) {
        expect(r.anchors).toHaveLength(5)
        expect(new Set(r.anchors).size).toBe(5)
      }
    }
  })

  it('spans all three difficulty levels so the library filter is meaningful', () => {
    expect(new Set(scenarios.map(s => s.difficulty))).toEqual(new Set(['Beginner', 'Intermediate', 'Advanced']))
  })

  it('keeps the original AI routing investment decision as a playable scenario', () => {
    const routing = scenarios.find(s => s.id === 'ai-routing-investment')
    expect(routing?.prompt).toContain('72% accurate')
    expect(routing?.estimatedMinutes).toBe(20)
  })
})
