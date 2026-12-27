import { afterEach, describe, expect, it, vi } from 'vitest'
import { createHeuristicEvaluator, createLocalDataPort, createSequentialIds, createSystemClock } from './local'
import { STATE_KEY } from '../domain/persistence'
import { evaluateResponse } from '../domain/engine'
import { initialState } from '../data'
import { MemoryStorage } from '../test/memoryStorage'
import { makeScenario } from '../test/fixtures'

afterEach(() => vi.unstubAllGlobals())

describe('local adapters', () => {
  it('local data port loads the seed, saves and reloads through the versioned store', async () => {
    const storage = new MemoryStorage()
    const port = createLocalDataPort(storage, () => '2026-12-27T10:00:00.000Z')
    expect((await port.load()).status).toBe('fresh')
    expect(await port.save({ ...initialState, weeklyUsed: 55 })).toEqual({ ok: true })
    expect(storage.getItem(STATE_KEY)).not.toBeNull()
    const reloaded = await port.load()
    expect(reloaded.status).toBe('loaded')
    expect(reloaded.state.weeklyUsed).toBe(55)
  })

  it('heuristic evaluator is labelled, deterministic and makes no network call', async () => {
    const fetchSpy = vi.fn(() => { throw new Error('network is forbidden') })
    vi.stubGlobal('fetch', fetchSpy)
    const evaluator = createHeuristicEvaluator()
    const input = { scenario: makeScenario('s1', 'roi-cost'), response: 'I recommend a two-week experiment to measure cost and conversion, then align Product and Finance.' }
    const first = await evaluator.evaluate(input)
    expect(first.source).toBe('heuristic-demo')
    expect(first.label).toMatch(/heuristic/i)
    expect(first.result).toEqual(evaluateResponse(input.response))
    expect(await evaluator.evaluate(input)).toEqual(first)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('system clock reports an ISO timestamp and a matching calendar date', () => {
    const clock = createSystemClock(() => new Date('2026-12-27T23:59:59.000Z'))
    expect(clock.now()).toBe('2026-12-27T23:59:59.000Z')
    expect(clock.today()).toBe('2026-12-27')
  })

  it('sequential ids are unique and predictable', () => {
    const ids = createSequentialIds('eval')
    expect([ids.next(), ids.next(), ids.next()]).toEqual(['eval-1', 'eval-2', 'eval-3'])
  })
})
