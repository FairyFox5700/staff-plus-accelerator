import type { ReviewItem, ScenarioProgress, Skill } from '../types'
import type { Curriculum, Scenario } from './curriculum'
import { isSkillDemonstrated } from './engine'
import { dueReviews } from './srs'

export interface SelectionInput {
  curriculum: Curriculum
  skills: Skill[]
  scenarioProgress: ScenarioProgress[]
  reviewItems: ReviewItem[]
  /** Demonstrated proficiency (0–5) per concept slug. */
  conceptScores: Record<string, number>
  /** ISO date `YYYY-MM-DD` supplied by the caller's clock. */
  today: string
  /** Scenario ids that must not be returned, for example items already planned. */
  exclude?: string[]
}

export interface Selection {
  scenario: Scenario
  kind: 'new' | 'review'
  skillId?: string
  /** Plain-language explanation shown to the learner. */
  reason: string
}

export const conceptLabel = (conceptId: string) => conceptId.replace(/-/g, ' ')

const gapOf = (skill: Skill) => Math.round((skill.target - skill.score) * 1e6) / 1e6
const round1 = (n: number) => Math.round(n * 10) / 10

/**
 * Ranks every scenario the learner may be offered, best first.
 * 1. Scenarios whose spaced-repetition review is due (most overdue first, then id).
 * 2. Uncompleted scenarios, ordered by the biggest active skill gap, then the lowest
 *    demonstrated concept, then the mean concept score, then topic order, then id.
 * Completed scenarios are never returned unless their review is due. Skills that are
 * already demonstrated are skipped. Concepts without evidence fall back to the skill's
 * demonstrated score. The result depends only on the input values, not on array order.
 */
export function rankScenarios(input: SelectionInput): Selection[] {
  const { curriculum, skills, scenarioProgress, reviewItems, conceptScores, today } = input
  const excluded = new Set(input.exclude ?? [])
  const byId = new Map(curriculum.scenarios.map(s => [s.id, s]))
  const completed = new Set(scenarioProgress.map(p => p.scenarioId))
  const topicOrder = new Map(curriculum.topics.map(t => [t.id, t]))

  const reviews: Selection[] = []
  for (const item of dueReviews(reviewItems, today)) {
    const scenario = byId.get(item.scenarioId)
    if (!scenario || excluded.has(scenario.id) || !completed.has(scenario.id)) continue
    reviews.push({
      scenario,
      kind: 'review',
      skillId: topicOrder.get(scenario.topicId)?.skillId,
      reason: `Review due since ${item.dueOn} (review ${item.stage + 1} of 5). Recalling this scenario now keeps the concepts from fading.`,
    })
  }

  const activeSkills = skills
    .filter(s => !isSkillDemonstrated(s))
    .sort((a, b) => gapOf(b) - gapOf(a) || a.id.localeCompare(b.id))
  const skillById = new Map(activeSkills.map((s, rank) => [s.id, { skill: s, rank }]))

  const candidates = curriculum.scenarios
    .filter(s => !completed.has(s.id) && !excluded.has(s.id))
    .flatMap(scenario => {
      const topic = topicOrder.get(scenario.topicId)
      const entry = topic && skillById.get(topic.skillId)
      if (!topic || !entry) return []
      const scores = scenario.concepts.map(c => ({ concept: c, score: conceptScores[c] ?? entry.skill.demonstrated }))
      const lowest = scores.reduce((best, cur) => (cur.score < best.score || (cur.score === best.score && cur.concept < best.concept) ? cur : best))
      const mean = scores.reduce((sum, s) => sum + s.score, 0) / scores.length
      return [{ scenario, topic, entry, lowest, mean }]
    })
    .sort((a, b) =>
      gapOf(b.entry.skill) - gapOf(a.entry.skill) ||
      a.lowest.score - b.lowest.score ||
      a.mean - b.mean ||
      a.topic.order - b.topic.order ||
      a.scenario.id.localeCompare(b.scenario.id))

  const fresh: Selection[] = candidates.map(({ scenario, entry, lowest }) => {
    const { skill, rank } = entry
    const gapText = `${skill.name} is your ${rank === 0 ? 'largest' : 'next'} active gap (${skill.score.toFixed(1)} of ${skill.target.toFixed(1)}).`
    return {
      scenario,
      kind: 'new',
      skillId: skill.id,
      reason: `${gapText} “${conceptLabel(lowest.concept)}” is your lowest demonstrated concept in this scenario (${round1(lowest.score).toFixed(1)} of 5).`,
    }
  })

  return [...reviews, ...fresh]
}

export function selectNextScenario(input: SelectionInput): Selection | null {
  return rankScenarios(input)[0] ?? null
}
