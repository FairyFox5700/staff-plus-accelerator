import { useCallback, useMemo, useRef, useState } from 'react'
import { completeRecovery, fitToBounds, loadState, saveState } from '../domain/persistence'
import type { LoadResult, PendingRecovery, StorageLike } from '../domain/persistence'
import { rolloverWeek } from '../domain/week'
import type { Clock } from '../ports'
import type { AppState } from '../types'

export interface StorageNotice {
  kind: 'recovered' | 'recovery-held' | 'unavailable' | 'save-failed'
  message: string
}

/** A next state, or a function from the latest state to the next one. Prefer the function form after any `await`. */
export type StateUpdate = AppState | ((current: AppState) => AppState)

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

const HELD_MESSAGE = 'Your saved progress could not be read, and a recovery copy could not be written. Your original data is untouched, and nothing new will be saved until a copy can be made. You can keep working, but changes are lost if you close the app.'
const RESUMED_MESSAGE = 'Your unreadable progress was set aside, not deleted. Your current progress is being saved again.'

function noticeFor(result: LoadResult): StorageNotice | null {
  if (result.status === 'recovered') {
    return result.recovery
      ? { kind: 'recovery-held', message: HELD_MESSAGE }
      : { kind: 'recovered', message: 'Your saved progress could not be read. It was set aside, not deleted, and demo data has been loaded in its place.' }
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
  // The latest committed state, readable synchronously so updaters never see a stale render snapshot.
  const latest = useRef(state)
  // While set, the stored payload is the only copy of the learner's data and must not be overwritten.
  const pendingRecovery = useRef<PendingRecovery | undefined>(loaded.recovery)

  const persist = useCallback((next: AppState) => {
    if (pendingRecovery.current) return
    const saved = saveState(storage, next, clock.now)
    if (!saved.ok) setNotice({ kind: 'save-failed', message: `Progress could not be saved on this device (${saved.error}).` })
  }, [storage, clock])

  const update = useCallback((change: StateUpdate): AppState => {
    const base = rolloverWeek(latest.current, clock.today())
    const next = fitToBounds(typeof change === 'function' ? change(base) : change)
    latest.current = next
    setState(next)
    persist(next)
    return next
  }, [clock, persist])

  const retryRecovery = useCallback(() => {
    const pending = pendingRecovery.current
    if (!pending) return
    if (!completeRecovery(storage, pending, clock.now)) {
      setNotice({ kind: 'recovery-held', message: HELD_MESSAGE })
      return
    }
    pendingRecovery.current = undefined
    setNotice({ kind: 'recovered', message: RESUMED_MESSAGE })
    persist(rolloverWeek(latest.current, clock.today()))
  }, [storage, clock, persist])

  const dismissNotice = useCallback(() => setNotice(current => (current?.kind === 'recovery-held' ? current : null)), [])

  // Show the week the learner is actually in, even before the first change is saved.
  const today = clock.today()
  const view = useMemo(() => rolloverWeek(state, today), [state, today])
  return { state: view, update, notice, dismissNotice, retryRecovery }
}
