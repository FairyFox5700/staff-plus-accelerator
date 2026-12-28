import { useState } from 'react'
import { resources } from '../../data'
import { Modal } from '../../components/Modal'
import type { StateUpdate } from '../../app/useAppState'
import type { Access, AppState, Resource } from '../../types'

export function Resources({ state, update }: { state: AppState; update: (change: StateUpdate) => AppState }) {
  const [query, setQuery] = useState('')
  const [access, setAccess] = useState<'All' | Access>('All')
  const [selected, setSelected] = useState<Resource | null>(null)
  const filtered = resources.filter(r => (access === 'All' || r.access === access) && `${r.name} ${r.author} ${r.category} ${r.concepts.join(' ')}`.toLowerCase().includes(query.toLowerCase()))
  const status = (id: string) => state.resourceProgress.find(p => p.resourceId === id)?.status
  const mark = (id: string, next: 'saved' | 'completed') => update(current => ({
    ...current,
    resourceProgress: [...current.resourceProgress.filter(p => p.resourceId !== id), { resourceId: id, status: next, ...(next === 'completed' ? { assessmentScore: 80 } : {}) }],
  }))

  return <section className="page">
    <div className="page-heading"><div><span className="eyebrow">CURATED RESOURCE LIBRARY</span><h1>High signal. Low noise.</h1><p>{resources.length} verified resources for Staff+ growth. The recommendation engine uses no more than two at a time.</p></div></div>
    <div className="resource-tools">
      <input aria-label="Search resources" placeholder="Search title, author, skill or concept…" value={query} onChange={e => setQuery(e.target.value)} />
      <div>{(['All', 'Free', 'Freemium', 'Paid'] as const).map(x => <button className={access === x ? 'active' : ''} onClick={() => setAccess(x)} key={x}>{x}</button>)}</div>
    </div>
    <div className="resource-count">{filtered.length} RESOURCES · VERIFIED 27 DEC 2026</div>
    <div className="resource-table">{filtered.map(r => <article className="resource-line" key={r.id} onClick={() => setSelected(r)}>
      <div className="resource-format">{r.format.slice(0, 1).toUpperCase()}</div>
      <div className="resource-main">
        <div className="meta-row"><span>{r.category}</span><span>{r.difficulty}</span></div>
        <h3><button className="resource-open" aria-haspopup="dialog" onClick={() => setSelected(r)}>{r.name}</button></h3>
        <p>{r.author}</p>
        <div className="concepts">{r.concepts.slice(0, 3).map(c => <span key={c}>{c}</span>)}</div>
      </div>
      <div className="resource-metrics"><b>{r.score}<small>/100</small></b><span>{r.minutes} min</span><span className={`access ${r.access.toLowerCase()}`}>{r.access}</span></div>
      <div className="resource-actions">
        <button onClick={e => { e.stopPropagation(); mark(r.id, 'saved') }}>{status(r.id) === 'saved' ? 'Saved ✓' : 'Save'}</button>
        <a onClick={e => e.stopPropagation()} href={r.url} target="_blank" rel="noreferrer">Open ↗</a>
      </div>
    </article>)}</div>
    {selected && <Modal title={selected.name} eyebrow={`${selected.format} · ${selected.category}`} onClose={() => setSelected(null)}>
      <p className="author">{selected.author}</p>
      <div className="detail-grid"><span><b>{selected.score}/100</b>Quality / relevance</span><span><b>{selected.minutes} min</b>Estimated time</span><span><b>{selected.access}</b>Access</span><span><b>{selected.difficulty}</b>Difficulty</span></div>
      <h3>Key learning outcomes</h3>
      <ul>{selected.outcomes.map(x => <li key={x}>{x}</li>)}</ul>
      <p className="verified">Last verified: {selected.verified}</p>
      <div className="modal-actions">
        <button className="outline-btn" onClick={() => mark(selected.id, 'completed')}>Mark completed</button>
        <a className="primary-btn" href={selected.url} target="_blank" rel="noreferrer">Open direct link ↗</a>
      </div>
    </Modal>}
  </section>
}
