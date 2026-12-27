import { useMemo, useState } from 'react'
import { curriculum } from '../../content/curriculum'
import { conceptLabel } from '../../domain/selection'
import type { Selection } from '../../domain/selection'
import type { Route } from '../../app/route'
import type { AppState, Difficulty } from '../../types'
import { ALL_FILTERS, buildLibrary } from './libraryModel'
import type { LibraryFilters, LibraryGroup } from './libraryModel'

const DIFFICULTIES: ('all' | Difficulty)[] = ['all', 'Beginner', 'Intermediate', 'Advanced']
const GROUPS: { id: 'all' | LibraryGroup; label: string }[] = [
  { id: 'all', label: 'All progress' },
  { id: 'not-started', label: 'Not started' },
  { id: 'review-due', label: 'Review due' },
  { id: 'completed', label: 'Completed' },
]

interface LibraryProps {
  state: AppState
  selection: Selection | null
  today: string
  navigate: (route: Route) => void
}

export function ScenarioLibrary({ state, selection, today, navigate }: LibraryProps) {
  const [filters, setFilters] = useState<LibraryFilters>(ALL_FILTERS)
  const entries = useMemo(() => buildLibrary({
    curriculum,
    scenarioProgress: state.scenarioProgress,
    reviewItems: state.reviewItems,
    recommendedId: selection?.scenario.id,
    today,
  }, filters), [state.scenarioProgress, state.reviewItems, selection, today, filters])
  const total = curriculum.scenarios.length
  const completed = state.scenarioProgress.length
  const filtered = filters.topicId !== 'all' || filters.difficulty !== 'all' || filters.status !== 'all'

  return <div className="library">
    <div className="page-heading"><div><span className="eyebrow">BUSINESS IMPACT CURRICULUM</span><h1>Scenario library</h1><p>{total} realistic decisions across eight topics. You have completed {completed} of {total}. New scenarios are chosen for your biggest gap; finished ones return only when a review is due.</p></div></div>
    <div className="library-tools">
      <label className="field"><span>Topic</span>
        <select value={filters.topicId} onChange={e => setFilters({ ...filters, topicId: e.target.value })}>
          <option value="all">All topics</option>
          {curriculum.topics.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}
        </select>
      </label>
      <div className="field"><span id="difficulty-label">Difficulty</span>
        <div role="group" aria-labelledby="difficulty-label" className="segmented">
          {DIFFICULTIES.map(d => <button key={d} className={filters.difficulty === d ? 'active' : ''} aria-pressed={filters.difficulty === d} onClick={() => setFilters({ ...filters, difficulty: d })}>{d === 'all' ? 'All' : d}</button>)}
        </div>
      </div>
      <label className="field"><span>Progress</span>
        <select value={filters.status} onChange={e => setFilters({ ...filters, status: e.target.value as LibraryFilters['status'] })}>
          {GROUPS.map(g => <option key={g.id} value={g.id}>{g.label}</option>)}
        </select>
      </label>
    </div>
    <div className="resource-count-row"><p className="resource-count" aria-live="polite">{entries.length} scenario{entries.length === 1 ? '' : 's'}</p>{filtered && <button className="text-btn" onClick={() => setFilters(ALL_FILTERS)}>Clear filters</button>}</div>
    {entries.length === 0
      ? <div className="empty panel">No scenarios match these filters. Clear a filter to see more.</div>
      : <div className="library-grid">{entries.map(({ scenario, topicTitle, status, statusLabel }) => <article className={`library-card panel status-${status}`} key={scenario.id}>
        <div className="meta-row"><span className={`status-badge ${status}`}>{statusLabel}</span></div>
        <h3>{scenario.title}</h3>
        <p className="library-summary">{scenario.summary}</p>
        <div className="meta-row"><span>{topicTitle}</span></div>
        <div className="meta-row"><span>{scenario.difficulty}</span><span>{scenario.estimatedMinutes} min</span></div>
        <div className="concepts">{scenario.concepts.map(c => <span key={c}>{conceptLabel(c)}</span>)}</div>
        <button className={status === 'review-due' || status === 'recommended' ? 'primary-btn' : 'outline-btn'} onClick={() => navigate({ view: 'practice', scenarioId: scenario.id })} aria-label={`${status === 'review-due' ? 'Start review' : status === 'completed' ? 'Practise again' : 'Start scenario'}: ${scenario.title}`}>{status === 'review-due' ? 'Start review' : status === 'completed' ? 'Practise again' : 'Start'}</button>
      </article>)}</div>}
  </div>
}
