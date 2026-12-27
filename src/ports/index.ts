import type { Scenario } from '../domain/curriculum'
import type { AppState } from '../types'
import type { LoadResult } from '../domain/persistence'

/** Source of time. Pure domain functions take dates as arguments; only adapters read the clock. */
export interface Clock {
  /** ISO timestamp, for example `2026-12-27T10:00:00.000Z`. */
  now(): string
  /** ISO calendar date in UTC, for example `2026-12-27`. */
  today(): string
}

export interface IdGenerator {
  next(): string
}

/** Persistence boundary. The local adapter ships today; a Supabase adapter must satisfy the same contract. */
export interface DataPort {
  load(): Promise<LoadResult>
  save(state: AppState): Promise<{ ok: true } | { ok: false; error: string }>
}

export type EvaluationSource = 'heuristic-demo'

export interface EvaluationRequest {
  scenario: Scenario
  response: string
}

export interface EvaluationOutcome {
  source: EvaluationSource
  /** Learner-facing label stating how the feedback was produced. */
  label: string
  result: { overall: number; scores: { dimension: string; score: number; evidence: string }[]; feedback: string }
}

/** Evaluation boundary. Only the deterministic heuristic exists; a provider-backed adapter belongs behind a server function. */
export interface LlmPort {
  evaluate(request: EvaluationRequest): Promise<EvaluationOutcome>
}
