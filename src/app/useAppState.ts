import { useCallback, useState } from 'react'
import { loadState, saveState } from '../domain/persistence'
import type { LoadResult, StorageLike } from '../domain/persistence'
import type { Clock } from '../ports'
import type { AppState } from '../types'

export interface StorageNotice {
  kind: 'recovered' | 'unavailable' | 'save-failed'
  message: string
}

/** The first load is cached per storage object so React StrictMode's double render cannot quarantine twice. */
const initialLoads = new WeakMap<StorageLike, LoadResult>()

function initialLoad(storage: StorageLike, clock: Clock): LoadResult {
  let result = initialLoads.get(storage)
  if (!result) {
    result = loadState(storage, clock.now)
    initialLoads.set(storage, result)
  }
  return result
}

function noticeFor(result: LoadResult): StorageNotice | null {
  if (result.status === 'recovered') {
    return {
      kind: 'recovered',
      message: result.quarantineKey
        ? 'Your saved progress could not be read. It was set aside, not deleted, and demo data has been loaded in its place.'
        : 'Your saved progress could not be read, and a recovery copy could not be written. Demo data has been loaded.',
    }
  }
  if (result.status === 'unavailable') {
    return { kind: 'unavailable', message: 'Browser storage is unavailable, so progress will not be saved on this device.' }
  }
  return null
}

export function useAppState(storage: StorageLike, clock: Clock) {
  const loaded = initialLoad(storage, clock)
  const [state, setState] = useState<AppState>(loaded.state)
  const [notice, setNotice] = useState<StorageNotice | null>(() => noticeFor(loaded))

  const update = useCallback((next: AppState) => {
    setState(next)
    const saved = saveState(storage, next, clock.now)
    if (!saved.ok) setNotice({ kind: 'save-failed', message: `Progress could not be saved on this device (${saved.error}).` })
  }, [storage, clock])

  const dismissNotice = useCallback(() => setNotice(null), [])
  return { state, update, notice, dismissNotice }
}
