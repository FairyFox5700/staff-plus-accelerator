// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import App from './App'
import { STATE_KEY, STATE_VERSION } from './domain/persistence'
import { initialState } from './data'
import { MemoryStorage } from './test/memoryStorage'
import type { AppState } from './types'

let today = '2026-12-27'
const clock = { now: () => `${today}T10:00:00.000Z`, today: () => today }
let storage: MemoryStorage

const seed = (patch: Partial<AppState>) => storage.setItem(STATE_KEY, JSON.stringify({ version: STATE_VERSION, savedAt: '2026-12-27T09:00:00.000Z', state: { ...initialState, ...patch } }))
const mount = () => render(<App storage={storage} clock={clock} />)
const stored = () => JSON.parse(storage.getItem(STATE_KEY)!).state as AppState
const sessionCard = () => screen.getByRole('region', { name: /today’s session/i })
const done = (scenarioId: string) => ({ scenarioId, attempts: 1, firstCompletedOn: '2026-12-20', lastCompletedOn: '2026-12-20', latestScore: 3, bestScore: 3 })

beforeEach(() => { storage = new MemoryStorage(); today = '2026-12-27'; window.location.hash = '' })
afterEach(() => cleanup())

describe('the weekly reset is real', () => {
  it('keeps the week’s minutes on Sunday', () => {
    mount()
    expect(screen.getByText('55 min left')).toBeTruthy()
    expect(screen.getByText('RESET MON')).toBeTruthy()
  })

  it('shows a fresh 90 minutes on Monday and saves the new week on the next change', () => {
    today = '2026-12-28'
    mount()
    expect(screen.getByText('90 min left')).toBeTruthy()
    expect(within(screen.getByText('THIS WEEK').closest('article')!).getByText('0')).toBeTruthy()
    fireEvent.click(screen.getAllByRole('button', { name: /^Resources$/ })[0])
    fireEvent.click(screen.getAllByRole('button', { name: /^Save$/ })[0])
    expect(stored()).toMatchObject({ weekStart: '2026-12-28', weeklyUsed: 0 })
  })

  it('migrates progress saved before week tracking without losing its minutes', () => {
    const { weekStart: _w, weeklyReviewMinutes: _r, ...old } = { ...initialState, weeklyUsed: 40 }
    storage.setItem(STATE_KEY, JSON.stringify({ version: STATE_VERSION, savedAt: '2026-12-23T09:00:00.000Z', state: old }))
    mount()
    expect(screen.getByText('50 min left')).toBeTruthy()
    expect(stored().weekStart).toBe('2026-12-21')
  })
})

describe('today’s session respects the remaining weekly budget', () => {
  it('offers Start while the scenario fits', () => {
    seed({ weeklyUsed: 70 })
    mount()
    expect(within(sessionCard()).getByRole('button', { name: /start session/i })).toBeTruthy()
  })

  it('shows a budget-complete state with the reset date instead of Start when the scenario does not fit', () => {
    seed({ weeklyUsed: 80 })
    mount()
    const card = sessionCard()
    expect(within(card).queryByRole('button', { name: /start (session|review)/i })).toBeNull()
    expect(within(card).getByRole('heading', { level: 2 }).textContent).toMatch(/not enough time left/i)
    expect(card.textContent).toMatch(/needs 20 min/i)
    expect(card.textContent).toMatch(/10 min left/i)
    expect(card.textContent).toMatch(/resets on MONDAY, 28 DECEMBER/i)
  })

  it('says the budget is complete when no minutes remain', () => {
    seed({ weeklyUsed: 90 })
    mount()
    const card = sessionCard()
    expect(within(card).queryByRole('button', { name: /start (session|review)/i })).toBeNull()
    expect(within(card).getByRole('heading', { level: 2 }).textContent).toMatch(/budget is complete/i)
    expect(card.textContent).toMatch(/resets on MONDAY, 28 DECEMBER/i)
  })

  it('also withholds a due five-minute review when fewer than five minutes remain', () => {
    seed({ weeklyUsed: 88, scenarioProgress: [done('ai-routing-investment')], reviewItems: [{ scenarioId: 'ai-routing-investment', stage: 0, dueOn: '2026-12-26', lapses: 0 }] })
    mount()
    expect(within(sessionCard()).queryByRole('button', { name: /start review/i })).toBeNull()
  })

  it('offers the session again after the Monday reset', () => {
    seed({ weeklyUsed: 90 })
    today = '2026-12-28'
    mount()
    expect(within(sessionCard()).getByRole('button', { name: /start session/i })).toBeTruthy()
  })
})

describe('retention reviews count toward the weekly plan', () => {
  const dueReviews = () => seed({
    weeklyUsed: 20,
    weeklyReviewMinutes: 10,
    scenarioProgress: [done('ai-routing-investment'), done('cloud-cost-reduction')],
    reviewItems: [{ scenarioId: 'ai-routing-investment', stage: 0, dueOn: '2026-12-26', lapses: 0 }, { scenarioId: 'cloud-cost-reduction', stage: 0, dueOn: '2026-12-26', lapses: 0 }],
  })

  it('stops planning reviews once ten review minutes have been used this week', () => {
    dueReviews()
    mount()
    expect(within(screen.getByRole('region', { name: /this week’s plan/i })).queryByText('Retention review')).toBeNull()
  })

  it('plans them again in the new week', () => {
    dueReviews()
    today = '2026-12-28'
    mount()
    expect(within(screen.getByRole('region', { name: /this week’s plan/i })).getAllByText('Retention review').length).toBeGreaterThan(0)
  })
})

describe('corrupt progress that cannot be set aside', () => {
  it('holds saving, explains why, and recovers when the learner retries', () => {
    storage.setItem(STATE_KEY, '{corrupt')
    storage.failWrites = true
    mount()
    storage.failWrites = false
    const notice = screen.getByRole('status')
    expect(notice.textContent).toMatch(/nothing new will be saved/i)
    expect(within(notice).queryByRole('button', { name: /dismiss/i })).toBeNull()

    fireEvent.click(screen.getAllByRole('button', { name: /^Resources$/ })[0])
    fireEvent.click(screen.getAllByRole('button', { name: /^Save$/ })[0])
    expect(storage.getItem(STATE_KEY)).toBe('{corrupt')
    expect(screen.getByRole('status').textContent).toMatch(/nothing new will be saved/i)

    fireEvent.click(screen.getByRole('button', { name: /try again/i }))
    expect(storage.getItem(storage.quarantined()[0])).toBe('{corrupt')
    expect(stored().resourceProgress.some(p => p.status === 'saved' && p.resourceId !== 'dora')).toBe(true)
    expect(screen.getByRole('status').textContent).toMatch(/set aside, not deleted/i)
  })

  it('keeps holding when the retry cannot write either', () => {
    storage.setItem(STATE_KEY, '{corrupt')
    storage.failWrites = true
    mount()
    fireEvent.click(screen.getByRole('button', { name: /try again/i }))
    expect(storage.getItem(STATE_KEY)).toBe('{corrupt')
    expect(screen.getByRole('status').textContent).toMatch(/nothing new will be saved/i)
  })
})
