import type { Difficulty } from '../types'

export const DIMENSIONS = [
  'Business understanding',
  'Quantitative reasoning',
  'Strategic judgment',
  'Technical judgment',
  'Communication',
  'Influence',
] as const
export type Dimension = (typeof DIMENSIONS)[number]

export const SCENARIO_DIFFICULTIES: readonly Difficulty[] = ['Beginner', 'Intermediate', 'Advanced']
export const MIN_SCENARIO_MINUTES = 15
export const MAX_SCENARIO_MINUTES = 30
export const RETENTION_QUESTION_COUNT = 3
export const TOTAL_SCENARIOS = 20

export interface Topic {
  id: string
  order: number
  title: string
  /** The Staff+ skill (see `skills` in data.ts) whose gap this topic closes. */
  skillId: string
}

/** Five behavioural anchors, index 0 = score 1 … index 4 = score 5. */
export type RubricAnchors = [string, string, string, string, string]

export interface RubricDimension {
  dimension: Dimension
  anchors: RubricAnchors
}

export interface ModelAnswer {
  recommendation: string
  reasoning: string
  decisionRule: string
  alignment: string
}

export interface RetentionQuestion {
  id: string
  conceptId: string
  question: string
  answer: string
  explanation: string
}

export interface WorkplaceExercise {
  title: string
  instructions: string
  evidenceToCapture: string
}

export interface Scenario {
  id: string
  topicId: string
  title: string
  /** One-sentence card description. */
  summary: string
  /** The question the stakeholder asks the learner. */
  prompt: string
  context: string
  constraints: string[]
  difficulty: Difficulty
  estimatedMinutes: number
  /** Concept slugs demonstrated by this scenario. */
  concepts: string[]
  rubric: RubricDimension[]
  modelAnswer: ModelAnswer
  retentionQuestions: RetentionQuestion[]
  workplaceExercise: WorkplaceExercise
}

export interface Curriculum {
  version: string
  topics: Topic[]
  scenarios: Scenario[]
}

export const TOPICS: Topic[] = [
  { id: 'business-value', order: 1, title: 'Understanding business value', skillId: 'business' },
  { id: 'roi-cost', order: 2, title: 'Calculating ROI and engineering cost', skillId: 'business' },
  { id: 'kpis-outcomes', order: 3, title: 'Defining KPIs and measuring outcomes', skillId: 'business' },
  { id: 'prioritisation', order: 4, title: 'Prioritising engineering investments', skillId: 'strategy' },
  { id: 'tradeoff-communication', order: 5, title: 'Communicating technical trade-offs', skillId: 'executive' },
  { id: 'business-cases', order: 6, title: 'Building business cases', skillId: 'business' },
  { id: 'senior-influence', order: 7, title: 'Influencing senior stakeholders', skillId: 'influence' },
  { id: 'strategic-ownership', order: 8, title: 'Owning strategic decisions', skillId: 'strategy' },
]

export const EXPECTED_DISTRIBUTION: Record<string, number> = {
  'business-value': 3,
  'roi-cost': 3,
  'kpis-outcomes': 3,
  prioritisation: 3,
  'tradeoff-communication': 2,
  'business-cases': 2,
  'senior-influence': 2,
  'strategic-ownership': 2,
}

export interface ValidationIssue {
  path: string
  message: string
}

export interface ValidationResult {
  valid: boolean
  issues: ValidationIssue[]
}

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/

export function validateCurriculum(curriculum: Curriculum): ValidationResult {
  const issues: ValidationIssue[] = []
  const add = (path: string, message: string) => issues.push({ path, message })
  const text = (path: string, value: unknown, min: number) => {
    if (typeof value !== 'string' || value.trim().length < min) add(path, `must be a string of at least ${min} characters`)
  }

  const topicIds = new Set(curriculum.topics.map(t => t.id))
  for (const expected of Object.keys(EXPECTED_DISTRIBUTION)) {
    if (!topicIds.has(expected)) add(`topics.${expected}`, 'topic is missing from the manifest')
  }

  if (curriculum.scenarios.length !== TOTAL_SCENARIOS) {
    add('scenarios', `expected exactly ${TOTAL_SCENARIOS} scenarios, found ${curriculum.scenarios.length}`)
  }
  for (const [topicId, expected] of Object.entries(EXPECTED_DISTRIBUTION)) {
    const found = curriculum.scenarios.filter(s => s.topicId === topicId).length
    if (found !== expected) add(`topics.${topicId}`, `expected ${expected} scenarios, found ${found}`)
  }

  const seenIds = new Set<string>()
  const seenTitles = new Set<string>()
  const seenPrompts = new Set<string>()
  const seenQuestionIds = new Set<string>()

  for (const s of curriculum.scenarios) {
    const base = `scenarios.${s.id}`
    if (typeof s.id !== 'string' || !SLUG.test(s.id)) add(`${base}.id`, 'must be a lowercase kebab-case slug')
    if (seenIds.has(s.id)) add(`${base}.id`, 'duplicate id')
    seenIds.add(s.id)
    if (!topicIds.has(s.topicId)) add(`${base}.topicId`, `unknown topic "${s.topicId}"`)

    text(`${base}.title`, s.title, 8)
    text(`${base}.summary`, s.summary, 20)
    text(`${base}.prompt`, s.prompt, 20)
    text(`${base}.context`, s.context, 40)
    if (seenTitles.has(s.title)) add(`${base}.title`, 'duplicate title')
    seenTitles.add(s.title)
    if (seenPrompts.has(s.prompt)) add(`${base}.prompt`, 'duplicate prompt')
    seenPrompts.add(s.prompt)

    if (!Array.isArray(s.constraints) || s.constraints.length < 3 || s.constraints.length > 5) {
      add(`${base}.constraints`, 'expected 3 to 5 constraints')
    }
    ;(s.constraints ?? []).forEach((c, i) => text(`${base}.constraints.${i}`, c, 12))

    if (!SCENARIO_DIFFICULTIES.includes(s.difficulty)) add(`${base}.difficulty`, `must be one of ${SCENARIO_DIFFICULTIES.join(', ')}`)
    if (!Number.isInteger(s.estimatedMinutes) || s.estimatedMinutes < MIN_SCENARIO_MINUTES || s.estimatedMinutes > MAX_SCENARIO_MINUTES) {
      add(`${base}.estimatedMinutes`, `must be an integer from ${MIN_SCENARIO_MINUTES} to ${MAX_SCENARIO_MINUTES}`)
    }

    if (!Array.isArray(s.concepts) || s.concepts.length < 3 || s.concepts.length > 5) add(`${base}.concepts`, 'expected 3 to 5 concepts')
    ;(s.concepts ?? []).forEach((c, i) => { if (!SLUG.test(c)) add(`${base}.concepts.${i}`, 'must be a lowercase kebab-case slug') })
    if (new Set(s.concepts).size !== (s.concepts ?? []).length) add(`${base}.concepts`, 'concepts must be unique')

    if (s.rubric.length !== DIMENSIONS.length) add(`${base}.rubric`, `expected the six dimensions in order, found ${s.rubric.length} entries`)
    s.rubric.forEach((r, i) => {
      if (r.dimension !== DIMENSIONS[i]) add(`${base}.rubric.${i}.dimension`, `expected "${DIMENSIONS[i]}"`)
      if (!Array.isArray(r.anchors) || r.anchors.length !== 5) add(`${base}.rubric.${i}.anchors`, 'expected five anchors for scores 1 to 5')
      ;(r.anchors ?? []).forEach((a, level) => text(`${base}.rubric.${i}.anchors.${level}`, a, 10))
      if (new Set(r.anchors).size !== (r.anchors ?? []).length) add(`${base}.rubric.${i}.anchors`, 'anchors must be distinct')
    })

    for (const key of ['recommendation', 'reasoning', 'decisionRule', 'alignment'] as const) {
      text(`${base}.modelAnswer.${key}`, s.modelAnswer?.[key], 30)
    }

    if (s.retentionQuestions.length !== RETENTION_QUESTION_COUNT) {
      add(`${base}.retentionQuestions`, `expected exactly ${RETENTION_QUESTION_COUNT}, found ${s.retentionQuestions.length}`)
    }
    s.retentionQuestions.forEach((q, i) => {
      const qp = `${base}.retentionQuestions.${i}`
      text(`${qp}.id`, q.id, 3)
      if (seenQuestionIds.has(q.id)) add(`${qp}.id`, 'duplicate question id')
      seenQuestionIds.add(q.id)
      if (!s.concepts.includes(q.conceptId)) add(`${qp}.conceptId`, `must be one of this scenario's concepts`)
      text(`${qp}.question`, q.question, 10)
      text(`${qp}.answer`, q.answer, 10)
      text(`${qp}.explanation`, q.explanation, 10)
    })

    text(`${base}.workplaceExercise.title`, s.workplaceExercise?.title, 8)
    text(`${base}.workplaceExercise.instructions`, s.workplaceExercise?.instructions, 30)
    text(`${base}.workplaceExercise.evidenceToCapture`, s.workplaceExercise?.evidenceToCapture, 10)
  }

  return { valid: issues.length === 0, issues }
}
