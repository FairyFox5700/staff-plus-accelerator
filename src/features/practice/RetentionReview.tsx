import { useState } from 'react'
import type { ReactNode } from 'react'
import { gradeRetention } from '../../domain/srs'
import { recordRetentionReview } from '../../domain/progress'
import { REVIEW_MINUTES } from '../../domain/planning'
import type { Scenario } from '../../domain/curriculum'
import type { Route } from '../../app/route'
import type { StateUpdate } from '../../app/useAppState'
import type { AppState } from '../../types'

interface ReviewProps {
  sections: ReactNode
  scenario: Scenario
  today: string
  update: (change: StateUpdate) => AppState
  navigate: (route: Route) => void
}

interface Summary { passed: boolean; recalled: number; dueOn: string }

/** Spaced-repetition recall check: the learner self-grades each question after seeing the answer. */
export function RetentionReview({ sections, scenario, today, update, navigate }: ReviewProps) {
  const [revealed, setRevealed] = useState<Set<string>>(new Set())
  const [grades, setGrades] = useState<Record<string, boolean>>({})
  const [summary, setSummary] = useState<Summary | null>(null)
  const questions = scenario.retentionQuestions
  const allGraded = questions.every(q => grades[q.id] !== undefined)

  const finish = () => {
    if (summary || !allGraded) return
    const recalled = questions.map(q => grades[q.id])
    const next = update(current => recordRetentionReview(current, scenario, recalled, today))
    const item = next.reviewItems.find(r => r.scenarioId === scenario.id)
    setSummary({ passed: gradeRetention(recalled), recalled: recalled.filter(Boolean).length, dueOn: item?.dueOn ?? today })
  }

  return <section className="page practice-page">
    {sections}
    <div className="practice-top"><div><span className="eyebrow">SPACED REPETITION · ABOUT {REVIEW_MINUTES} MIN</span><h1>Retention review</h1><p className="review-scenario">{scenario.title}</p></div></div>
    {!summary && <div className="review-layout">
      <p className="review-intro">Answer each question from memory first, then reveal the answer and grade yourself honestly. Two of three recalled counts as a pass; a miss brings the concept back tomorrow.</p>
      {questions.map((q, i) => {
        const open = revealed.has(q.id)
        return <div className="panel review-question" role="group" aria-label={`Question ${i + 1} of ${questions.length}`} key={q.id}>
          <span className="lesson-step">QUESTION {i + 1} OF {questions.length}</span>
          <p className="review-prompt">{q.question}</p>
          {!open && <button className="outline-btn" onClick={() => setRevealed(new Set(revealed).add(q.id))}>Reveal answer</button>}
          {open && <>
            <div className="review-answer"><p>{q.answer}</p><p className="review-explanation">{q.explanation}</p></div>
            <div className="grade-row">
              <button className={grades[q.id] === true ? 'active' : ''} aria-pressed={grades[q.id] === true} onClick={() => setGrades({ ...grades, [q.id]: true })}>I recalled it</button>
              <button className={grades[q.id] === false ? 'active' : ''} aria-pressed={grades[q.id] === false} onClick={() => setGrades({ ...grades, [q.id]: false })}>I missed it</button>
            </div>
          </>}
        </div>
      })}
      <div className="composer-foot"><span>{Object.keys(grades).length} of {questions.length} graded</span><button className="primary-btn" disabled={!allGraded} onClick={finish}>Finish review <span aria-hidden="true">→</span></button></div>
    </div>}
    {summary && <div className="panel review-summary" role="status">
      <h2>{summary.passed ? 'Review passed' : 'Not yet. This one returns tomorrow.'}</h2>
      <p>You recalled {summary.recalled} of {questions.length}. {summary.passed ? 'The next interval is longer.' : 'The schedule restarts at one day so the concepts you missed come back soon.'}</p>
      <p><b>Next review: {summary.dueOn}</b></p>
      <div className="compare-actions"><button className="primary-btn" onClick={() => navigate({ view: 'dashboard' })}>Back to dashboard</button><button className="outline-btn" onClick={() => navigate({ view: 'practice', library: true })}>Scenario library</button></div>
    </div>}
  </section>
}
