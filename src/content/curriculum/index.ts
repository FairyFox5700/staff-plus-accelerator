import { TOPICS } from '../../domain/curriculum'
import type { Curriculum, Scenario, Topic } from '../../domain/curriculum'
import { businessValue } from './business-value'
import { businessCases, tradeoffCommunication } from './communication-and-cases'
import { seniorInfluence, strategicOwnership } from './influence-and-ownership'
import { kpisOutcomes } from './kpis-outcomes'
import { prioritisation } from './prioritisation'
import { roiCost } from './roi-cost'

/**
 * Canonical Business Impact curriculum manifest. Content is authored here and validated
 * by `validateCurriculum` in tests; it is a draft awaiting Staff+ reviewer sign-off.
 */
export const curriculum: Curriculum = {
  version: '2026.12.0-draft',
  topics: TOPICS,
  scenarios: [
    ...businessValue,
    ...roiCost,
    ...kpisOutcomes,
    ...prioritisation,
    ...tradeoffCommunication,
    ...businessCases,
    ...seniorInfluence,
    ...strategicOwnership,
  ],
}

export const scenarios: readonly Scenario[] = curriculum.scenarios
export const topics: readonly Topic[] = curriculum.topics
export const scenarioById = (id: string): Scenario | undefined => scenarios.find(s => s.id === id)
