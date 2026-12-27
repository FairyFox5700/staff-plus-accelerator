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

export interface AppState {
  skills: Skill[]
  resourceProgress: ResourceProgress[]
  evaluations: Evaluation[]
  achievements: Achievement[]
  weeklyUsed: number
  completedExercises: number
}
