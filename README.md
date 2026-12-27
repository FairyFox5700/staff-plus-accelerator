# Staff+ Accelerator

A zero-key React/TypeScript MVP for targeted Staff and Principal Engineer development.

## Run locally

```bash
npm install
npm run dev -- --port 4178
```

The local demo stores progress under `staffplus-accelerator:v1` in `localStorage`. It includes a deterministic evaluator clearly labelled as a heuristic demo.

## Quality checks

```bash
npm test
npm run lint
npm run build
```

## Product paths

- **Dashboard:** largest skill gap, 90-minute weekly budget, recent evidence, and no more than two recommended resources.
- **Learn:** one concise concept linked to the active gap.
- **Practice:** Director simulation; the model answer remains locked until the learner submits and receives an assessment.
- **Resources:** 21 curated records with metadata, search/filter, progress state and direct links.
- **Progress:** knowledge, demonstrated skill and workplace impact tracked separately.

## Cloud integration

The checked-in Supabase migration creates the persistent model and RLS policies. `supabase/functions/coach/index.ts` is the secure server-side LLM boundary: provider keys belong in Supabase secrets and never in `VITE_*` variables.

To activate the cloud path, create a Supabase project, apply `supabase/migrations/001_initial.sql`, deploy the `coach` function, then replace the local storage calls with a Supabase implementation of the same state operations. No production provider call was made in this deliverable because no Supabase project or LLM credential was provided.

## Production roadmap

See [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md) for the 12-week production plan, architecture, phased deliverables, acceptance criteria, testing strategy and definition of production-ready.

## Catalogue notes

Metadata was verified on 2026-12-27. Scores and estimated times are editorial judgements. Prices and access conditions can change. DORA links to its current metrics guide because guessed “core model” routes returned 404 during verification.
