import type { RubricAnchors, RubricDimension, Scenario } from '../../domain/curriculum'
import { DIMENSIONS } from '../../domain/curriculum'

/**
 * Shared behavioural ladders for scores 1–4. Each scenario supplies its own
 * score-5 anchor, so the top of the scale always describes concrete expected evidence.
 */
const LADDER: Record<(typeof DIMENSIONS)[number], [string, string, string, string]> = {
  'Business understanding': [
    'Argues only on technical merit; no customer, revenue, cost or risk outcome is named.',
    'Names a business outcome in general terms but not who benefits or how much it matters.',
    'Ties the work to one customer or business metric and states what happens if nothing is done.',
    'Explains how value reaches both customer and company and identifies the dominant driver.',
  ],
  'Quantitative reasoning': [
    'No numbers, estimates or measurement plan.',
    'Uses figures from the brief without turning them into cost, value or a comparison.',
    'Builds a baseline and a rough estimate, but ranges and assumptions are unstated.',
    'States assumptions and ranges, and shows which assumption would change the decision.',
  ],
  'Strategic judgment': [
    'Presents one option as obvious; no alternatives or risks.',
    'Mentions alternatives or risks but does not compare them.',
    'Compares at least two options including doing nothing and names the main trade-off.',
    'Chooses between options with explicit trade-offs, a reversible first step and named risks.',
  ],
  'Technical judgment': [
    'Technical claims are vague or incorrect for the situation.',
    'Describes the technical problem but not how it limits the business outcome.',
    'Identifies the main technical constraint and a plausible approach to address it.',
    'Links technical mechanism, constraints and failure modes to the cost and feasibility of each option.',
  ],
  Communication: [
    'No clear recommendation; the reader cannot tell what is being asked.',
    'Recommendation is present but buried, or filled with unexplained jargon.',
    'Leads with a recommendation and gives reasons in plain language.',
    'Recommendation, reasoning, ask and decision date are clear and sized for a non-technical decision maker.',
  ],
  Influence: [
    'No stakeholders or alignment plan are identified.',
    'Lists stakeholders but not what each cares about or needs to agree.',
    'Names the key stakeholders and what each needs to hear before the decision.',
    'Sequences conversations, addresses each stakeholder’s incentive and plans for likely objections.',
  ],
}

export function rubric(level5: [string, string, string, string, string, string]): RubricDimension[] {
  return DIMENSIONS.map((dimension, i) => ({
    dimension,
    anchors: [...LADDER[dimension], level5[i]] as RubricAnchors,
  }))
}

type Q = [conceptId: string, question: string, answer: string, explanation: string]

export interface ScenarioSource extends Omit<Scenario, 'rubric' | 'retentionQuestions'> {
  /** Score-5 anchors in dimension order: business, quantitative, strategic, technical, communication, influence. */
  excellent: [string, string, string, string, string, string]
  questions: [Q, Q, Q]
}

export function scenario({ excellent, questions, ...rest }: ScenarioSource): Scenario {
  return {
    ...rest,
    rubric: rubric(excellent),
    retentionQuestions: questions.map(([conceptId, question, answer, explanation], i) => ({
      id: `${rest.id}-q${i + 1}`,
      conceptId,
      question,
      answer,
      explanation,
    })),
  }
}
