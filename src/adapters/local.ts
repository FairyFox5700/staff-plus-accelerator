import { evaluateResponse } from '../domain/engine'
import { loadState, saveState } from '../domain/persistence'
import type { StorageLike } from '../domain/persistence'
import type { Clock, DataPort, IdGenerator, LlmPort } from '../ports'

export function createSystemClock(date: () => Date = () => new Date()): Clock {
  return {
    now: () => date().toISOString(),
    today: () => date().toISOString().slice(0, 10),
  }
}

export function createSequentialIds(prefix: string, start = 1): IdGenerator {
  let n = start
  return { next: () => `${prefix}-${n++}` }
}

export function createLocalDataPort(storage: StorageLike, now: () => string): DataPort {
  return {
    load: async () => loadState(storage, now),
    save: async state => saveState(storage, state, now),
  }
}

/** Zero-cost development evaluator: deterministic keyword and structure heuristics, no network access. */
export function createHeuristicEvaluator(): LlmPort {
  return {
    evaluate: async ({ response }) => ({
      source: 'heuristic-demo',
      label: 'Demo evaluator · heuristic',
      result: evaluateResponse(response),
    }),
  }
}
