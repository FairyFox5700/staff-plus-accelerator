import { useId, useRef, useState } from 'react'
import { Modal } from '../../components/Modal'
import { MAX_TEXT } from '../../domain/limits'
import { recordWorkplaceImpact } from '../../domain/progress'
import type { StateUpdate } from '../../app/useAppState'
import type { AppState } from '../../types'

interface ProgressProps {
  state: AppState
  today: string
  update: (change: StateUpdate) => AppState
}

export function Progress({ state, today, update }: ProgressProps) {
  const [showForm, setShowForm] = useState(false)
  const [text, setText] = useState('')
  const textId = useId()
  const sequence = useRef(0)

  const add = () => {
    if (!text.trim()) return
    const id = `impact-${Date.now().toString(36)}-${sequence.current++}`
    update(current => recordWorkplaceImpact(current, text, today, id))
    setText('')
    setShowForm(false)
  }

  return <section className="page">
    <div className="page-heading">
      <div><span className="eyebrow">EVIDENCE OF GROWTH</span><h1>Progress means demonstrated skill.</h1><p>Knowledge, realistic practice and workplace impact are tracked separately.</p></div>
      <button className="primary-btn" aria-haspopup="dialog" onClick={() => setShowForm(true)}>+ Log workplace impact</button>
    </div>
    <div className="progress-table panel">
      <div className="progress-row head"><span>Skill</span><span>Knowledge</span><span>Demonstrated</span><span>Impact</span><span>Effective</span></div>
      {state.skills.map(s => <div className="progress-row" key={s.id}>
        <strong>{s.name}</strong>
        {([['knowledge', s.knowledge], ['demonstrated', s.demonstrated], ['impact', s.impact]] as const).map(([k, v]) => <span className="progress-cell" key={k}><i><b style={{ width: `${v / 5 * 100}%` }} /></i>{v.toFixed(1)}</span>)}
        <span className="effective"><b>{s.score.toFixed(1)}</b><small className={s.trend >= 0 ? 'up' : 'down'}>{s.trend >= 0 ? '↑' : '↓'} {Math.abs(s.trend).toFixed(1)}</small></span>
      </div>)}
    </div>
    <div className="progress-lower">
      <article className="panel">
        <div className="card-kicker"><span>RECENT EVIDENCE</span><span>{state.evaluations.length} ASSESSMENTS</span></div>
        {state.evaluations.slice(0, 4).map(e => <div className="evidence-line" key={e.id}><span>{e.date}</span><div><b>{e.title}</b><p>{e.summary}</p></div><strong>{e.overall}/5</strong></div>)}
      </article>
      <article className="panel">
        <div className="card-kicker"><span>PRACTICAL ACHIEVEMENTS</span><span>{state.achievements.length} TOTAL</span></div>
        {state.achievements.map(a => <div className="achievement" key={a.id}><span className={a.type}>{a.type.slice(0, 1).toUpperCase()}</span><div><b>{a.title}</b><p>{a.detail}</p><small>{a.date} · {a.type}</small></div></div>)}
      </article>
    </div>
    {showForm && <Modal title="What did you apply?" eyebrow="WORKPLACE EVIDENCE" onClose={() => setShowForm(false)}>
      <p>Record the decision, people influenced and measurable result. Self-reported evidence is labelled as such.</p>
      <label className="field-label" htmlFor={textId}>Workplace impact evidence</label>
      <textarea id={textId} data-autofocus maxLength={MAX_TEXT} value={text} onChange={e => setText(e.target.value)} placeholder="Example: Presented a business case that secured…" />
      <button className="primary-btn" onClick={add}>Save impact evidence</button>
    </Modal>}
  </section>
}
