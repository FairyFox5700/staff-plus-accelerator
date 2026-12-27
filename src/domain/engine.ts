import type { Resource, ResourceProgress, Skill } from '../types'

export interface Recommendation {
  resource: Resource
  reason: string
}

export function biggestGap(skills: Skill[]): Skill {
  return [...skills].sort((a, b) => (b.target - b.score) - (a.target - a.score) || a.id.localeCompare(b.id))[0]
}

export function recommendResources(
  skills: Skill[],
  resources: Resource[],
  progress: ResourceProgress[],
): Recommendation[] {
  const demonstrated = skills.filter(isSkillDemonstrated)
  const gaps = [...skills]
    .filter(s => !demonstrated.some(d => d.id === s.id))
    .sort((a, b) => (b.target - b.score) - (a.target - a.score) || a.id.localeCompare(b.id))
  const done = new Set(progress.filter(p => p.status === 'completed' || p.status === 'dismissed').map(p => p.resourceId))
  const recommendations: Recommendation[] = []

  for (const gap of gaps) {
    const candidates = resources
      .filter(r => r.access === 'Free' && r.practical && !done.has(r.id))
      .filter(r => r.category.toLowerCase().includes(gap.name.toLowerCase().split(' ')[0]) || r.concepts.some(c => c.toLowerCase().includes(gap.id)))
      .sort((a, b) => b.score - a.score || a.minutes - b.minutes || a.id.localeCompare(b.id))
    for (const resource of candidates) {
      if (recommendations.some(r => r.resource.id === resource.id)) continue
      recommendations.push({
        resource,
        reason: `${gap.name} is your largest active gap (${gap.score.toFixed(1)}/${gap.target.toFixed(1)}). This is free, practical and covers ${resource.concepts.slice(0, 2).join(' and ')}.`,
      })
      if (recommendations.length === 2) return recommendations
    }
  }
  return recommendations
}

export function evaluateResponse(response: string): { overall: number; scores: { dimension: string; score: number; evidence: string }[]; feedback: string } {
  const text = response.trim()
  const lower = text.toLowerCase()
  const firstSentence = text.split(/[.!?]/).find(Boolean)?.trim() || 'No specific evidence found.'
  const signals = {
    business: /revenue|cost|customer|business|value|roi|conversion|retention/.test(lower),
    quantitative: /\d|metric|baseline|percent|measure|experiment/.test(lower),
    strategic: /trade.?off|option|priority|hypothesis|risk|alternative/.test(lower),
    technical: /accuracy|latency|model|system|architecture|data|quality/.test(lower),
    communication: /recommend|decision|because|therefore|first|next/.test(lower),
    influence: /stakeholder|product|finance|team|align|director|partner/.test(lower),
  }
  const lengthBonus = text.split(/\s+/).length >= 70 ? 1 : 0
  const score = (present: boolean, extra = 0) => Math.max(1, Math.min(5, 2 + Number(present) + lengthBonus + extra))
  const rows = [
    ['Business understanding', score(signals.business), signals.business ? firstSentence : 'No explicit customer, cost or value connection found.'],
    ['Quantitative reasoning', score(signals.quantitative), signals.quantitative ? firstSentence : 'No baseline, target or measurement plan found.'],
    ['Strategic judgment', score(signals.strategic), signals.strategic ? firstSentence : 'No alternatives, risks or trade-offs made explicit.'],
    ['Technical judgment', score(signals.technical), signals.technical ? firstSentence : 'Technical mechanism and constraints need more detail.'],
    ['Communication', score(signals.communication), signals.communication ? firstSentence : 'The recommendation is not yet explicit.'],
    ['Influence', score(signals.influence), signals.influence ? firstSentence : 'Stakeholders and alignment plan are missing.'],
  ] as const
  const scores = rows.map(([dimension, value, evidence]) => ({ dimension, score: value, evidence }))
  const overall = Math.round((scores.reduce((sum, s) => sum + s.score, 0) / scores.length) * 10) / 10
  return {
    overall,
    scores,
    feedback: overall >= 4 ? 'Strong decision framing. Tighten the success threshold and decision date.' : 'Make the recommendation explicit, quantify value, compare alternatives, and name the stakeholders who must align.',
  }
}

/** Stop rule: a skill is demonstrated once practice meets target and workplace impact is within 0.4 of it. */
export function isSkillDemonstrated(skill: Skill): boolean {
  return skill.demonstrated >= skill.target && skill.impact >= skill.target - 0.4
}
