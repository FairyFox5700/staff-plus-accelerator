import { describe, expect, it } from 'vitest'
import { formatRoute, parseRoute } from './route'

describe('hash routing', () => {
  it('defaults to the dashboard for empty or unknown hashes', () => {
    for (const hash of ['', '#', '#/', '#/nonsense', '#/practice/Not A Slug!', '#/practice/a/b/c']) {
      expect(parseRoute(hash).view, hash).toBe(hash.startsWith('#/practice') ? 'practice' : 'dashboard')
    }
  })

  it('parses each of the five product views', () => {
    for (const view of ['dashboard', 'learn', 'practice', 'resources', 'progress'] as const) {
      expect(parseRoute(`#/${view}`)).toEqual({ view })
    }
  })

  it('parses a practice deep link and the library tab', () => {
    expect(parseRoute('#/practice/ai-routing-investment')).toEqual({ view: 'practice', scenarioId: 'ai-routing-investment' })
    expect(parseRoute('#/practice/library')).toEqual({ view: 'practice', library: true })
  })

  it('drops an invalid scenario id rather than passing it on', () => {
    expect(parseRoute('#/practice/Not A Slug!')).toEqual({ view: 'practice' })
  })

  it('round-trips every route', () => {
    for (const route of [{ view: 'dashboard' }, { view: 'learn' }, { view: 'practice' }, { view: 'practice', library: true }, { view: 'practice', scenarioId: 'x-y' }, { view: 'progress' }] as const) {
      expect(parseRoute(formatRoute(route))).toEqual(route)
    }
  })
})
