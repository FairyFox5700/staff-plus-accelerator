import { DIMENSIONS, EXPECTED_DISTRIBUTION, TOPICS } from '../domain/curriculum'
import type { Curriculum, Scenario } from '../domain/curriculum'

export const text = (label: string) => `${label} written as a substantive sentence for validation purposes.`

export function makeScenario(id: string, topicId: string, overrides: Partial<Scenario> = {}): Scenario {
  return {
    id,
    topicId,
    title: `Scenario ${id}`,
    summary: text('Summary'),
    prompt: text(`Prompt ${id}`),
    context: text(`Context ${id}`),
    constraints: [text('Constraint one'), text('Constraint two'), text('Constraint three')],
    difficulty: 'Intermediate',
    estimatedMinutes: 20,
    concepts: ['alpha-concept', 'beta-concept', 'gamma-concept'],
    rubric: DIMENSIONS.map(dimension => ({ dimension, anchors: [1, 2, 3, 4, 5].map(level => text(`${dimension} level ${level}`)) as Scenario['rubric'][number]['anchors'] })),
    modelAnswer: { recommendation: text('Recommendation'), reasoning: text('Reasoning'), decisionRule: text('Decision rule'), alignment: text('Alignment') },
    retentionQuestions: [0, 1, 2].map(i => ({ id: `${id}-q${i + 1}`, conceptId: ['alpha-concept', 'beta-concept', 'gamma-concept'][i], question: text('Question'), answer: text('Answer'), explanation: text('Explanation') })),
    workplaceExercise: { title: 'Run it at work', instructions: text('Instructions'), evidenceToCapture: text('Evidence') },
    ...overrides,
  }
}

export function makeCurriculum(): Curriculum {
  const scenarios: Scenario[] = []
  for (const topic of TOPICS) {
    for (let i = 0; i < EXPECTED_DISTRIBUTION[topic.id]; i++) scenarios.push(makeScenario(`${topic.id}-${i + 1}`, topic.id))
  }
  return { version: '2026.12.0', topics: TOPICS, scenarios }
}
