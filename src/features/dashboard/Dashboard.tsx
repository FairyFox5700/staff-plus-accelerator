import type { CSSProperties } from 'react'
import { conceptLabel } from '../../domain/selection'
import type { Selection } from '../../domain/selection'
import type { WeeklyPlan } from '../../domain/planning'
import { REVIEW_MINUTES } from '../../domain/planning'
import { daysBetween } from '../../domain/srs'
import { nextWeekStart } from '../../domain/week'
import type { biggestGap, recommendResources } from '../../domain/engine'
import type { AppState, Resource, View } from '../../types'
import type { Route } from '../../app/route'
import { topics } from '../../content/curriculum'
import { dateLabel, relativeDays } from './dateLabel'


interface DashboardProps {
  state: AppState
  today: string
  gap: ReturnType<typeof biggestGap>
  selection: Selection | null
  plan: WeeklyPlan
  recommendations: ReturnType<typeof recommendResources>
  go: (view: View) => void
  open: (route: Route) => void
}

export function Dashboard({ state, today, gap, selection, plan, recommendations, go, open }: DashboardProps) {
  const latest = state.evaluations[0]
  const scenario = selection?.scenario
  const topic = scenario && topics.find(t => t.id === scenario.topicId)
  const isReview = selection?.kind === 'review'
  const minutes = scenario ? (isReview ? REVIEW_MINUTES : scenario.estimatedMinutes) : 0
  const remaining = plan.remainingMinutes
  const fits = minutes <= remaining
  const resetLabel = dateLabel(nextWeekStart(today))

  return <section className="page dashboard-page">
    <div className="page-heading"><div><span className="eyebrow">{dateLabel(today)}</span><h1>Good evening, Iryna.</h1><p>Your highest-leverage move is to connect technical decisions to measurable business outcomes.</p></div><button className="outline-btn" onClick={() => go('progress')}>View progress <span aria-hidden="true">→</span></button></div>
    <div className="dashboard-grid">
      <section className="session-card dark-card" aria-label="Today’s session">
        <div className="card-kicker"><span>TODAY'S SESSION</span>{scenario && <span className="time-pill">{minutes} MIN</span>}</div>
        {scenario && topic && !fits ? <>
          <p className="session-number">{remaining === 0 ? 'WEEKLY BUDGET COMPLETE' : 'NEXT UP · WAITING FOR NEXT WEEK'}</p>
          <h2>{remaining === 0 ? 'This week’s budget is complete.' : 'Not enough time left this week.'}</h2>
          <p>{remaining === 0 ? 'You have used all 90 minutes this week.' : `“${scenario.title}” needs ${minutes} min and you have ${remaining} min left.`} Your weekly budget resets on {resetLabel}, and this will be waiting for you.</p>
          <p className="session-why"><b>Why wait:</b> the 90-minute weekly cap keeps the habit sustainable. {plan.items.length ? 'Something shorter still fits; see this week’s plan below.' : 'Use the time to apply what you have learned at work and log the impact.'}</p>
          <button className="primary-btn light" onClick={() => go('progress')}>Log workplace impact <span aria-hidden="true">→</span></button>
        </> : scenario && topic ? <>
          <p className="session-number">{isReview ? 'RETENTION REVIEW' : `TOPIC ${topic.order} OF 8`} · {topic.title.toUpperCase()}</p>
          <h2>{scenario.title}</h2>
          <p>{isReview ? 'Recall the three key ideas from this scenario to keep them from fading.' : scenario.summary}</p>
          <div className="session-skills">{scenario.concepts.map(c => <span key={c}>{conceptLabel(c)}</span>)}</div>
          <p className="session-why"><b>Why this session:</b> {selection.reason}</p>
          <button className="primary-btn light" onClick={() => open({ view: 'practice', scenarioId: scenario.id })}>{isReview ? 'Start review' : 'Start session'} <span aria-hidden="true">→</span></button>
        </> : <>
          <p className="session-number">ALL SCENARIOS COMPLETE</p>
          <h2>Nothing is due. Apply it at work.</h2>
          <p>You have completed every Business Impact scenario and no review is due. Log a workplace application, or browse the library to practise again.</p>
          <button className="primary-btn light" onClick={() => open({ view: 'practice', library: true })}>Open scenario library <span aria-hidden="true">→</span></button>
        </>}
      </section>
      <article className="gap-card panel">
        <div className="card-kicker"><span>BIGGEST SKILL GAP</span><button className="text-btn" onClick={() => go('progress')}>Details →</button></div>
        <div className="score-ring" role="img" aria-label={`${gap.name} score ${gap.score.toFixed(1)} out of 5`} style={{'--value': `${gap.score / 5 * 360}deg`} as CSSProperties}><span><b>{gap.score.toFixed(1)}</b><small>/ 5</small></span></div>
        <h2>{gap.name}</h2><p>Target {gap.target.toFixed(1)} · Gap {(gap.target-gap.score).toFixed(1)}</p>
        <div className="mini-bars"><label>Knowledge <i><b style={{width:`${gap.knowledge/5*100}%`}}/></i><span>{gap.knowledge}</span></label><label>Demonstrated <i><b style={{width:`${gap.demonstrated/5*100}%`}}/></i><span>{gap.demonstrated}</span></label><label>Workplace impact <i><b style={{width:`${gap.impact/5*100}%`}}/></i><span>{gap.impact}</span></label></div>
      </article>
      <article className="week-card panel"><div className="card-kicker"><span>THIS WEEK</span><span>RESET MON</span></div><div className="budget"><b>{state.weeklyUsed}</b><span>/ 90 min</span></div><div className="budget-bar"><i style={{width:`${state.weeklyUsed/90*100}%`}}/></div><div className="week-stats"><span><b>{state.completedExercises}</b><small>Exercises done</small></span><span><b>{state.achievements.filter(a=>a.type==='impact').length}</b><small>Applied at work</small></span><span><b>{90-state.weeklyUsed}</b><small>Minutes remain</small></span></div></article>
      <article className="assessment-card panel">
        {latest ? <>
          <div className="card-kicker"><span>RECENT ASSESSMENT</span><span>{relativeDays(daysBetween(latest.date, today))}</span></div><h3>{latest.title}</h3><div className="assessment-score"><b>{latest.overall}</b><span>/ 5</span><small>DEVELOPING</small></div><p>{latest.summary}</p><button className="text-btn" onClick={() => go('progress')}>Review evidence →</button>
        </> : <>
          <div className="card-kicker"><span>RECENT ASSESSMENT</span></div><h3>No assessments yet</h3><p>Complete a scenario to see evidence-based feedback here.</p>
        </>}
      </article>
    </div>
    <section className="plan-section" aria-label="This week’s plan">
      <div className="section-heading"><div><span className="eyebrow">THIS WEEK'S PLAN</span><h2>Fits your remaining {plan.remainingMinutes} minutes.</h2></div><span className="plan-sum"><b data-testid="plan-total">{plan.plannedMinutes}</b> of {plan.remainingMinutes} min planned</span></div>
      {plan.items.length ? <ol className="plan-list">{plan.items.map((item, i) => <li key={item.scenarioId} className="plan-item panel">
        <span className="plan-index" aria-hidden="true">0{i + 1}</span>
        <div><div className="meta-row"><span>{item.kind === 'review' ? 'Retention review' : 'New scenario'}</span><span>{item.minutes} min</span></div><b>{item.title}</b><p>{item.reason}</p></div>
        <button className="text-btn" onClick={() => open({ view: 'practice', scenarioId: item.scenarioId })}>{item.kind === 'review' ? 'Review' : 'Open'} →</button>
      </li>)}</ol> : <div className="empty panel">Nothing more fits this week. Reviews are capped at 10 minutes and the plan never exceeds your 90-minute budget.</div>}
    </section>
    <div className="section-heading"><div><span className="eyebrow">RECOMMENDED NEXT</span><h2>Learn only what closes the gap.</h2></div><button className="text-btn" onClick={() => go('resources')}>Resource library →</button></div>
    <div className="recommendation-row">{recommendations.length ? recommendations.map(({resource, reason}, i) => <ResourceRecommendation key={resource.id} resource={resource} reason={reason} number={i+1}/>) : <div className="empty panel">No more resources needed. Your current gaps are demonstrated—apply the skill at work.</div>}</div>
  </section>
}

function ResourceRecommendation({resource, reason, number}:{resource:Resource;reason:string;number:number}) { return <article className="recommend-card panel"><div className="recommend-number">0{number}</div><div><div className="meta-row"><span>{resource.format}</span><span>{resource.minutes} min</span><span>{resource.access}</span></div><h3>{resource.name}</h3><p className="author">{resource.author}</p><p>{reason}</p><a href={resource.url} target="_blank" rel="noreferrer">Open direct link ↗</a></div><span className="quality">{resource.score}<small>/100</small></span></article> }
