import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { scenarioById, topics } from '../../content/curriculum'
import { conceptLabel } from '../../domain/selection'
import type { Selection } from '../../domain/selection'
import { recordScenarioAttempt } from '../../domain/progress'
import type { Scenario } from '../../domain/curriculum'
import type { Route } from '../../app/route'
import type { Clock, EvaluationOutcome, IdGenerator, LlmPort } from '../../ports'
import type { AppState } from '../../types'
import type { StateUpdate } from '../../app/useAppState'
import { ScenarioLibrary } from './ScenarioLibrary'
import { RetentionReview } from './RetentionReview'

export interface PracticeServices {
  clock: Clock
  ids: IdGenerator
  evaluator: LlmPort
}

interface PracticeProps {
  scenarioId?: string
  showLibrary?: boolean
  selection: Selection | null
  state: AppState
  update: (change: StateUpdate) => AppState
  navigate: (route: Route) => void
  services: PracticeServices
}

const MIN_WORDS = 25
const countWords = (text: string) => (text.trim() ? text.trim().split(/\s+/).length : 0)

export function Practice({ scenarioId, showLibrary, selection, state, update, navigate, services }: PracticeProps) {
  // Pin the recommended scenario on first render so finishing it does not swap the page mid-session.
  const [pinnedId] = useState(selection?.scenario.id)
  const activeId = scenarioId ?? pinnedId
  const scenario = activeId ? scenarioById(activeId) : undefined

  const sections = <nav className="practice-sections" aria-label="Practice sections">
    <button className={!showLibrary ? 'active' : ''} aria-current={!showLibrary ? 'page' : undefined} onClick={() => navigate({ view: 'practice', scenarioId: activeId })}>Session</button>
    <button className={showLibrary ? 'active' : ''} aria-current={showLibrary ? 'page' : undefined} onClick={() => navigate({ view: 'practice', library: true })}>Scenario library</button>
  </nav>

  if (showLibrary) {
    return <section className="page practice-page">{sections}<ScenarioLibrary state={state} selection={selection} today={services.clock.today()} navigate={navigate} /></section>
  }
  if (activeId && !scenario) {
    return <section className="page practice-page">{sections}<div className="panel empty-state" role="alert"><h1>We could not find that scenario.</h1><p>It may have been renamed. Pick another from the library.</p><button className="primary-btn" onClick={() => navigate({ view: 'practice', library: true })}>Open scenario library</button></div></section>
  }
  if (!scenario) {
    return <section className="page practice-page">{sections}<div className="panel empty-state"><span className="eyebrow">ALL SCENARIOS COMPLETE</span><h1>Nothing is due.</h1><p>Every Business Impact scenario is complete and no review is due. Apply the skills at work and log the impact.</p><button className="primary-btn" onClick={() => navigate({ view: 'practice', library: true })}>Open scenario library</button></div></section>
  }
  return <SessionEntry key={scenario.id} sections={sections} scenario={scenario} why={selection?.scenario.id === scenario.id ? selection.reason : undefined} state={state} update={update} navigate={navigate} services={services} />
}

/** Chooses review or full scenario once per scenario, so finishing a review does not flip the page to the brief. */
function SessionEntry(props: SessionProps) {
  const { scenario, state, services } = props
  const [reviewMode] = useState(() => {
    const today = services.clock.today()
    return state.scenarioProgress.some(p => p.scenarioId === scenario.id) && state.reviewItems.some(r => r.scenarioId === scenario.id && r.dueOn <= today)
  })
  return reviewMode
    ? <RetentionReview sections={props.sections} scenario={scenario} today={services.clock.today()} update={props.update} navigate={props.navigate} />
    : <ScenarioSession {...props} />
}

interface SessionProps {
  sections: ReactNode
  scenario: Scenario
  why?: string
  state: AppState
  update: (change: StateUpdate) => AppState
  navigate: (route: Route) => void
  services: PracticeServices
}

function ScenarioSession({ sections, scenario, why, state, update, navigate, services }: SessionProps) {
  const [phase, setPhase] = useState<'brief' | 'attempt' | 'evaluated' | 'answer'>('brief')
  const [response, setResponse] = useState('')
  const [outcome, setOutcome] = useState<EvaluationOutcome | null>(null)
  const submitting = useRef(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const resultRef = useRef<HTMLDivElement>(null)
  const compareRef = useRef<HTMLDivElement>(null)

  // Keep keyboard and screen-reader users oriented when the content swaps between phases.
  useEffect(() => {
    if (phase === 'attempt') textareaRef.current?.focus()
    if (phase === 'evaluated') resultRef.current?.focus()
    if (phase === 'answer') compareRef.current?.focus()
  }, [phase])
  const topic = topics.find(t => t.id === scenario.topicId)
  const words = countWords(response)

  const submit = async () => {
    if (submitting.current || words < MIN_WORDS) return
    submitting.current = true
    try {
      const evaluated = await services.evaluator.evaluate({ scenario, response })
      setOutcome(evaluated)
      setPhase('evaluated')
      // Functional update: `state` was captured before the await and may be stale by now.
      update(current => recordScenarioAttempt(current, scenario, evaluated.result, services.clock.today(), services.ids.next()))
    } finally {
      submitting.current = false
    }
  }

  const progress = state.scenarioProgress.find(p => p.scenarioId === scenario.id)
  const review = state.reviewItems.find(r => r.scenarioId === scenario.id)
  const rubricFor = (dimension: string) => scenario.rubric.find(r => r.dimension === dimension)
  const reset = () => { setPhase('brief'); setResponse(''); setOutcome(null) }

  return <section className="page practice-page">
    {sections}
    <div className="practice-top"><div><span className="eyebrow">DIRECTOR SIMULATION · {topic?.title.toUpperCase()}</span><h1>{scenario.title}</h1></div><div className="phase-track" role="group" aria-label="Progress through this scenario"><span className="done">Brief</span><span className={phase !== 'brief' ? 'done' : ''}>Your decision</span><span className={phase === 'evaluated' || phase === 'answer' ? 'done' : ''}>Assessment</span><span className={phase === 'answer' ? 'done' : ''}>Compare</span></div></div>
    {phase === 'brief' && <article className="scenario dark-card">
      <div className="card-kicker"><span>YOUR DIRECTOR ASKS</span><span><span className="time-pill">{scenario.estimatedMinutes} MIN</span> <span className="time-pill">{scenario.difficulty.toUpperCase()}</span></span></div>
      <blockquote>“{scenario.prompt}”</blockquote>
      <div className="scenario-grid"><div><span>CONTEXT</span><p>{scenario.context}</p></div><div><span>CONSTRAINTS</span><ul>{scenario.constraints.map(c => <li key={c}>{c}</li>)}</ul></div></div>
      <div className="session-skills">{scenario.concepts.map(c => <span key={c}>{conceptLabel(c)}</span>)}</div>
      {why && <p className="director-note"><b>Why this scenario:</b> {why}</p>}
      <button className="primary-btn light" onClick={() => setPhase('attempt')}>Build my recommendation <span aria-hidden="true">→</span></button>
    </article>}
    {phase === 'attempt' && <div className="attempt-layout">
      <article className="panel prompt-panel"><span className="lesson-step">YOUR RESPONSE</span><h2>What do you recommend, and why?</h2>
        <textarea ref={textareaRef} aria-label="Your response" value={response} onChange={e => setResponse(e.target.value)} placeholder="State your decision, quantify the outcome, compare alternatives, name risks and explain how you would align stakeholders…"/>
        <div className="composer-foot"><span>{words} words · aim for 80–180</span><button className="primary-btn" disabled={words < MIN_WORDS} onClick={submit}>Submit for assessment <span aria-hidden="true">→</span></button></div>
      </article>
      <aside className="panel coach-rail"><span className="lesson-step">DECISION CHECK</span>{['Clear recommendation', 'Customer or business metric', 'Baseline / do-nothing cost', 'Options and trade-offs', 'Success threshold', 'Stakeholder plan'].map(x => <label key={x}><input type="checkbox"/> {x}</label>)}<p>The model answer remains locked until you submit.</p></aside>
    </div>}
    {phase === 'evaluated' && outcome && <div ref={resultRef} tabIndex={-1} className="phase-panel">
      <div className="result-head"><div><span className="eyebrow">{outcome.label.toUpperCase()}</span><h2>Assessment: {outcome.result.overall}/5</h2><p>{outcome.result.feedback}</p></div><button className="primary-btn" onClick={() => setPhase('answer')}>Reveal model answer <span aria-hidden="true">→</span></button></div>
      <div className="score-grid">{outcome.result.scores.map(s => {
        const anchor = rubricFor(s.dimension)?.anchors[s.score - 1]
        return <article className="panel" key={s.dimension}><div><span>{s.dimension}</span><b>{s.score}/5</b></div><p>{s.evidence}</p>{anchor && <p className="anchor"><b>Rubric level {s.score}:</b> {s.score === 5 ? 'Top level. The scenario-specific description appears with the model answer.' : anchor}</p>}</article>
      })}</div>
      <p className="honesty-note">This zero-key demo uses transparent keyword and structure heuristics. It demonstrates the workflow—not a production-quality AI judgment.</p>
    </div>}
    {phase === 'answer' && outcome && <div ref={compareRef} tabIndex={-1} className="compare-grid" role="group" aria-label="Your answer compared with the model answer">
      <article className="panel"><span className="lesson-step">YOUR ANSWER</span><p className="response-copy">{response}</p></article>
      <article className="panel model-answer"><span className="lesson-step">MODEL ANSWER</span>
        <p><b>Recommendation:</b> {scenario.modelAnswer.recommendation}</p>
        <p><b>Reasoning:</b> {scenario.modelAnswer.reasoning}</p>
        <p><b>Decision rule:</b> {scenario.modelAnswer.decisionRule}</p>
        <p><b>Alignment:</b> {scenario.modelAnswer.alignment}</p>
      </article>
      <section className="panel rubric-panel" aria-label="What excellent looks like"><span className="lesson-step">WHAT EXCELLENT LOOKS LIKE</span><ul>{scenario.rubric.map(r => <li key={r.dimension}><b>{r.dimension}</b><span>{r.anchors[4]}</span></li>)}</ul></section>
      <section className="panel exercise-panel" aria-label="Apply it at work"><span className="lesson-step">APPLY IT AT WORK</span><h3>{scenario.workplaceExercise.title}</h3><p>{scenario.workplaceExercise.instructions}</p><p><b>Evidence to capture:</b> {scenario.workplaceExercise.evidenceToCapture}</p><button className="outline-btn" onClick={() => navigate({ view: 'progress' })}>Log workplace impact</button></section>
      {review && <p className="review-note" role="status">Your {progress && progress.attempts > 1 ? 'next' : 'first'} retention review is due {review.dueOn}. Three recall questions, about 5 minutes.</p>}
      <div className="compare-actions"><button className="primary-btn" onClick={reset}>Practise again ↻</button><button className="outline-btn" onClick={() => navigate({ view: 'dashboard' })}>Back to dashboard</button><button className="outline-btn" onClick={() => navigate({ view: 'practice', library: true })}>Scenario library</button></div>
    </div>}
  </section>
}
