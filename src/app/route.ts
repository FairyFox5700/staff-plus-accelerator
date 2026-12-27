import type { View } from '../types'

export interface Route {
  view: View
  /** Practice only: open this scenario. */
  scenarioId?: string
  /** Practice only: open the scenario library tab. */
  library?: boolean
}

const VIEWS: readonly View[] = ['dashboard', 'learn', 'practice', 'resources', 'progress']
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/

function decode(segment: string): string {
  try { return decodeURIComponent(segment) } catch { return '' }
}

export function parseRoute(hash: string): Route {
  const [first, second] = hash.replace(/^#\/?/, '').split('/').map(decode)
  const view = VIEWS.find(v => v === first)
  if (!view) return { view: 'dashboard' }
  if (view !== 'practice') return { view }
  if (second === 'library') return { view, library: true }
  if (second && SLUG.test(second)) return { view, scenarioId: second }
  return { view }
}

export function formatRoute(route: Route): string {
  if (route.view === 'practice' && route.library) return '#/practice/library'
  if (route.view === 'practice' && route.scenarioId) return `#/practice/${route.scenarioId}`
  return `#/${route.view}`
}
