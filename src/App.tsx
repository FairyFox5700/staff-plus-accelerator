import { useMemo, useState } from 'react'
import './App.css'
import { initialState, resources } from './data'
import { biggestGap, evaluateResponse, recommendResources } from './engine'
import type { Access, AppState, Resource, View } from './types'

const STORE = 'staffplus-accelerator:v1'
const nav: { id: View; label: string; mark: string }[] = [
  { id: 'dashboard', label: 'Dashboard', mark: '⌂' },
  { id: 'learn', label: 'Learn', mark: '◫' },
  { id: 'practice', label: 'Practice', mark: '◇' },
  { id: 'resources', label: 'Resources', mark: '▤' },
  { id: 'progress', label: 'Progress', mark: '↗' },
]

function loadState(): AppState {
  try { return { ...initialState, ...JSON.parse(localStorage.getItem(STORE) || '') } } catch { return initialState }
}

function App() {
  const [view, setView] = useState<View>('dashboard')
  const [state, setState] = useState<AppState>(loadState)
  const update = (next: AppState) => { setState(next); localStorage.setItem(STORE, JSON.stringify(next)) }
  const gap = biggestGap(state.skills)
  const recommendations = useMemo(() => recommendResources(state.skills, resources, state.resourceProgress), [state.skills, state.resourceProgress])

  return <div className="app-shell">
    <aside className="side-nav">
      <button className="brand" onClick={() => setView('dashboard')} aria-label="Staff Plus Accelerator home">
        <span className="brand-mark">S+</span><span><b>Staff+</b><small>ACCELERATOR</small></span>
      </button>
      <nav aria-label="Main navigation">{nav.map(item => <button key={item.id} className={view === item.id ? 'active' : ''} onClick={() => setView(item.id)}><span>{item.mark}</span>{item.label}</button>)}</nav>
      <div className="principle"><span>OPERATING PRINCIPLE</span><p>Learn less.<br/>Understand deeply.<br/>Apply at work.</p></div>
      <div className="profile"><span className="avatar">IT</span><span><b>Iryna</b><small>Software Engineer</small></span><i>⌄</i></div>
    </aside>
    <main>
      <header className="topbar"><div><span className="mobile-brand">S+</span><span className="eyebrow">STAFF+ DEVELOPMENT</span></div><div className="top-actions"><span className="week-dot"></span><span>{90 - state.weeklyUsed} min left</span><button aria-label="Notifications">○</button></div></header>
      {view === 'dashboard' && <Dashboard state={state} gap={gap} recommendations={recommendations} go={setView} />}
      {view === 'learn' && <Learn recommendations={recommendations} go={setView} />}
      {view === 'practice' && <Practice state={state} update={update} />}
      {view === 'resources' && <Resources state={state} update={update} />}
      {view === 'progress' && <Progress state={state} update={update} />}
    </main>
    <nav className="mobile-nav" aria-label="Mobile navigation">{nav.map(item => <button key={item.id} className={view === item.id ? 'active' : ''} onClick={() => setView(item.id)}><span>{item.mark}</span><small>{item.label}</small></button>)}</nav>
  </div>
}

function Dashboard({ state, gap, recommendations, go }: { state: AppState; gap: ReturnType<typeof biggestGap>; recommendations: ReturnType<typeof recommendResources>; go: (v: View) => void }) {
  const latest = state.evaluations[0]
  return <section className="page dashboard-page">
    <div className="page-heading"><div><span className="eyebrow">SUNDAY, 27 DECEMBER</span><h1>Good evening, Iryna.</h1><p>Your highest-leverage move is to connect technical decisions to measurable business outcomes.</p></div><button className="outline-btn" onClick={() => go('progress')}>View progress <span>→</span></button></div>
    <div className="dashboard-grid">
      <article className="session-card dark-card">
        <div className="card-kicker"><span>TODAY'S SESSION</span><span className="time-pill">20 MIN</span></div>
        <p className="session-number">SESSION 08 · BUSINESS IMPACT</p>
        <h2>Should we invest in improving the AI routing system?</h2>
        <p>Build a quantified recommendation when model accuracy is poor—but the business value is unclear.</p>
        <div className="session-skills"><span>ROI reasoning</span><span>Decision quality</span><span>Executive clarity</span></div>
        <button className="primary-btn light" onClick={() => go('practice')}>Start session <span>→</span></button>
      </article>
      <article className="gap-card panel">
        <div className="card-kicker"><span>BIGGEST SKILL GAP</span><button className="text-btn" onClick={() => go('progress')}>Details →</button></div>
        <div className="score-ring" style={{'--value': `${gap.score / 5 * 360}deg`} as React.CSSProperties}><span><b>{gap.score.toFixed(1)}</b><small>/ 5</small></span></div>
        <h2>{gap.name}</h2><p>Target {gap.target.toFixed(1)} · Gap {(gap.target-gap.score).toFixed(1)}</p>
        <div className="mini-bars"><label>Knowledge <i><b style={{width:`${gap.knowledge/5*100}%`}}/></i><span>{gap.knowledge}</span></label><label>Demonstrated <i><b style={{width:`${gap.demonstrated/5*100}%`}}/></i><span>{gap.demonstrated}</span></label><label>Workplace impact <i><b style={{width:`${gap.impact/5*100}%`}}/></i><span>{gap.impact}</span></label></div>
      </article>
      <article className="week-card panel"><div className="card-kicker"><span>THIS WEEK</span><span>RESET MON</span></div><div className="budget"><b>{state.weeklyUsed}</b><span>/ 90 min</span></div><div className="budget-bar"><i style={{width:`${state.weeklyUsed/90*100}%`}}/></div><div className="week-stats"><span><b>{state.completedExercises}</b><small>Exercises done</small></span><span><b>{state.achievements.filter(a=>a.type==='impact').length}</b><small>Applied at work</small></span><span><b>{90-state.weeklyUsed}</b><small>Minutes remain</small></span></div></article>
      <article className="assessment-card panel"><div className="card-kicker"><span>RECENT ASSESSMENT</span><span>3 DAYS AGO</span></div><h3>{latest.title}</h3><div className="assessment-score"><b>{latest.overall}</b><span>/ 5</span><small>DEVELOPING</small></div><p>{latest.summary}</p><button className="text-btn" onClick={() => go('progress')}>Review evidence →</button></article>
    </div>
    <div className="section-heading"><div><span className="eyebrow">RECOMMENDED NEXT</span><h2>Learn only what closes the gap.</h2></div><button className="text-btn" onClick={() => go('resources')}>Resource library →</button></div>
    <div className="recommendation-row">{recommendations.length ? recommendations.map(({resource, reason}, i) => <ResourceRecommendation key={resource.id} resource={resource} reason={reason} number={i+1}/>) : <div className="empty panel">No more resources needed. Your current gaps are demonstrated—apply the skill at work.</div>}</div>
  </section>
}

function ResourceRecommendation({resource, reason, number}:{resource:Resource;reason:string;number:number}) { return <article className="recommend-card panel"><div className="recommend-number">0{number}</div><div><div className="meta-row"><span>{resource.format}</span><span>{resource.minutes} min</span><span>{resource.access}</span></div><h3>{resource.name}</h3><p className="author">{resource.author}</p><p>{reason}</p><a href={resource.url} target="_blank" rel="noreferrer">Open direct link ↗</a></div><span className="quality">{resource.score}<small>/100</small></span></article> }

function Learn({ recommendations, go }:{recommendations:ReturnType<typeof recommendResources>;go:(v:View)=>void}) { return <section className="page"><div className="page-heading"><div><span className="eyebrow">FOCUSED LEARNING</span><h1>One concept. One decision.</h1><p>Today: connect an engineering investment to a measurable business outcome.</p></div></div><div className="learn-layout"><article className="lesson panel"><span className="lesson-step">01 · CONCEPT</span><h2>Expected value, not technical elegance</h2><p>Staff+ engineers frame investment as a decision under uncertainty. Compare the expected value of acting, delaying, or doing nothing.</p><div className="formula"><span>Expected value</span><b>(Outcome value × probability) − total cost</b></div><h3>Use this four-line decision frame</h3><ol><li><b>Outcome:</b> Which customer or business metric changes?</li><li><b>Baseline:</b> What happens if we do nothing?</li><li><b>Options:</b> What is the smallest reversible test?</li><li><b>Threshold:</b> What result earns further investment?</li></ol><button className="primary-btn" onClick={()=>go('practice')}>Apply it in a scenario →</button></article><aside className="lesson-side"><div className="panel compact"><span className="lesson-step">WHY THIS NOW</span><p>Your latest answer explained the technical problem, but did not quantify its cost or define a decision threshold.</p></div><div className="panel compact"><span className="lesson-step">TARGETED RESOURCES</span>{recommendations.map(r=><a className="small-resource" href={r.resource.url} target="_blank" rel="noreferrer" key={r.resource.id}><b>{r.resource.name}</b><span>{r.resource.minutes} min · {r.resource.score}/100 ↗</span></a>)}</div><div className="panel compact"><span className="lesson-step">RETENTION CHECK</span><p>After the scenario, you will answer three short recall questions. A missed concept returns in 3 days.</p></div></aside></div></section> }

function Practice({state, update}:{state:AppState;update:(s:AppState)=>void}) {
  const [phase,setPhase]=useState<'brief'|'attempt'|'evaluated'|'answer'>('brief')
  const [response,setResponse]=useState('')
  const [result,setResult]=useState<ReturnType<typeof evaluateResponse>|null>(null)
  const submit=()=>{ const evaluated=evaluateResponse(response); setResult(evaluated); setPhase('evaluated'); const evaluation={id:`eval-${Date.now()}`,date:new Date().toISOString().slice(0,10),title:'AI routing investment decision',overall:evaluated.overall,summary:evaluated.feedback,scores:evaluated.scores}; update({...state,evaluations:[evaluation,...state.evaluations],completedExercises:state.completedExercises+1,weeklyUsed:Math.min(90,state.weeklyUsed+20)}) }
  return <section className="page practice-page"><div className="practice-top"><div><span className="eyebrow">DIRECTOR SIMULATION · SESSION 08</span><h1>Make the investment decision.</h1></div><div className="phase-track"><span className="done">Brief</span><span className={phase!=='brief'?'done':''}>Your decision</span><span className={phase==='evaluated'||phase==='answer'?'done':''}>Assessment</span><span className={phase==='answer'?'done':''}>Compare</span></div></div>
  {phase==='brief'&&<article className="scenario dark-card"><div className="card-kicker"><span>YOUR DIRECTOR ASKS</span><span className="time-pill">20 MIN</span></div><blockquote>“Our AI support-ticket router is only 72% accurate. Engineering wants six weeks to improve it. Should I fund the work?”</blockquote><div className="scenario-grid"><div><span>CONTEXT</span><p>120,000 tickets/month. Misrouted tickets add handling time and delay response. The team has not quantified the downstream cost.</p></div><div><span>CONSTRAINTS</span><p>Six engineers. Competing reliability work. Product wants a decision this week. No new headcount.</p></div></div><p className="director-note"><b>Director:</b> “Don't give me a better-model argument. Give me an investment decision.”</p><button className="primary-btn light" onClick={()=>setPhase('attempt')}>Build my recommendation →</button></article>}
  {phase==='attempt'&&<div className="attempt-layout"><article className="panel prompt-panel"><span className="lesson-step">YOUR RESPONSE</span><h2>What do you recommend, and why?</h2><textarea value={response} onChange={e=>setResponse(e.target.value)} placeholder="State your decision, quantify the outcome, compare alternatives, name risks and explain how you would align stakeholders…"/><div className="composer-foot"><span>{response.trim()?response.trim().split(/\s+/).length:0} words · aim for 80–180</span><button className="primary-btn" disabled={response.trim().split(/\s+/).length<25} onClick={submit}>Submit for assessment →</button></div></article><aside className="panel coach-rail"><span className="lesson-step">DECISION CHECK</span>{['Clear recommendation','Customer or business metric','Baseline / do-nothing cost','Options and trade-offs','Success threshold','Stakeholder plan'].map(x=><label key={x}><input type="checkbox"/> {x}</label>)}<p>The model answer remains locked until you submit.</p></aside></div>}
  {phase==='evaluated'&&result&&<div><div className="result-head"><div><span className="eyebrow">DEMO EVALUATOR · HEURISTIC</span><h2>Assessment: {result.overall}/5</h2><p>{result.feedback}</p></div><button className="primary-btn" onClick={()=>setPhase('answer')}>Reveal model answer →</button></div><div className="score-grid">{result.scores.map(s=><article className="panel" key={s.dimension}><div><span>{s.dimension}</span><b>{s.score}/5</b></div><p>{s.evidence}</p></article>)}</div><p className="honesty-note">This zero-key demo uses transparent keyword and structure heuristics. It demonstrates the workflow—not a production-quality AI judgment.</p></div>}
  {phase==='answer'&&result&&<div className="compare-grid"><article className="panel"><span className="lesson-step">YOUR ANSWER</span><p className="response-copy">{response}</p></article><article className="panel model-answer"><span className="lesson-step">MODEL ANSWER</span><p><b>Recommendation:</b> Do not fund six weeks yet. Fund a two-week measurement and experiment phase.</p><p><b>Reasoning:</b> Translate each misroute into handling minutes, delay and retention risk. Establish the monthly cost baseline, then test a targeted change on the highest-volume ticket categories.</p><p><b>Decision rule:</b> Continue only if the experiment indicates annualised benefit above 3× fully loaded engineering cost, without worsening high-severity routing.</p><p><b>Alignment:</b> Agree the baseline with Support Ops and Finance, the customer metric with Product, and the guardrail with Reliability.</p></article><button className="primary-btn" onClick={()=>setPhase('brief')}>Practise again ↻</button></div>}
  </section>
}

function Resources({state,update}:{state:AppState;update:(s:AppState)=>void}) {
 const [query,setQuery]=useState(''); const [access,setAccess]=useState<'All'|Access>('All'); const [selected,setSelected]=useState<Resource|null>(null)
 const filtered=resources.filter(r=>(access==='All'||r.access===access)&&`${r.name} ${r.author} ${r.category} ${r.concepts.join(' ')}`.toLowerCase().includes(query.toLowerCase()))
 const status=(id:string)=>state.resourceProgress.find(p=>p.resourceId===id)?.status
 const mark=(id:string,next:'saved'|'completed')=>update({...state,resourceProgress:[...state.resourceProgress.filter(p=>p.resourceId!==id),{resourceId:id,status:next,...(next==='completed'?{assessmentScore:80}:{})}]})
 return <section className="page"><div className="page-heading"><div><span className="eyebrow">CURATED RESOURCE LIBRARY</span><h1>High signal. Low noise.</h1><p>{resources.length} verified resources for Staff+ growth. The recommendation engine uses no more than two at a time.</p></div></div><div className="resource-tools"><input aria-label="Search resources" placeholder="Search title, author, skill or concept…" value={query} onChange={e=>setQuery(e.target.value)}/><div>{(['All','Free','Freemium','Paid'] as const).map(x=><button className={access===x?'active':''} onClick={()=>setAccess(x)} key={x}>{x}</button>)}</div></div><div className="resource-count">{filtered.length} RESOURCES · VERIFIED 27 DEC 2026</div><div className="resource-table">{filtered.map(r=><article className="resource-line" key={r.id} onClick={()=>setSelected(r)}><div className="resource-format">{r.format.slice(0,1).toUpperCase()}</div><div className="resource-main"><div className="meta-row"><span>{r.category}</span><span>{r.difficulty}</span></div><h3>{r.name}</h3><p>{r.author}</p><div className="concepts">{r.concepts.slice(0,3).map(c=><span key={c}>{c}</span>)}</div></div><div className="resource-metrics"><b>{r.score}<small>/100</small></b><span>{r.minutes} min</span><span className={`access ${r.access.toLowerCase()}`}>{r.access}</span></div><div className="resource-actions"><button onClick={e=>{e.stopPropagation();mark(r.id,'saved')}}>{status(r.id)==='saved'?'Saved ✓':'Save'}</button><a onClick={e=>e.stopPropagation()} href={r.url} target="_blank" rel="noreferrer">Open ↗</a></div></article>)}</div>{selected&&<div className="modal-backdrop" onClick={()=>setSelected(null)}><article className="resource-modal" onClick={e=>e.stopPropagation()}><button className="close" onClick={()=>setSelected(null)}>×</button><span className="eyebrow">{selected.format} · {selected.category}</span><h2>{selected.name}</h2><p className="author">{selected.author}</p><div className="detail-grid"><span><b>{selected.score}/100</b>Quality / relevance</span><span><b>{selected.minutes} min</b>Estimated time</span><span><b>{selected.access}</b>Access</span><span><b>{selected.difficulty}</b>Difficulty</span></div><h3>Key learning outcomes</h3><ul>{selected.outcomes.map(x=><li key={x}>{x}</li>)}</ul><p className="verified">Last verified: {selected.verified}</p><div className="modal-actions"><button className="outline-btn" onClick={()=>mark(selected.id,'completed')}>Mark completed</button><a className="primary-btn" href={selected.url} target="_blank" rel="noreferrer">Open direct link ↗</a></div></article></div>}</section>
}

function Progress({state,update}:{state:AppState;update:(s:AppState)=>void}) { const [showForm,setShowForm]=useState(false);const [text,setText]=useState('');const add=()=>{if(!text.trim())return;update({...state,achievements:[{id:`a-${Date.now()}`,type:'impact',title:'Workplace application',detail:text,date:new Date().toISOString().slice(0,10)},...state.achievements]});setText('');setShowForm(false)};return <section className="page"><div className="page-heading"><div><span className="eyebrow">EVIDENCE OF GROWTH</span><h1>Progress means demonstrated skill.</h1><p>Knowledge, realistic practice and workplace impact are tracked separately.</p></div><button className="primary-btn" onClick={()=>setShowForm(true)}>+ Log workplace impact</button></div><div className="progress-table panel"><div className="progress-row head"><span>Skill</span><span>Knowledge</span><span>Demonstrated</span><span>Impact</span><span>Effective</span></div>{state.skills.map(s=><div className="progress-row" key={s.id}><strong>{s.name}</strong>{[['knowledge',s.knowledge],['demonstrated',s.demonstrated],['impact',s.impact]].map(([k,v])=><span className="progress-cell" key={String(k)}><i><b style={{width:`${Number(v)/5*100}%`}}/></i>{Number(v).toFixed(1)}</span>)}<span className="effective"><b>{s.score.toFixed(1)}</b><small className={s.trend>=0?'up':'down'}>{s.trend>=0?'↑':'↓'} {Math.abs(s.trend).toFixed(1)}</small></span></div>)}</div><div className="progress-lower"><article className="panel"><div className="card-kicker"><span>RECENT EVIDENCE</span><span>{state.evaluations.length} ASSESSMENTS</span></div>{state.evaluations.slice(0,4).map(e=><div className="evidence-line" key={e.id}><span>{e.date}</span><div><b>{e.title}</b><p>{e.summary}</p></div><strong>{e.overall}/5</strong></div>)}</article><article className="panel"><div className="card-kicker"><span>PRACTICAL ACHIEVEMENTS</span><span>{state.achievements.length} TOTAL</span></div>{state.achievements.map(a=><div className="achievement" key={a.id}><span className={a.type}>{a.type.slice(0,1).toUpperCase()}</span><div><b>{a.title}</b><p>{a.detail}</p><small>{a.date} · {a.type}</small></div></div>)}</article></div>{showForm&&<div className="modal-backdrop" onClick={()=>setShowForm(false)}><article className="resource-modal" onClick={e=>e.stopPropagation()}><button className="close" onClick={()=>setShowForm(false)}>×</button><span className="eyebrow">WORKPLACE EVIDENCE</span><h2>What did you apply?</h2><p>Record the decision, people influenced and measurable result. Self-reported evidence is labelled as such.</p><textarea value={text} onChange={e=>setText(e.target.value)} placeholder="Example: Presented a business case that secured…"/><button className="primary-btn" onClick={add}>Save impact evidence</button></article></div>}</section>}

export default App
