# Business Impact curriculum and adaptive learning

This document describes the canonical curriculum manifest, how scenarios are selected and planned, and how spaced repetition works. All of it is implemented as pure, deterministic TypeScript under `src/domain/` and `src/content/curriculum/`, and covered by the unit tests next to each module.

> **Review status.** The twenty scenarios are authored drafts (`version: 2026.12.0-draft`). The production plan requires each scenario and model answer to be approved by a Staff+ reviewer; that review has **not** happened. Figures inside scenarios are illustrative teaching numbers, not benchmarks.

## Manifest

`src/content/curriculum/index.ts` exports `curriculum`, with eight topics (defined in `src/domain/curriculum.ts`) and exactly 20 scenarios.

| # | Topic (skill it closes) | Scenarios | Id · difficulty · minutes |
|---|---|---|---|
| 1 | Understanding business value (Business impact) | 3 | `checkout-latency-revenue` Beginner 15 · `internal-platform-customer` Intermediate 20 · `tech-debt-business-language` Intermediate 20 |
| 2 | Calculating ROI and engineering cost (Business impact) | 3 | `ai-routing-investment` Intermediate 20 · `build-vs-buy-search` Advanced 25 · `cloud-cost-reduction` Intermediate 20 |
| 3 | Defining KPIs and measuring outcomes (Business impact) | 3 | `onboarding-activation-kpis` Beginner 15 · `delivery-metrics-gaming` Advanced 25 · `ambiguous-experiment-readout` Intermediate 20 |
| 4 | Prioritising engineering investments (Strategic thinking) | 3 | `reliability-vs-features` Intermediate 20 · `migration-sequencing` Advanced 30 · `quick-wins-vs-foundations` Beginner 15 |
| 5 | Communicating technical trade-offs (Executive communication) | 2 | `security-finding-launch-date` Intermediate 20 · `consistency-vs-availability-exec` Advanced 25 |
| 6 | Building business cases (Business impact) | 2 | `observability-consolidation-case` Intermediate 25 · `payments-team-capacity-case` Advanced 30 |
| 7 | Influencing senior stakeholders (Influence without authority) | 2 | `cto-data-platform-sponsorship` Advanced 25 · `product-vp-capacity-negotiation` Intermediate 20 |
| 8 | Owning strategic decisions (Strategic thinking) | 2 | `legacy-reporting-sunset-decision` Advanced 30 · `owning-a-wrong-call` Intermediate 20 |

The first scenario of topic 2, `ai-routing-investment`, is the original MVP assignment with its brief and model answer preserved verbatim.

### Scenario schema

Every scenario has: `id` (kebab-case, unique), `topicId`, `title`, `summary`, `prompt`, `context`, 3–5 `constraints`, `difficulty` (Beginner / Intermediate / Advanced), integer `estimatedMinutes` from 15 to 30, 3–5 `concepts` (kebab-case slugs), a six-dimension `rubric`, a four-part `modelAnswer`, exactly three `retentionQuestions`, and one `workplaceExercise`.

- **Rubric.** One entry per dimension in the evaluator’s order: Business understanding, Quantitative reasoning, Strategic judgment, Technical judgment, Communication, Influence. Each has five distinct anchors (scores 1 to 5). Scores 1–4 come from a shared behavioural ladder in `builders.ts`; score 5 is written per scenario and states the concrete evidence an excellent answer contains.
- **Retention questions.** Each has an `id`, a `conceptId` that must be one of the scenario’s concepts, a question, an answer and an explanation.
- **Workplace exercise.** A title, instructions and the evidence to capture.

### Validation

`validateCurriculum(curriculum)` returns `{ valid, issues[] }` with a stable path and message per problem. It checks the total of 20, the 3/3/3/3/2/2/2/2 distribution, unique ids / titles / prompts / question ids, known topics, required text lengths, difficulty, the 15–30 minute range, three retention questions tied to scenario concepts, and a complete ordered rubric. The same function runs against synthetic bad manifests and against the real one in the test suite, so a malformed edit fails `npm test`.

## Adaptive selection

`selectNextScenario` / `rankScenarios` (`src/domain/selection.ts`) are pure functions of their inputs and the supplied `today` date.

1. **Due reviews first.** A completed scenario is only ever returned when its review is due (`dueOn <= today`), most overdue first, then by id.
2. **Otherwise, new scenarios only.** Completed scenarios whose review is not due are excluded.
3. **Biggest active gap.** Skills that satisfy the stop rule (`demonstrated >= target` and `impact >= target − 0.4`) are skipped. Remaining skills are ranked by `target − score`; each topic is mapped to a skill (see the table), and scenarios inherit that gap.
4. **Lowest demonstrated concept.** Within a gap, scenarios are ordered by the lowest concept score among their concepts (`conceptScores[concept]`, falling back to the skill’s `demonstrated` score when a concept has no evidence), then by the mean concept score.
5. **Deterministic tie-breaks.** Topic order, then scenario id. Input array order never matters.

Every selection carries a plain-language `reason`, which the Dashboard, Learn page and plan display.

Concept scores change in two ways (`src/domain/progress.ts`): a scenario attempt sets or averages each concept with the overall assessment score; a retention review adds 0.5 for a recalled question and subtracts 1 for a missed one (clamped to 0–5). Because assessments currently come from the heuristic demo evaluator, these concept scores are a coarse signal, not validated measurement. Skill-level knowledge / demonstration / impact tracks are not changed by scenario attempts yet.

## Weekly plan

`buildWeeklyPlan` (`src/domain/planning.ts`) fills the time left in the 90-minute weekly budget:

- Due reviews are planned first at 5 minutes each, with at most 10 review minutes per week.
- New scenarios are then taken in selection order, skipping any that do not fit the remaining minutes.
- The planned total never exceeds `budget − used`; a spent or negative budget yields an empty plan.

The weekly budget has no automatic Monday reset yet; `weeklyUsed` is a running total in local state.

## Spaced repetition

`src/domain/srs.ts` uses a 1 / 3 / 7 / 16 / 35 day ladder.

- Completing a scenario schedules review 1 (stage 0) for the next day.
- Reviews are three self-graded recall questions: the learner sees each answer and explanation, then marks it recalled or missed. Two of three is a pass. Self-grading is not verified.
- A pass advances one rung and holds at 35 days; a fail returns to 1 day and increments `lapses`.
- Repeating a completed scenario manually never resets its review schedule.

## Adding or changing a scenario

1. Add it to the topic file in `src/content/curriculum/` using `scenario({...})`.
2. Keep the 20 total and the per-topic counts, or update `EXPECTED_DISTRIBUTION`, `TOTAL_SCENARIOS` and the tests together.
3. Run `npm test`; validation failures list the exact path to fix.
4. Have a Staff+ reviewer approve the scenario and model answer before changing the manifest `version` away from `-draft`.
