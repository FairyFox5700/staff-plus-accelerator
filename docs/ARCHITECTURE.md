# Architecture and persistence

## Layers

```text
src/
  domain/      Pure, deterministic logic: curriculum validation, selection, weekly plan,
               spaced repetition, progress updates, persistence schema, heuristic evaluator
  content/     Versioned curriculum manifest (20 Business Impact scenarios)
  ports/       Clock, IdGenerator, DataPort and LlmPort contracts
  adapters/    Local implementations: system clock, sequential ids, localStorage DataPort,
               deterministic heuristic evaluator (no network)
  app/         Hash routing, app-state hook, error boundary
  features/    Dashboard, Learn, Practice (+ scenario library, retention review), Resources, Progress
  test/        Shared fixtures and an in-memory Storage
```

Domain functions never read the clock, storage or network; callers pass `today` and state in. That is what makes selection, planning and scheduling reproducible in tests.

## Ports and adapters

`DataPort` (`load` / `save`) and `LlmPort` (`evaluate`) are the seams a Supabase implementation and a server-side model evaluation must satisfy. Only the local adapters exist. **No Supabase project, Edge Function or LLM provider is connected, and no credentials are used or required.** The only evaluator is the labelled heuristic (`source: 'heuristic-demo'`); its label is rendered wherever its output is shown.

## Routing

Hash routes work under the Vite `base` path without server configuration and support the back button and deep links: `#/dashboard`, `#/learn`, `#/practice`, `#/practice/<scenario-id>`, `#/practice/library`, `#/resources`, `#/progress`. Unknown hashes fall back to the dashboard; an unknown scenario id shows a message and a link to the library. Focus moves to the main region on navigation, and a skip link is provided.

## Persistence

State is stored under `staffplus-accelerator:v2` as `{ version, savedAt, state }` and validated with a Zod schema (`src/domain/persistence.ts`) on every load and save.

| Situation | Behaviour |
|---|---|
| Nothing stored | Seed demo state, status `fresh` |
| Valid v2 | Loaded |
| Valid v1 (`staffplus-accelerator:v1`) | Migrated: new fields default, v2 written, **v1 left untouched** |
| Malformed JSON, schema failure, missing version, or a newer version | The raw payload is copied to `staffplus-accelerator:quarantine:<timestamp>`, the bad key is removed, seed data is used, and the UI shows a dismissible notice. The three most recent quarantined payloads are kept |
| `localStorage` unavailable | Seed data in memory and a notice that progress will not be saved |
| Write fails (for example quota) | The in-memory change is kept and a notice is shown; nothing throws |
| Invalid state passed to `saveState` | Refused; nothing is written |

Validation bounds include: scores 0–5, review stage 0–4, `weeklyUsed` 0–90, real ISO dates, unique scenario-progress and review entries, and kebab-case concept keys (which also drops a `__proto__` key).

Recovery is manual: a quarantined payload can be read from `localStorage` in the browser developer tools. There is no in-app restore.

## Known limits of this slice

- **Model answers ship in the client bundle.** The UI hides them until the learner submits and reveals, but they are not secret. The plan’s “no model answer reaches the browser before submission” criterion needs the server-side delivery in Phase 1–2 and is **not met**.
- Scenarios are not yet reviewed by a Staff+ expert.
- Assessment is the heuristic demo; concept scores derived from it are indicative only.
- Single device, single learner, no accounts. There is no weekly reset, draft restoration or workplace-impact-to-skill mapping.
- Skill tracks (`knowledge`, `demonstrated`, `impact`) are not recomputed from scenario results; no “effective proficiency” calculation has been added.
- Resource recommendations are unchanged (21 resources, at most two, free and practical only); they do not yet target weak concepts.
