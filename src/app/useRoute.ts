import { useCallback, useEffect, useState } from 'react'
import { formatRoute, parseRoute } from './route'
import type { Route } from './route'

/** Hash-based routing: no server configuration, works under the Vite `base` path, supports back/forward and deep links. */
export function useRoute() {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash))

  useEffect(() => {
    const sync = () => setRoute(parseRoute(window.location.hash))
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])

  const navigate = useCallback((next: Route) => {
    setRoute(next)
    const hash = formatRoute(next)
    if (window.location.hash !== hash) window.location.hash = hash
  }, [])

  return { route, navigate }
}
