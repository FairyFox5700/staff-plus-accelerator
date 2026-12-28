export type View = 'dashboard' | 'learn' | 'practice' | 'resources' | 'progress'
export type ResourceFormat = 'video' | 'article' | 'book' | 'podcast' | 'research'
export type Difficulty = 'Beginner' | 'Intermediate' | 'Advanced'
export type Access = 'Free' | 'Paid' | 'Freemium'

export interface Skill {
  id: string
  name: string
  score: number
  target: number
  knowledge: number
  demonstrated: number
  impact: number
  trend: number
}

export interface Resource {
  id: string
  name: string
  url: string
  author: string
  format: ResourceFormat
  category: string
  difficulty: Difficulty
  minutes: number
  outcomes: string[]
  score: number
  access: Access
  verified: string
  practical: boolean
  concepts: string[]
}

export interface ResourceProgress {
  resourceId: string
  status: 'saved' | 'in-progress' | 'completed' | 'dismissed'
  assessmentScore?: number
}

export interface EvaluationScore {
  dimension: string
  score: number
  evidence: string
}

export interface Evaluation {
  id: string
  scenarioId?: string
  date: string
  title: string
  scores: EvaluationScore[]
  overall: number
  summary: string
}

export interface Achievement {
  id: string
  type: 'knowledge' | 'demonstration' | 'impact'
  title: string
  detail: string
  date: string
}

export interface ScenarioProgress {
  scenarioId: string
  attempts: number
  firstCompletedOn: string
  lastCompletedOn: string
  latestScore: number
  bestScore: number
}

export interface ReviewItem {
  scenarioId: string
  /** Number of consecutive passed reviews, 0–4. Indexes the 1/3/7/16/35 day ladder. */
  stage: number
  dueOn: string
  lapses: number
  lastReviewedOn?: string
}

export interface AppState {
  skills: Skill[]
  resourceProgress: ResourceProgress[]
  evaluations: Evaluation[]
  achievements: Achievement[]
  scenarioProgress: ScenarioProgress[]
  reviewItems: ReviewItem[]
  /** Demonstrated proficiency (0–5) per concept slug. Missing means never demonstrated. */
  conceptScores: Record<string, number>
  /** Minutes spent this week on scenarios and retention reviews, 0–90. */
  weeklyUsed: number
  /** The part of `weeklyUsed` spent on retention reviews; the weekly plan caps these at 10 minutes. */
  weeklyReviewMinutes: number
  /** Monday (ISO date) of the week the weekly counters belong to. A later Monday resets them. */
  weekStart: string
  completedExercises: number
}
