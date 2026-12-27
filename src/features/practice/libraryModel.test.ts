import { describe, expect, it } from 'vitest'
import { ALL_FILTERS, buildLibrary } from './libraryModel'
import type { LibraryInput } from './libraryModel'
import { curriculum } from '../../content/curriculum'

const done = (scenarioId: string) => ({ scenarioId, attempts: 1, firstCompletedOn: '2026-12-20', lastCompletedOn: '2026-12-20', latestScore: 3, bestScore: 3 })
const base: LibraryInput = { curriculum, scenarioProgress: [], reviewItems: [], recommendedId: 'ai-routing-investment', today: '2026-12-27' }
const find = (input: LibraryInput, id: string) => buildLibrary(input, ALL_FILTERS).find(e => e.scenario.id === id)!

describe('scenario library model', () => {
  it('lists all 20 scenarios in topic then manifest order when unfiltered', () => {
    const entries = buildLibrary(base, ALL_FILTERS)
    expect(entries).toHaveLength(20)
    expect(entries.map(e => e.scenario.id)).toEqual(curriculum.scenarios.map(s => s.id))
  })

  it('filters by topic with the manifest’s 3/3/3/3/2/2/2/2 counts', () => {
    const counts = curriculum.topics.map(t => buildLibrary(base, { ...ALL_FILTERS, topicId: t.id }).length)
    expect(counts).toEqual([3, 3, 3, 3, 2, 2, 2, 2])
  })

  it('filters by difficulty and combines filters with AND', () => {
    const advanced = buildLibrary(base, { ...ALL_FILTERS, difficulty: 'Advanced' })
    expect(advanced.length).toBeGreaterThan(0)
    expect(advanced.every(e => e.scenario.difficulty === 'Advanced')).toBe(true)
    const combined = buildLibrary(base, { ...ALL_FILTERS, topicId: 'roi-cost', difficulty: 'Advanced' })
    expect(combined.map(e => e.scenario.id)).toEqual(['build-vs-buy-search'])
    expect(buildLibrary(base, { ...ALL_FILTERS, topicId: 'business-value', difficulty: 'Advanced' })).toEqual([])
  })

  it('marks the recommended scenario and leaves others not started', () => {
    expect(find(base, 'ai-routing-investment')).toMatchObject({ status: 'recommended', statusLabel: 'Recommended next', group: 'not-started' })
    expect(find(base, 'cloud-cost-reduction')).toMatchObject({ status: 'not-started', statusLabel: 'Not started', group: 'not-started' })
  })

  it('shows completed scenarios with the days until their next review', () => {
    const input = { ...base, scenarioProgress: [done('cloud-cost-reduction')], reviewItems: [{ scenarioId: 'cloud-cost-reduction', stage: 1, dueOn: '2026-12-30', lapses: 0 }] }
    expect(find(input, 'cloud-cost-reduction')).toMatchObject({ status: 'completed', group: 'completed', statusLabel: 'Completed · review in 3 days' })
    const tomorrow = { ...input, reviewItems: [{ scenarioId: 'cloud-cost-reduction', stage: 1, dueOn: '2026-12-28', lapses: 0 }] }
    expect(find(tomorrow, 'cloud-cost-reduction').statusLabel).toBe('Completed · review in 1 day')
  })

  it('flags a completed scenario whose review is due', () => {
    const input = { ...base, scenarioProgress: [done('cloud-cost-reduction')], reviewItems: [{ scenarioId: 'cloud-cost-reduction', stage: 0, dueOn: '2026-12-26', lapses: 0 }] }
    expect(find(input, 'cloud-cost-reduction')).toMatchObject({ status: 'review-due', group: 'review-due', statusLabel: 'Review due' })
  })

  it('filters by progress group', () => {
    const input = { ...base, scenarioProgress: [done('cloud-cost-reduction'), done('quick-wins-vs-foundations')], reviewItems: [{ scenarioId: 'quick-wins-vs-foundations', stage: 0, dueOn: '2026-12-26', lapses: 0 }] }
    expect(buildLibrary(input, { ...ALL_FILTERS, status: 'completed' }).map(e => e.scenario.id)).toEqual(['cloud-cost-reduction'])
    expect(buildLibrary(input, { ...ALL_FILTERS, status: 'review-due' }).map(e => e.scenario.id)).toEqual(['quick-wins-vs-foundations'])
    expect(buildLibrary(input, { ...ALL_FILTERS, status: 'not-started' })).toHaveLength(18)
  })
})
