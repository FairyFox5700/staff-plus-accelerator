# Staff+ Accelerator

A React/TypeScript app for targeted Staff and Principal Engineer development. It runs entirely in the browser with no keys, accounts or network calls.

## Run locally

```bash
npm install
npm run dev -- --port 4178
```

## Quality checks

```bash
npm test        # vitest: domain logic, content validation, persistence, UI behaviour (jsdom)
npm run lint    # oxlint
npm run build   # tsc -b && vite build
```

## What it does

- **Dashboard:** today’s session chosen by adaptive selection with the reason shown, the biggest skill gap, a weekly plan that fits the minutes left in the 90-minute budget, recent evidence, and no more than two recommended resources.
- **Learn:** one concise concept linked to the selected session.
- **Practice:** 20 Business Impact scenarios across eight topics. The model answer stays locked until you submit and receive an assessment. A **scenario library** filters by topic, difficulty and progress and shows each scenario’s status (recommended, not started, completed with next review date, review due). A due review opens a three-question retention check instead of repeating the scenario.
- **Resources:** 21 curated records with metadata, search/filter, progress state and direct links.
- **Progress:** knowledge, demonstrated skill and workplace impact tracked separately.

Assessment uses a deterministic keyword and structure heuristic and is labelled **Demo evaluator · heuristic** everywhere it appears. It demonstrates the workflow; it is not a production-quality judgment.

## Curriculum and learning rules

The curriculum manifest lives in `src/content/curriculum/` and is validated by `validateCurriculum` (exactly 20 scenarios, distribution 3/3/3/3/2/2/2/2, 15–30 minutes, three retention questions each, a five-level rubric for each of six dimensions). Selection never repeats a completed scenario unless its review is due; reviews follow a 1/3/7/16/35 day ladder. See [`docs/CURRICULUM.md`](docs/CURRICULUM.md).

The scenarios are drafts: they have not been reviewed by a Staff+ expert, and the illustrative figures in them are not benchmarks.

## Local data

Progress is stored in `localStorage` under `staffplus-accelerator:v2` with a versioned envelope and schema validation. Valid v1 data from the earlier MVP is migrated (the v1 entry is left in place). Unreadable or newer-version data is set aside under `staffplus-accelerator:quarantine:*` (three most recent kept), seed data is loaded, and the app says so. See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Cloud integration

The checked-in Supabase migration creates the persistent model and RLS policies, and `supabase/functions/coach/index.ts` is the intended server-side LLM boundary (provider keys belong in Supabase secrets, never in `VITE_*` variables). **None of it is connected or exercised:** no Supabase project or LLM credential exists, and no provider call has been made. The app’s `DataPort` and `LlmPort` interfaces (`src/ports/`) are where those implementations would plug in.

Known limit: model answers are bundled in the client and only hidden by the UI, so they are not protected from a determined learner until they are served from the server after submission.

## Production roadmap

See [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md) for the 12-week plan, architecture, phases, acceptance criteria and an up-to-date implementation status table.

## Catalogue notes

Metadata was verified on 2026-12-27. Scores and estimated times are editorial judgements. Prices and access conditions can change. DORA links to its current metrics guide because guessed “core model” routes returned 404 during verification.
