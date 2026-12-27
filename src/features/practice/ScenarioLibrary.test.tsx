// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import App from '../../App'
import { STATE_KEY, STATE_VERSION } from '../../domain/persistence'
import { initialState } from '../../data'
import { MemoryStorage } from '../../test/memoryStorage'
import type { AppState } from '../../types'

const clock = { now: () => '2026-12-27T10:00:00.000Z', today: () => '2026-12-27' }
let storage: MemoryStorage

const seed = (patch: Partial<AppState>) => storage.setItem(STATE_KEY, JSON.stringify({ version: STATE_VERSION, savedAt: '2026-12-27T09:00:00.000Z', state: { ...initialState, ...patch } }))
const openLibrary = () => { window.location.hash = '#/practice/library'; return render(<App storage={storage} clock={clock} />) }
const cards = () => screen.getAllByRole('article')
const done = (scenarioId: string) => ({ scenarioId, attempts: 1, firstCompletedOn: '2026-12-20', lastCompletedOn: '2026-12-20', latestScore: 3, bestScore: 3 })
const cardFor = (title: RegExp) => cards().find(c => title.test(c.textContent ?? ''))!

beforeEach(() => { storage = new MemoryStorage(); window.location.hash = '' })
afterEach(() => cleanup())

describe('scenario library', () => {
  it('lists all 20 scenarios with time, difficulty and topic', () => {
    openLibrary()
    expect(screen.getByRole('heading', { level: 1, name: /scenario library/i })).toBeTruthy()
    expect(cards()).toHaveLength(20)
    expect(screen.getByText('20 scenarios')).toBeTruthy()
    const routing = cardFor(/AI routing system/)
    expect(within(routing).getByText('20 min')).toBeTruthy()
    expect(within(routing).getByText('Intermediate')).toBeTruthy()
    expect(within(routing).getByText('Calculating ROI and engineering cost')).toBeTruthy()
  })

  it('filters by topic and by difficulty, combining both', () => {
    openLibrary()
    fireEvent.change(screen.getByRole('combobox', { name: /topic/i }), { target: { value: 'roi-cost' } })
    expect(cards()).toHaveLength(3)
    expect(screen.getByText('3 scenarios')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Advanced' }))
    expect(cards()).toHaveLength(1)
    expect(screen.getByText('1 scenario')).toBeTruthy()
    expect(within(cards()[0]).getByText(/build or buy the search platform/i)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Advanced' }).getAttribute('aria-pressed')).toBe('true')
  })

  it('shows an honest empty state when no scenario matches', () => {
    openLibrary()
    fireEvent.change(screen.getByRole('combobox', { name: /topic/i }), { target: { value: 'business-value' } })
    fireEvent.click(screen.getByRole('button', { name: 'Advanced' }))
    expect(screen.queryAllByRole('article')).toHaveLength(0)
    expect(screen.getByText(/no scenarios match these filters/i)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /clear filters/i }))
    expect(cards()).toHaveLength(20)
  })

  it('shows progress status: recommended, not started, completed and review due', () => {
    seed({
      scenarioProgress: [done('cloud-cost-reduction'), done('quick-wins-vs-foundations')],
      reviewItems: [{ scenarioId: 'cloud-cost-reduction', stage: 1, dueOn: '2026-12-30', lapses: 0 }, { scenarioId: 'quick-wins-vs-foundations', stage: 0, dueOn: '2026-12-26', lapses: 0 }],
    })
    openLibrary()
    expect(within(cardFor(/cloud cost-saving project/)).getByText('Completed · review in 3 days')).toBeTruthy()
    expect(within(cardFor(/twelve quick wins/i)).getByText('Review due')).toBeTruthy()
    expect(within(cardFor(/Build or buy the search platform/)).getByText('Not started')).toBeTruthy()
    // With a review due, the review is the recommendation, so no new scenario is flagged "Recommended next".
    expect(screen.queryByText('Recommended next')).toBeNull()
  })

  it('flags the recommended scenario', () => {
    openLibrary()
    expect(within(cardFor(/AI routing system/)).getByText('Recommended next')).toBeTruthy()
  })

  it('filters by progress status', () => {
    seed({ scenarioProgress: [done('cloud-cost-reduction')], reviewItems: [{ scenarioId: 'cloud-cost-reduction', stage: 1, dueOn: '2026-12-30', lapses: 0 }] })
    openLibrary()
    fireEvent.change(screen.getByRole('combobox', { name: /progress/i }), { target: { value: 'completed' } })
    expect(cards()).toHaveLength(1)
  })

  it('starts a scenario from its card', () => {
    openLibrary()
    fireEvent.click(within(cardFor(/cloud cost-saving project/)).getByRole('button', { name: /start/i }))
    expect(window.location.hash).toBe('#/practice/cloud-cost-reduction')
    expect(screen.getByRole('heading', { level: 1, name: /cloud cost-saving project/i })).toBeTruthy()
  })

  it('labels the action for completed and due scenarios', () => {
    seed({ scenarioProgress: [done('cloud-cost-reduction'), done('quick-wins-vs-foundations')], reviewItems: [{ scenarioId: 'cloud-cost-reduction', stage: 1, dueOn: '2026-12-30', lapses: 0 }, { scenarioId: 'quick-wins-vs-foundations', stage: 0, dueOn: '2026-12-26', lapses: 0 }] })
    openLibrary()
    expect(within(cardFor(/cloud cost-saving project/)).getByRole('button', { name: /practise again/i })).toBeTruthy()
    expect(within(cardFor(/twelve quick wins/i)).getByRole('button', { name: /start review/i })).toBeTruthy()
  })

  it('is reachable from the practice page through section links', () => {
    window.location.hash = '#/practice/ai-routing-investment'
    render(<App storage={storage} clock={clock} />)
    const sections = screen.getByRole('navigation', { name: /practice sections/i })
    expect(within(sections).getByRole('button', { name: /session/i }).getAttribute('aria-current')).toBe('page')
    fireEvent.click(within(sections).getByRole('button', { name: /scenario library/i }))
    expect(window.location.hash).toBe('#/practice/library')
    expect(cards()).toHaveLength(20)
  })

  it('labels every filter control for assistive technology', () => {
    openLibrary()
    expect(screen.getByRole('group', { name: /difficulty/i })).toBeTruthy()
    for (const name of [/topic/i, /progress/i]) expect(screen.getByRole('combobox', { name })).toBeTruthy()
  })
})
