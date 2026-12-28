import { useEffect, useMemo, useRef } from 'react'
import './App.css'
import './features.css'
import { resources } from './data'
import { biggestGap, recommendResources } from './domain/engine'
import { buildWeeklyPlan } from './domain/planning'
import { selectNextScenario } from './domain/selection'
import { curriculum } from './content/curriculum'
import { createHeuristicEvaluator, createSequentialIds, createSystemClock } from './adapters/local'
import ErrorBoundary from './app/ErrorBoundary'
import { useAppState } from './app/useAppState'
import { useRoute } from './app/useRoute'
import { Dashboard } from './features/dashboard/Dashboard'
import { Learn } from './features/learn/Learn'
import { Practice } from './features/practice/Practice'
import { Progress } from './features/progress/Progress'
import { Resources } from './features/resources/Resources'
import type { StorageLike } from './domain/persistence'
import type { Clock } from './ports'
import type { View } from './types'

const nav: { id: View; label: string; mark: string }[] = [
  { id: 'dashboard', label: 'Dashboard', mark: '⌂' },
  { id: 'learn', label: 'Learn', mark: '◫' },
  { id: 'practice', label: 'Practice', mark: '◇' },
  { id: 'resources', label: 'Resources', mark: '▤' },
  { id: 'progress', label: 'Progress', mark: '↗' },
]

/** Stand-in used when the browser denies access to `localStorage` (for example some private modes). */
const unavailableStorage: StorageLike = {
  length: 0,
  key: () => null,
  getItem: () => { throw new Error('Browser storage is unavailable') },
  setItem: () => { throw new Error('Browser storage is unavailable') },
  removeItem: () => { throw new Error('Browser storage is unavailable') },
}

function browserStorage(): StorageLike {
  try { return window.localStorage } catch { return unavailableStorage }
}

const defaultClock = createSystemClock()
const evaluator = createHeuristicEvaluator()
const evaluationIds = createSequentialIds(`eval-${Date.now().toString(36)}`)

interface AppProps {
  storage?: StorageLike
  clock?: Clock
}

function App({ storage, clock = defaultClock }: AppProps) {
  const resolvedStorage = useMemo(() => storage ?? browserStorage(), [storage])
  const { state, update, notice, dismissNotice, retryRecovery } = useAppState(resolvedStorage, clock)
  const { route, navigate } = useRoute()
  const view = route.view
  const today = clock.today()
  const mainRef = useRef<HTMLElement>(null)
  const firstRender = useRef(true)

  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return }
    mainRef.current?.focus()
  }, [view, route.scenarioId, route.library])

  const gap = biggestGap(state.skills)
  const recommendations = useMemo(() => recommendResources(state.skills, resources, state.resourceProgress), [state.skills, state.resourceProgress])
  const { skills, scenarioProgress, reviewItems, conceptScores, weeklyUsed } = state
  const selection = useMemo(() => selectNextScenario({ curriculum, skills, scenarioProgress, reviewItems, conceptScores, today }), [skills, scenarioProgress, reviewItems, conceptScores, today])
  const { weeklyReviewMinutes } = state
  const plan = useMemo(() => buildWeeklyPlan({ curriculum, skills, scenarioProgress, reviewItems, conceptScores, today, usedMinutes: weeklyUsed, usedReviewMinutes: weeklyReviewMinutes }), [skills, scenarioProgress, reviewItems, conceptScores, today, weeklyUsed, weeklyReviewMinutes])
  const services = useMemo(() => ({ clock, ids: evaluationIds, evaluator }), [clock])
  const go = (next: View) => navigate({ view: next })

  const navButton = (item: (typeof nav)[number], mobile: boolean) => <button key={item.id} className={view === item.id ? 'active' : ''} aria-current={view === item.id ? 'page' : undefined} onClick={() => go(item.id)}><span aria-hidden="true">{item.mark}</span>{mobile ? <small>{item.label}</small> : item.label}</button>

  return <div className="app-shell">
    <a className="skip-link" href="#main-content" onClick={e => { e.preventDefault(); mainRef.current?.focus() }}>Skip to content</a>
    <aside className="side-nav">
      <button className="brand" onClick={() => go('dashboard')} aria-label="Staff Plus Accelerator home">
        <span className="brand-mark">S+</span><span><b>Staff+</b><small>ACCELERATOR</small></span>
      </button>
      <nav aria-label="Main navigation">{nav.map(item => navButton(item, false))}</nav>
      <div className="principle"><span>OPERATING PRINCIPLE</span><p>Learn less.<br/>Understand deeply.<br/>Apply at work.</p></div>
      <div className="profile"><span className="avatar">IT</span><span><b>Iryna</b><small>Software Engineer</small></span><i>⌄</i></div>
    </aside>
    <main id="main-content" ref={mainRef} tabIndex={-1}>
      <header className="topbar"><div><span className="mobile-brand">S+</span><span className="eyebrow">STAFF+ DEVELOPMENT</span></div><div className="top-actions"><span className="week-dot"></span><span>{90 - state.weeklyUsed} min left</span><button aria-label="Notifications">○</button></div></header>
      {notice && <div className="storage-notice" role="status"><span>{notice.message}</span>{notice.kind === 'recovery-held' ? <button className="text-btn" onClick={retryRecovery}>Try again</button> : <button className="text-btn" onClick={dismissNotice}>Dismiss</button>}</div>}
      <ErrorBoundary key={view}>
        {view === 'dashboard' && <Dashboard state={state} today={today} gap={gap} selection={selection} plan={plan} recommendations={recommendations} go={go} open={navigate} />}
        {view === 'learn' && <Learn recommendations={recommendations} selection={selection} go={go} />}
        {view === 'practice' && <Practice scenarioId={route.scenarioId} showLibrary={route.library} selection={selection} state={state} update={update} navigate={navigate} services={services} />}
        {view === 'resources' && <Resources state={state} update={update} />}
        {view === 'progress' && <Progress state={state} today={today} update={update} />}
      </ErrorBoundary>
    </main>
    <nav className="mobile-nav" aria-label="Mobile navigation">{nav.map(item => navButton(item, true))}</nav>
  </div>
}

export default App
