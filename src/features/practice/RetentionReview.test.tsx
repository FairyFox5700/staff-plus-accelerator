// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import App from '../../App'
import { STATE_KEY, STATE_VERSION } from '../../domain/persistence'
import { initialState } from '../../data'
import { scenarioById } from '../../content/curriculum'
import { MemoryStorage } from '../../test/memoryStorage'
import type { AppState } from '../../types'

const clock = { now: () => '2026-12-27T10:00:00.000Z', today: () => '2026-12-27' }
const scenario = scenarioById('cloud-cost-reduction')!
let storage: MemoryStorage

const done = { scenarioId: 'cloud-cost-reduction', attempts: 1, firstCompletedOn: '2026-12-20', lastCompletedOn: '2026-12-20', latestScore: 3, bestScore: 3 }
const seed = (patch: Partial<AppState>) => storage.setItem(STATE_KEY, JSON.stringify({ version: STATE_VERSION, savedAt: '2026-12-27T09:00:00.000Z', state: { ...initialState, ...patch } }))
const seedDue = (dueOn = '2026-12-26', extra: Partial<AppState> = {}) => seed({ scenarioProgress: [done], reviewItems: [{ scenarioId: 'cloud-cost-reduction', stage: 1, dueOn, lapses: 0 }], ...extra })
const open = () => { window.location.hash = '#/practice/cloud-cost-reduction'; return render(<App storage={storage} clock={clock} />) }
const stored = () => JSON.parse(storage.getItem(STATE_KEY)!).state as AppState
const questionGroups = () => screen.getAllByRole('group', { name: /^Question \d/ })
const grade = (index: number, recalled: boolean) => {
  const group = questionGroups()[index]
  fireEvent.click(within(group).getByRole('button', { name: /reveal answer/i }))
  fireEvent.click(within(group).getByRole('button', { name: recalled ? /i recalled it/i : /i missed it/i }))
}

beforeEach(() => { storage = new MemoryStorage(); window.location.hash = '' })
afterEach(() => cleanup())

describe('retention review', () => {
  it('opens a due review with three questions and no answers showing', () => {
    seedDue()
    open()
    expect(screen.getByRole('heading', { level: 1, name: /retention review/i })).toBeTruthy()
    expect(screen.getByText(/cloud cost-saving project/i)).toBeTruthy()
    expect(questionGroups()).toHaveLength(3)
    for (const q of scenario.retentionQuestions) {
      expect(screen.getByText(q.question)).toBeTruthy()
      expect(screen.queryByText(q.answer)).toBeNull()
    }
    expect(screen.queryByText(scenario.modelAnswer.recommendation)).toBeNull()
  })

  it('reveals the answer and explanation for one question at a time', () => {
    seedDue()
    open()
    fireEvent.click(within(questionGroups()[0]).getByRole('button', { name: /reveal answer/i }))
    expect(screen.getByText(scenario.retentionQuestions[0].answer)).toBeTruthy()
    expect(screen.getByText(scenario.retentionQuestions[0].explanation)).toBeTruthy()
    expect(screen.queryByText(scenario.retentionQuestions[1].answer)).toBeNull()
  })

  it('requires every question to be graded before the review can be finished', () => {
    seedDue()
    open()
    const finish = screen.getByRole('button', { name: /finish review/i }) as HTMLButtonElement
    expect(finish.disabled).toBe(true)
    grade(0, true)
    grade(1, true)
    expect(finish.disabled).toBe(true)
    grade(2, false)
    expect(finish.disabled).toBe(false)
  })

  it('advances the schedule after a pass and records the time and concept change', () => {
    seedDue('2026-12-26', { conceptScores: { 'fully-loaded-cost': 3, 'payback-period': 3, 'savings-realisation': 3 } })
    open()
    grade(0, true); grade(1, true); grade(2, false)
    fireEvent.click(screen.getByRole('button', { name: /finish review/i }))
    expect(screen.getByRole('status').textContent).toMatch(/passed/i)
    expect(screen.getByText(/next review: 2027-01-03/i)).toBeTruthy()
    const state = stored()
    expect(state.reviewItems).toEqual([{ scenarioId: 'cloud-cost-reduction', stage: 2, dueOn: '2027-01-03', lapses: 0, lastReviewedOn: '2026-12-27' }])
    expect(state.weeklyUsed).toBe(40)
    expect(state.conceptScores).toMatchObject({ 'fully-loaded-cost': 3.5, 'payback-period': 3.5, 'savings-realisation': 2 })
  })

  it('resets to one day after a failed review and counts the lapse', () => {
    seedDue()
    open()
    grade(0, false); grade(1, false); grade(2, true)
    fireEvent.click(screen.getByRole('button', { name: /finish review/i }))
    expect(screen.getByRole('status').textContent).toMatch(/not yet/i)
    expect(stored().reviewItems[0]).toMatchObject({ stage: 0, dueOn: '2026-12-28', lapses: 1 })
  })

  it('stops offering the scenario once the review is done', () => {
    seedDue()
    open()
    grade(0, true); grade(1, true); grade(2, true)
    fireEvent.click(screen.getByRole('button', { name: /finish review/i }))
    fireEvent.click(screen.getByRole('button', { name: /back to dashboard/i }))
    const card = screen.getByRole('region', { name: /today’s session/i })
    expect(within(card).queryByRole('button', { name: /start review/i })).toBeNull()
  })

  it('does not double count when finished twice', () => {
    seedDue()
    open()
    grade(0, true); grade(1, true); grade(2, true)
    const finish = screen.getByRole('button', { name: /finish review/i })
    fireEvent.click(finish)
    fireEvent.click(finish)
    expect(stored().weeklyUsed).toBe(40)
  })

  it('shows the full scenario, not a review, when the scenario is completed but not yet due', () => {
    seedDue('2026-12-30')
    open()
    expect(screen.getByRole('heading', { level: 1, name: /cloud cost-saving project/i })).toBeTruthy()
    expect(screen.getByRole('button', { name: /build my recommendation/i })).toBeTruthy()
  })
})
