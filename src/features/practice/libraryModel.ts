import type { Curriculum, Scenario } from '../../domain/curriculum'
import { daysBetween } from '../../domain/srs'
import type { Difficulty, ReviewItem, ScenarioProgress } from '../../types'

export type LibraryStatus = 'recommended' | 'not-started' | 'review-due' | 'completed'
export type LibraryGroup = 'not-started' | 'review-due' | 'completed'

export interface LibraryFilters {
  topicId: 'all' | string
  difficulty: 'all' | Difficulty
  status: 'all' | LibraryGroup
}

export const ALL_FILTERS: LibraryFilters = { topicId: 'all', difficulty: 'all', status: 'all' }

export interface LibraryInput {
  curriculum: Curriculum
  scenarioProgress: ScenarioProgress[]
  reviewItems: ReviewItem[]
  recommendedId?: string
  today: string
}

export interface LibraryEntry {
  scenario: Scenario
  topicTitle: string
  status: LibraryStatus
  group: LibraryGroup
  statusLabel: string
}

const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`

/** Scenarios in topic order then manifest order, each with learner progress status, after applying the filters. */
export function buildLibrary(input: LibraryInput, filters: LibraryFilters): LibraryEntry[] {
  const { curriculum, scenarioProgress, reviewItems, recommendedId, today } = input
  const topics = new Map(curriculum.topics.map(t => [t.id, t]))
  const completed = new Set(scenarioProgress.map(p => p.scenarioId))
  const reviews = new Map(reviewItems.map(r => [r.scenarioId, r]))

  return curriculum.scenarios
    .map((scenario, index) => ({ scenario, index, topic: topics.get(scenario.topicId) }))
    .sort((a, b) => (a.topic?.order ?? 99) - (b.topic?.order ?? 99) || a.index - b.index)
    .map(({ scenario, topic }): LibraryEntry => {
      const review = reviews.get(scenario.id)
      const base = { scenario, topicTitle: topic?.title ?? 'Unassigned' }
      if (completed.has(scenario.id) && review && review.dueOn <= today) return { ...base, status: 'review-due', group: 'review-due', statusLabel: 'Review due' }
      if (completed.has(scenario.id)) {
        const label = review ? `Completed · review in ${plural(daysBetween(today, review.dueOn), 'day')}` : 'Completed'
        return { ...base, status: 'completed', group: 'completed', statusLabel: label }
      }
      if (scenario.id === recommendedId) return { ...base, status: 'recommended', group: 'not-started', statusLabel: 'Recommended next' }
      return { ...base, status: 'not-started', group: 'not-started', statusLabel: 'Not started' }
    })
    .filter(e =>
      (filters.topicId === 'all' || e.scenario.topicId === filters.topicId) &&
      (filters.difficulty === 'all' || e.scenario.difficulty === filters.difficulty) &&
      (filters.status === 'all' || e.group === filters.status))
}
