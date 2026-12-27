// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import App from './App'
import { STATE_KEY, STATE_VERSION } from './domain/persistence'
import { initialState } from './data'
import { MemoryStorage } from './test/memoryStorage'
import type { AppState } from './types'

const clock = { now: () => '2026-12-27T10:00:00.000Z', today: () => '2026-12-27' }
let storage: MemoryStorage

const seed = (patch: Partial<AppState>) => storage.setItem(STATE_KEY, JSON.stringify({ version: STATE_VERSION, savedAt: '2026-12-27T09:00:00.000Z', state: { ...initialState, ...patch } }))
const mount = () => render(<App storage={storage} clock={clock} />)
const done = (scenarioId: string) => ({ scenarioId, attempts: 1, firstCompletedOn: '2026-12-20', lastCompletedOn: '2026-12-20', latestScore: 3, bestScore: 3 })
const stored = () => JSON.parse(storage.getItem(STATE_KEY)!).state as AppState

beforeEach(() => { storage = new MemoryStorage(); window.location.hash = '' })
afterEach(() => cleanup())

describe('dashboard driven by the curriculum', () => {
  it('offers the scenario chosen by adaptive selection, with its reason and concepts', () => {
    mount()
    const card = screen.getByRole('region', { name: /today’s session/i })
    expect(within(card).getByRole('heading', { level: 2, name: 'Should we invest in improving the AI routing system?' })).toBeTruthy()
    expect(within(card).getByText('20 MIN')).toBeTruthy()
    expect(within(card).getByText(/Business impact is your largest active gap/)).toBeTruthy()
    expect(within(card).getByText('roi reasoning')).toBeTruthy()
  })

  it('stops offering a completed scenario and moves to the next one', () => {
    seed({ scenarioProgress: [done('ai-routing-investment')], reviewItems: [{ scenarioId: 'ai-routing-investment', stage: 0, dueOn: '2026-12-28', lapses: 0 }] })
    mount()
    const card = screen.getByRole('region', { name: /today’s session/i })
    expect(within(card).queryByText('Should we invest in improving the AI routing system?')).toBeNull()
    expect(within(card).getAllByRole('heading', { level: 2 })).toHaveLength(1)
  })

  it('offers a due review instead of new work', () => {
    seed({ scenarioProgress: [done('ai-routing-investment')], reviewItems: [{ scenarioId: 'ai-routing-investment', stage: 0, dueOn: '2026-12-26', lapses: 0 }] })
    mount()
    const card = screen.getByRole('region', { name: /today’s session/i })
    expect(within(card).getByText('5 MIN')).toBeTruthy()
    expect(within(card).getByRole('button', { name: /start review/i })).toBeTruthy()
    expect(within(card).getByText(/Review due since 2026-12-26/)).toBeTruthy()
  })

  it('shows a weekly plan that fits the minutes left this week', () => {
    mount()
    const plan = screen.getByRole('region', { name: /this week’s plan/i })
    const items = within(plan).getAllByRole('listitem')
    expect(items.length).toBeGreaterThan(0)
    expect(within(items[0]).getByText('Should we invest in improving the AI routing system?')).toBeTruthy()
    const minutes = Number(within(plan).getByTestId('plan-total').textContent)
    expect(minutes).toBeLessThanOrEqual(55)
    expect(screen.getByText('55 min left')).toBeTruthy()
  })

  it('tolerates an empty assessment history', () => {
    seed({ evaluations: [] })
    mount()
    expect(screen.getByText(/No assessments yet/)).toBeTruthy()
  })

  it('starting the session opens the selected scenario in Practice', () => {
    mount()
    fireEvent.click(screen.getByRole('button', { name: /start session/i }))
    expect(window.location.hash).toBe('#/practice/ai-routing-investment')
    expect(screen.getByRole('heading', { level: 1, name: 'Should we invest in improving the AI routing system?' })).toBeTruthy()
  })
})

describe('app shell', () => {
  it('quarantines unreadable progress and tells the learner', () => {
    storage.setItem(STATE_KEY, '{broken')
    mount()
    expect(screen.getByRole('status').textContent).toMatch(/could not be read/i)
    expect(storage.quarantined()).toHaveLength(1)
    expect(screen.getByRole('heading', { level: 1, name: /good evening/i })).toBeTruthy()
  })

  it('keeps the 21-resource catalogue', () => {
    mount()
    fireEvent.click(screen.getAllByRole('button', { name: /^Resources$/ })[0])
    expect(screen.getByText(/21 verified resources/)).toBeTruthy()
  })

  it('navigates with the hash so deep links and the back button work', () => {
    window.location.hash = '#/progress'
    mount()
    expect(screen.getByRole('heading', { level: 1, name: /progress means demonstrated skill/i })).toBeTruthy()
    fireEvent.click(screen.getAllByRole('button', { name: /^Learn$/ })[0])
    expect(window.location.hash).toBe('#/learn')
  })

  it('marks the current page for assistive technology', () => {
    mount()
    const nav = screen.getByRole('navigation', { name: 'Main navigation' })
    expect(within(nav).getByRole('button', { name: /dashboard/i }).getAttribute('aria-current')).toBe('page')
  })

  it('persists changes through the versioned store', () => {
    mount()
    fireEvent.click(screen.getAllByRole('button', { name: /^Resources$/ })[0])
    fireEvent.click(screen.getAllByRole('button', { name: /^Save$/ })[0])
    expect(stored().resourceProgress.some(p => p.status === 'saved')).toBe(true)
  })
})

describe('storage failure notices', () => {
  it('explains when browser storage is unavailable and still renders', () => {
    storage.failReads = true
    mount()
    expect(screen.getByRole('status').textContent).toMatch(/storage is unavailable/i)
    expect(screen.getByRole('heading', { level: 1, name: /good evening/i })).toBeTruthy()
  })

  it('warns, and keeps the in-memory change, when saving fails', () => {
    mount()
    storage.failWrites = true
    fireEvent.click(screen.getAllByRole('button', { name: /^Resources$/ })[0])
    fireEvent.click(screen.getAllByRole('button', { name: /^Save$/ })[0])
    expect(screen.getByRole('status').textContent).toMatch(/could not be saved/i)
    expect(screen.getAllByText('Saved ✓')).toHaveLength(2) // the seeded "dora" save plus the new one
  })

  it('lets the learner dismiss a notice', () => {
    storage.setItem(STATE_KEY, '{broken')
    mount()
    fireEvent.click(screen.getByRole('button', { name: /dismiss/i }))
    expect(screen.queryByRole('status')).toBeNull()
  })
})
