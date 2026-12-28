import type { Scenario } from './curriculum'
import type { EvaluationScore } from '../types'
import type { AppState, ScenarioProgress } from '../types'
import { REVIEW_MINUTES, WEEKLY_BUDGET_MINUTES } from './planning'
import { MAX_ACHIEVEMENTS, MAX_EVALUATIONS, MAX_TEXT } from './limits'
import { gradeRetention, recordReview, scheduleFirstReview } from './srs'

const round1 = (n: number) => Math.round(n * 10) / 10
const clampScore = (n: number) => Math.min(5, Math.max(0, n))
/** Neutral starting point for a concept with no evidence when a review result arrives. */
const NEUTRAL_CONCEPT_SCORE = 2.5

export interface AttemptResult {
  overall: number
  scores: EvaluationScore[]
  feedback: string
}

export function recordScenarioAttempt(state: AppState, scenario: Scenario, result: AttemptResult, today: string, evaluationId: string): AppState {
  const previous = state.scenarioProgress.find(p => p.scenarioId === scenario.id)
  const progress: ScenarioProgress = previous
    ? { ...previous, attempts: previous.attempts + 1, lastCompletedOn: today, latestScore: result.overall, bestScore: Math.max(previous.bestScore, result.overall) }
    : { scenarioId: scenario.id, attempts: 1, firstCompletedOn: today, lastCompletedOn: today, latestScore: result.overall, bestScore: result.overall }

  const conceptScores = { ...state.conceptScores }
  for (const concept of scenario.concepts) {
    const prior = conceptScores[concept]
    conceptScores[concept] = prior === undefined ? result.overall : round1((prior + result.overall) / 2)
  }

  return {
    ...state,
    // Newest first; once the history is full the oldest entries fall off so the state stays savable.
    evaluations: [{ id: evaluationId, scenarioId: scenario.id, date: today, title: scenario.title, overall: result.overall, summary: result.feedback, scores: result.scores }, ...state.evaluations].slice(0, MAX_EVALUATIONS),
    scenarioProgress: [...state.scenarioProgress.filter(p => p.scenarioId !== scenario.id), progress],
    reviewItems: state.reviewItems.some(r => r.scenarioId === scenario.id) ? state.reviewItems : [...state.reviewItems, scheduleFirstReview(scenario.id, today)],
    conceptScores,
    completedExercises: state.completedExercises + 1,
    weeklyUsed: Math.min(WEEKLY_BUDGET_MINUTES, state.weeklyUsed + scenario.estimatedMinutes),
  }
}

/** `recalled[i]` is whether the learner recalled retention question i. Missed concepts drop by 1, recalled ones rise by 0.5. */
export function recordRetentionReview(state: AppState, scenario: Scenario, recalled: boolean[], today: string): AppState {
  const item = state.reviewItems.find(r => r.scenarioId === scenario.id)
  if (!item) return state

  const conceptScores = { ...state.conceptScores }
  scenario.retentionQuestions.forEach((question, i) => {
    const prior = conceptScores[question.conceptId] ?? NEUTRAL_CONCEPT_SCORE
    conceptScores[question.conceptId] = round1(clampScore(prior + (recalled[i] ? 0.5 : -1)))
  })

  return {
    ...state,
    reviewItems: state.reviewItems.map(r => (r === item ? recordReview(item, gradeRetention(recalled), today) : r)),
    conceptScores,
    weeklyUsed: Math.min(WEEKLY_BUDGET_MINUTES, state.weeklyUsed + REVIEW_MINUTES),
    weeklyReviewMinutes: Math.min(WEEKLY_BUDGET_MINUTES, state.weeklyReviewMinutes + REVIEW_MINUTES),
  }
}

/** Logs self-reported workplace impact. Blank evidence is ignored; text and history are kept within the stored bounds. */
export function recordWorkplaceImpact(state: AppState, detail: string, today: string, id: string): AppState {
  if (!detail.trim()) return state
  const achievement = { id, type: 'impact' as const, title: 'Workplace application', detail: detail.slice(0, MAX_TEXT), date: today }
  return { ...state, achievements: [achievement, ...state.achievements].slice(0, MAX_ACHIEVEMENTS) }
}
