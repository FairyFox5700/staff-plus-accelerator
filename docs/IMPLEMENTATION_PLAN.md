# Staff+ Accelerator — Production Implementation Plan

## Implementation status

The credential-free slice of Phases 0, 3 and 4 is implemented on `feature/production-foundation`. Phases 1, 2 and 5–7 need a Supabase project and an LLM provider and are **not started**; nothing here connects to either. Details: [`CURRICULUM.md`](CURRICULUM.md) and [`ARCHITECTURE.md`](ARCHITECTURE.md).

| Phase | Status | Done | Not done |
|---|---|---|---|
| 0 Baseline and contracts | Mostly done | Pure `domain/` modules; Zod schema and versioned, quarantining local persistence; `DataPort`, `LlmPort`, `Clock`, id ports with local adapters; hash routing; error boundary; starter assets removed; five views preserved; unit and UI tests | Zod schemas for AI-generated payloads (no AI path exists); Supabase adapters |
| 3 Business Impact curriculum | Content and validation done; review pending | 20 scenarios on one canonical schema (3/3/3/3/2/2/2/2), six-dimension rubrics with five anchors each, model answers, 3 retention questions each, workplace exercises, scenario library with filters and status | Staff+ reviewer approval (scenarios are `-draft`); “no model answer reaches the browser before submission” (answers are bundled client-side and only hidden in the UI) |
| 4 Adaptive learning and spaced repetition | Core done | Gap- and concept-driven selection with stop rule and reasons; weekly plan capped at the 90-minute budget; 1/3/7/16/35 day reviews with lapse reset; due reviews capped at 10 minutes a week; no repeats unless due | Effective-proficiency recalculation of skill tracks; automatic weekly reset; resources targeted at weak concepts |

## 1. Objective

Turn the existing static MVP into a secure, adaptive Staff/Principal Engineer coaching platform that improves demonstrated workplace capability—not content-consumption time.

### Product outcome

A learner can:

1. Create an account and define a development goal.
2. Receive a 15–30 minute session for their largest current skill gap.
3. Study no more than two targeted, verified resources.
4. Solve a realistic workplace scenario before seeing an example answer.
5. Receive evidence-based coaching across six assessment dimensions.
6. Revisit forgotten concepts through spaced repetition.
7. record real workplace applications and generate promotion evidence.
8. Continue from any device without losing history.

### Initial success metrics

- At least 70% of started scenarios are completed.
- At least 50% of weekly active learners record one practical application within four weeks.
- Median session duration remains between 15 and 30 minutes.
- At least 80% of AI assessments pass evidence-validation checks.
- Fewer than 5% of resource recommendations are dismissed as irrelevant.
- No recommendation list contains more than two resources.

## 2. Scope and assumptions

### Release-one scope

- Individual learners only; no manager dashboard.
- Business Impact curriculum first.
- English-language coaching.
- Responsive web application.
- Supabase authentication and persistence.
- One production LLM provider behind a provider-neutral interface.
- Twenty authored and reviewed Business Impact scenarios.
- The existing 21-resource catalogue, plus specific verified chapters/articles where available.

### Deferred

- Enterprise SSO and team licences.
- Native mobile applications.
- Voice coaching.
- Automated ingestion of private company documents.
- Marketplace/community-authored curriculum.
- Fully autonomous career decisions or workplace actions.

### Planning assumption

The schedule below assumes one full-time product engineer, one part-time product designer, and weekly review from a Staff+ subject-matter expert. With one engineer working part-time, expect roughly twice the elapsed time.

## 3. Target architecture

```text
React + TypeScript web app
        │
        ├── Supabase Auth
        ├── Supabase Postgres + RLS
        ├── Supabase Storage (optional user uploads)
        └── Supabase Edge Functions
                ├── generate-session
                ├── evaluate-attempt
                ├── recommend-resources
                └── ingest-resource
                         │
                         └── LLM provider adapter
```

### Boundaries

- The browser may contain the Supabase URL and anonymous key only.
- LLM credentials remain in Edge Function secrets.
- The client never writes evaluation scores directly.
- A scenario payload sent before submission excludes the model answer.
- Every model response is schema-validated before persistence or display.
- Evidence quotations must be exact substrings of the learner response.
- Deterministic business rules decide eligibility, limits and state transitions; the model does not.

### Application layers

```text
src/
  domain/       Pure scoring, mastery, recommendations, budget and SRS
  ports/        DataPort, LlmPort, Clock and ID contracts
  adapters/     Local demo and Supabase implementations
  features/     Dashboard, Learn, Practice, Resources and Progress
  app/          Routing, providers and error boundaries
supabase/
  migrations/   Versioned schema and RLS
  functions/    Authenticated server-side AI endpoints
content/
  curriculum/   Versioned scenarios, rubrics and assessments
  resources/    Verified catalogue and provenance
```

## 4. Core data model

### Learning state

- `profiles`: goal, target level, weekly budget and preferences.
- `skills`: configurable Staff+ capabilities and target proficiency.
- `skill_progress`: knowledge, demonstration and impact tracks.
- `sessions`: planned learning/practice session and lifecycle state.
- `attempts`: immutable learner submissions.
- `evaluations`: model/version/source, summary and overall score.
- `evaluation_scores`: dimension, 1–5 score, evidence and rationale.
- `review_items`: due date, interval, ease and lapse count.
- `impact_logs`: self-reported workplace application and outcome.

### Content state

- `scenarios`: prompt, context, constraints, difficulty and estimated time.
- `scenario_rubrics`: required concepts and 1–5 behavioural anchors.
- `model_answers`: stored separately and released only after an attempt.
- `resources`: verified metadata and provenance.
- `resource_concepts`: mapping from resources to concepts and skills.
- `resource_progress`: saved, started, completed, dismissed and assessment result.
- `resource_assessments`: retention questions and answer explanations.

### Audit state

- `llm_calls`: provider, model, prompt version, latency, token usage and outcome; no raw sensitive text in operational logs.
- `content_versions`: immutable version identifiers for scenarios, prompts and rubrics.

## 5. Assessment model

Every attempt is scored from 1 to 5 on:

1. Business understanding.
2. Quantitative reasoning.
3. Strategic judgment.
4. Technical judgment.
5. Communication.
6. Influence.

Each score must include:

- A behavioural rubric anchor.
- An exact quotation from the learner response, or an explicit statement that no evidence was found.
- A concise rationale.
- One improvement action.

The platform must clearly label heuristic demo feedback, AI feedback and human-reviewed feedback.

## 6. Resource recommendation rules

1. Calculate the largest active skill gap.
2. Stop recommending material for a demonstrated skill.
3. Exclude completed and dismissed resources.
4. Prefer free, verified and practical material.
5. Match the learner’s weakest concepts, not only the broad skill category.
6. Prefer resources with a short assessment.
7. Optimise for learning value per minute.
8. Return no more than two resources.
9. Explain every recommendation using real progress evidence.
10. Return an honest empty state when no suitable resource exists.

Completion changes knowledge only after a passed assessment or submitted reflection. Reading a resource never increases demonstrated skill or workplace impact.

## 7. Delivery phases

## Phase 0 — Baseline and contracts (Week 1)

### Work

- Move current domain logic into pure modules.
- Define versioned Zod schemas for all persisted and AI-generated data.
- Add `DataPort`, `LlmPort`, `Clock` and ID interfaces.
- Keep the deterministic local adapter as a zero-cost development path.
- Add routing and top-level error boundaries.
- Remove unused Vite starter assets.

### Acceptance criteria

- Existing five product views still work.
- Local data passes complete schema validation before rendering.
- Identical demo input produces identical output.
- Unit tests cover recommendation limits, gating and scoring ranges.
- Type-check, lint, test and production build pass.

## Phase 1 — Accounts and cloud persistence (Weeks 2–3)

### Work

- Connect Supabase email magic-link authentication.
- Apply the checked-in database migration and add missing normalized tables.
- Implement the Supabase `DataPort` adapter.
- Add onboarding: goal, target level, weekly time budget and priority skills.
- Add migration from local demo progress to an authenticated account.
- Add account export and deletion.

### Acceptance criteria

- A user can sign in, sign out and resume on another browser.
- User A cannot read or modify User B’s records.
- The client cannot insert or alter evaluations.
- Refreshing during a draft restores the draft.
- Local-to-cloud migration is idempotent.

## Phase 2 — Production coaching engine (Weeks 4–5)

### Work

- Deploy authenticated `evaluate-attempt` and `generate-session` Edge Functions.
- Add a provider-neutral LLM adapter.
- Version system prompts and rubric payloads.
- Validate structured output and evidence quotations server-side.
- Add one bounded repair attempt for malformed output.
- Add rate limits, timeouts, retry policy and cost telemetry.
- Preserve the local heuristic as an explicitly labelled fallback.

### Acceptance criteria

- No provider secret appears in the browser bundle or network payloads.
- Invalid model output cannot be saved as an evaluation.
- Evidence text is always present in the learner’s answer.
- Provider failure shows a retry/fallback state and never invents a score.
- Evaluation source, model and prompt version are visible in details.

## Phase 3 — Business Impact curriculum (Weeks 5–7)

### Work

Author and review twenty scenarios across:

1. Understanding business value — 3 scenarios.
2. Calculating ROI and engineering cost — 3 scenarios.
3. Defining KPIs and measuring outcomes — 3 scenarios.
4. Prioritising engineering investments — 3 scenarios.
5. Communicating technical trade-offs — 2 scenarios.
6. Building business cases — 2 scenarios.
7. Influencing senior stakeholders — 2 scenarios.
8. Owning strategic decisions — 2 scenarios.

Each scenario includes a brief, constraints, difficulty, rubric, Staff+ example answer, three retention questions and one workplace exercise.

### Acceptance criteria

- All twenty scenarios validate against one canonical schema.
- No model answer reaches the browser before submission.
- Every rubric has concrete 1–5 behavioural anchors.
- A Staff+ reviewer approves each scenario and example answer.
- The user does not receive the same scenario repeatedly unless scheduled for review.

## Phase 4 — Adaptive learning and spaced repetition (Week 8)

### Work

- Calculate effective proficiency from knowledge, demonstration and impact.
- Generate a weekly plan that never exceeds the time budget.
- Add due-review scheduling using 1, 3, 7, 16 and 35-day intervals.
- Revisit concepts missed in assessments.
- Implement the demonstrated-skill stop rule.
- Show why the next session was selected.

### Acceptance criteria

- Weekly plans never exceed the configured budget.
- Due reviews are prioritised but capped at ten minutes per week.
- Demonstrated skills receive no unnecessary learning resources.
- Failed retention questions reschedule correctly.
- Recommendation order is stable for identical inputs.

## Phase 5 — Resource intelligence (Weeks 9–10)

### Work

- Normalize and seed the verified catalogue.
- Add field-level provenance and verification dates.
- Curate specific free chapters, articles and talks for Business Impact.
- Add URL ingestion for accessible articles and YouTube transcripts.
- Add pasted transcript/note ingestion.
- Extract concepts, frameworks, examples and actions through a server function.
- Show inaccessible, blocked and unverified states honestly.
- Add short assessments for recommended resources.

### Acceptance criteria

- No fabricated title, author, duration, URL, timestamp or content.
- Inaccessible sources are never described as read.
- Recommendations contain at most two resources.
- Every recommendation includes a direct link and evidence-based reason.
- Duplicate URLs resolve to one canonical resource.

## Phase 6 — Workplace impact and promotion evidence (Week 11)

### Work

- Add structured impact records: situation, action, stakeholders, metric and result.
- Map workplace evidence to skills without treating self-report as verified fact.
- Generate a promotion-evidence summary with source links to the learner’s records.
- Add editable templates for business cases, decision memos and stakeholder plans.

### Acceptance criteria

- Knowledge, demonstration and impact remain visually and mathematically separate.
- Generated summaries cite the learner’s exact saved evidence.
- Missing metrics produce placeholders, not invented numbers.
- Users can export progress and evidence as JSON and Markdown.

## Phase 7 — Hardening and private beta (Week 12)

### Work

- Add Playwright tests for authentication, scenario completion and cross-device persistence.
- Add RLS tests and adversarial model-output tests.
- Add accessibility checks and keyboard navigation.
- Add privacy policy, retention controls and account deletion.
- Add error monitoring, cost dashboards and feature flags.
- Run a private beta with 5–10 target users.

### Acceptance criteria

- Critical user journeys pass on desktop and 320px mobile.
- WCAG AA checks pass for primary workflows.
- No High/Critical dependency vulnerabilities remain.
- P95 evaluation latency and per-session model cost are observable.
- Beta feedback produces a ranked release backlog.

## 8. Testing strategy

### Unit tests

- Mastery calculations update three tracks independently.
- Recommendation output is deterministic and never exceeds two.
- Paid, unverified, completed and dismissed resources are excluded where required.
- Weekly budgets never exceed the configured limit.
- Spaced-repetition intervals advance and reset correctly.
- Evidence validators reject invented quotations.

### Contract tests

- Local and Supabase adapters satisfy the same `DataPort` suite.
- LLM adapters produce the same validated evaluation schema.
- Edge Functions reject unauthenticated, malformed and oversized requests.

### Integration tests

- Submit attempt → evaluate → persist → update mastery → schedule review.
- Complete resource assessment → update knowledge only.
- Record workplace application → update impact only.
- Sign in on a second browser → recover history and unfinished draft.

### Browser tests

- Model answer is absent before submission.
- Search and filters return correct resource counts.
- Recommendation explanations are visible.
- Mobile navigation does not cover the current action.
- No horizontal overflow at 320px with real content.

### Security tests

- Cross-user RLS isolation.
- Client cannot write evaluations.
- Prompt-injection strings cannot alter the evaluation schema or authorization.
- Dangerous URL schemes and malformed stored payloads are rejected.
- Provider keys are absent from static assets.

## 9. Release and operations

### Environments

- `local`: deterministic adapter and local storage.
- `staging`: Supabase staging project and low-cost model.
- `production`: separate Supabase project, secrets and budgets.

### CI/CD gates

Every pull request must pass:

1. Type-check.
2. Lint.
3. Unit and contract tests.
4. Production build.
5. Dependency audit.
6. Catalogue schema/count validation.
7. Preview deployment smoke test.

Production releases require successful database migration checks and a staging end-to-end test.

### Operational safeguards

- Per-user and global model budgets.
- Request-rate limits.
- Redaction of sensitive text from logs.
- Feature flag for production AI evaluation.
- Kill switch that returns to the deterministic evaluator.
- Daily database backups and tested restoration procedure.

## 10. Prioritized backlog

### Must have before public beta

- Supabase authentication and persistence.
- Twenty reviewed Business Impact scenarios.
- Secure AI evaluation with validated evidence.
- Adaptive session and resource selection.
- Spaced repetition.
- Cross-device progress.
- RLS, privacy and account deletion.

### Should have

- Resource ingestion.
- Promotion-evidence export.
- Business-case and decision-memo templates.
- Cost and quality monitoring.

### Later

- Voice simulations.
- Architecture and organisational leadership curriculum.
- Manager/team views.
- Enterprise SSO.
- Native mobile apps.

## 11. Definition of production-ready

The product is no longer an MVP when:

- At least twenty reviewed assignments are fully playable.
- Authentication and cross-device persistence are live.
- AI coaching runs securely on the server and fails honestly.
- Recommendations adapt to demonstrated gaps and obey the two-resource limit.
- Spaced repetition is operational.
- Real workplace impact can be recorded and exported.
- Security, accessibility, observability and deletion controls are verified.
- A private beta demonstrates that users complete scenarios and apply skills at work.
