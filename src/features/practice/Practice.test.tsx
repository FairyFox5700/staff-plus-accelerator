// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import App from '../../App'
import { STATE_KEY } from '../../domain/persistence'
import { MemoryStorage } from '../../test/memoryStorage'
import type { AppState } from '../../types'

const clock = { now: () => '2026-12-27T10:00:00.000Z', today: () => '2026-12-27' }
const ANSWER = 'I recommend a two-week experiment first. Measure the monthly cost of misrouted tickets, compare the alternative of doing nothing, and align Product and Finance on a decision threshold before funding six weeks.'
const MODEL_ANSWER_TEXT = 'Do not fund six weeks yet. Fund a two-week measurement and experiment phase.'
let storage: MemoryStorage

const open = (hash: string) => { window.location.hash = hash; return render(<App storage={storage} clock={clock} />) }
const stored = () => JSON.parse(storage.getItem(STATE_KEY)!).state as AppState
const startAttempt = () => fireEvent.click(screen.getByRole('button', { name: /build my recommendation/i }))
const type = (text: string) => fireEvent.change(screen.getByRole('textbox', { name: /your response/i }), { target: { value: text } })

beforeEach(() => { storage = new MemoryStorage(); window.location.hash = '' })
afterEach(() => cleanup())

describe('practice scenario flow', () => {
  it('shows the brief for the deep-linked scenario with context, constraints and time', () => {
    open('#/practice/ai-routing-investment')
    expect(screen.getByRole('heading', { level: 1, name: 'Should we invest in improving the AI routing system?' })).toBeTruthy()
    expect(screen.getByText(/only 72% accurate/)).toBeTruthy()
    expect(screen.getByText(/120,000 tickets\/month/)).toBeTruthy()
    expect(screen.getByText('Competing reliability work is already planned for the same people.')).toBeTruthy()
    expect(screen.getByText('20 MIN')).toBeTruthy()
  })

  it('uses a different scenario when a different one is requested', () => {
    open('#/practice/cloud-cost-reduction')
    expect(screen.getByRole('heading', { level: 1, name: /cloud cost-saving project/i })).toBeTruthy()
    expect(screen.queryByText(/72% accurate/)).toBeNull()
  })

  it('opens the recommended scenario when no scenario is named', () => {
    open('#/practice')
    expect(screen.getByRole('heading', { level: 1, name: 'Should we invest in improving the AI routing system?' })).toBeTruthy()
  })

  it('says so, and links to the library, when the scenario id is unknown', () => {
    open('#/practice/no-such-scenario')
    expect(screen.getByRole('alert').textContent).toMatch(/could not find that scenario/i)
    expect(screen.getByRole('button', { name: /open scenario library/i })).toBeTruthy()
  })

  it('gates submission on a minimum of 25 words and keeps the model answer locked', () => {
    open('#/practice/ai-routing-investment')
    expect(screen.queryByText(MODEL_ANSWER_TEXT)).toBeNull()
    startAttempt()
    const submit = screen.getByRole('button', { name: /submit for assessment/i }) as HTMLButtonElement
    expect(submit.disabled).toBe(true)
    type('Too short to assess.')
    expect(submit.disabled).toBe(true)
    type(ANSWER)
    expect(submit.disabled).toBe(false)
    expect(screen.getByText(/aim for 80–180/)).toBeTruthy()
    expect(screen.getByText(/the model answer remains locked until you submit/i)).toBeTruthy()
    expect(screen.queryByText(MODEL_ANSWER_TEXT)).toBeNull()
  })

  it('assesses with the labelled heuristic, keeps the answer locked and records the attempt', async () => {
    open('#/practice/ai-routing-investment')
    startAttempt()
    type(ANSWER)
    fireEvent.click(screen.getByRole('button', { name: /submit for assessment/i }))
    expect(await screen.findByText('DEMO EVALUATOR · HEURISTIC')).toBeTruthy()
    expect(screen.getByText(/transparent keyword and structure heuristics/i)).toBeTruthy()
    expect(screen.getAllByText(/\/5$/).length).toBeGreaterThanOrEqual(6)
    expect(screen.queryByText(MODEL_ANSWER_TEXT)).toBeNull()

    const state = stored()
    expect(state.evaluations[0]).toMatchObject({ scenarioId: 'ai-routing-investment', date: '2026-12-27', title: 'Should we invest in improving the AI routing system?' })
    expect(state.scenarioProgress.map(p => p.scenarioId)).toEqual(['ai-routing-investment'])
    expect(state.reviewItems).toEqual([{ scenarioId: 'ai-routing-investment', stage: 0, dueOn: '2026-12-28', lapses: 0 }])
    expect(state.weeklyUsed).toBe(55)
    expect(state.completedExercises).toBe(8)
  })

  it('reveals the model answer, rubric anchors, workplace exercise and review date only after assessment', async () => {
    open('#/practice/ai-routing-investment')
    startAttempt()
    type(ANSWER)
    fireEvent.click(screen.getByRole('button', { name: /submit for assessment/i }))
    fireEvent.click(await screen.findByRole('button', { name: /reveal model answer/i }))
    expect(screen.getByText(MODEL_ANSWER_TEXT)).toBeTruthy()
    expect(screen.getByText(ANSWER)).toBeTruthy()
    const rubric = screen.getByRole('region', { name: /what excellent looks like/i })
    expect(within(rubric).getAllByRole('listitem')).toHaveLength(6)
    const exercise = screen.getByRole('region', { name: /apply it at work/i })
    expect(within(exercise).getByText('Put a baseline under one improvement request')).toBeTruthy()
    expect(screen.getByText(/first retention review is due 2026-12-28/i)).toBeTruthy()
  })

  it('never offers the finished scenario again on the dashboard until its review is due', async () => {
    open('#/practice/ai-routing-investment')
    startAttempt()
    type(ANSWER)
    fireEvent.click(screen.getByRole('button', { name: /submit for assessment/i }))
    await screen.findByText('DEMO EVALUATOR · HEURISTIC')
    fireEvent.click(screen.getAllByRole('button', { name: /^Dashboard$/ })[0])
    const card = screen.getByRole('region', { name: /today’s session/i })
    expect(within(card).queryByText('Should we invest in improving the AI routing system?')).toBeNull()
  })

  it('does not double count when the submit button is activated twice', async () => {
    open('#/practice/ai-routing-investment')
    startAttempt()
    type(ANSWER)
    const submit = screen.getByRole('button', { name: /submit for assessment/i })
    fireEvent.click(submit)
    fireEvent.click(submit)
    await screen.findByText('DEMO EVALUATOR · HEURISTIC')
    expect(stored().completedExercises).toBe(8)
    expect(stored().evaluations.filter(e => e.scenarioId === 'ai-routing-investment')).toHaveLength(1)
  })
})

describe('practice focus management', () => {
  it('moves focus to the response box when the attempt starts', () => {
    open('#/practice/ai-routing-investment')
    startAttempt()
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: /your response/i }))
  })

  it('moves focus to the assessment, then to the comparison, as the phases advance', async () => {
    open('#/practice/ai-routing-investment')
    startAttempt()
    type(ANSWER)
    fireEvent.click(screen.getByRole('button', { name: /submit for assessment/i }))
    await screen.findByText('DEMO EVALUATOR · HEURISTIC')
    expect(document.activeElement?.textContent).toMatch(/^DEMO EVALUATOR · HEURISTICAssessment:/)
    fireEvent.click(screen.getByRole('button', { name: /reveal model answer/i }))
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Your answer compared with the model answer')
  })
})
