# Planner engineering notes

## Data flow

```mermaid
flowchart LR
  GOOD --> Preview --> BrowserStorage
  BrowserStorage --> Worker
  Catalog --> Worker
  Worker --> Discovery --> Assignment --> Estimates
  Estimates --> Checklist --> Compare --> gcsim
  GIRec --> DatedFeed --> Worker
  Checklist --> LocalAdvice
  Checklist --> Consent --> CoachAPI
  CoachAPI --> Redis
  CoachAPI --> OpenAI
```

```mermaid
sequenceDiagram
  Player->>Browser: Select a plan and review summary
  Browser->>API: Opt-in question and summary
  API->>Redis: Enforce budgets and read public guide vectors
  API->>OpenAI: Embed question and any missing public index
  API->>OpenAI: Request tool choices
  OpenAI-->>API: Allowlisted calls
  API->>API: Select build, comparison or guide evidence
  API->>OpenAI: Tool outputs and retrieved references
  OpenAI-->>API: Structured answer
  API->>API: Check sources and numerical tokens
  API-->>Browser: Text and reference IDs or unavailable
```

## Search and interpretation

Discovery enumerates four-character combinations. In paired mode it searches the remaining roster for each shortlisted first half. Quick and deep modes consider up to 10 and 25 first halves. The worker can be terminated. This is a bounded search over shortlisted lineups, with worst-case enumeration proportional to the fourth power of roster size per search. First-half pruning can exclude a better pair. DPS sorting reorders only the finalists by a single-target estimate, using the lower estimate for a pair.

For each equipment category the solver matches individual item copies to up to eight characters. A bit mask tracks filled slots. The top n compatible items per player suffice for n players at fixed scores, since at most n−1 can be taken by teammates. Descending masks prevent a second use of the same item. The artifact objective depends on previously chosen slots, profile priorities, level and approximate set thresholds. This is exact only for the fixed per-slot weights. Weapons use stats and a small refinement preference. Verify conditional passives, four-piece effects, actual reactions, energy and timing separately in gcsim where supported.

Scanner locks are respected by default. Protect a character to keep their current gear, including empty slots. Donors outside the lineup are excluded by default. An export refers to that import's copy indices. Recompute after reimport. Reordering may change those indices. Manual and UID sources can take precedence on other screens. This planner always reads the GOOD snapshot. Unknown items, mismatched equipment or incomplete exports reduce coverage.

The [GI-Rec community feed](https://senjeyb.github.io/gi-rec/en/abyss/) supplies Floor 12 only. The server checks the page on demand with hourly revalidation. A dated snapshot remains available on failure. Compare against the selected server's 04:00 reset. Chamber resistance flags use listed values at or above 40 percent, with a two-point fit penalty per matching character and chamber. An Anemo bonus on the second side adds four fit points for an Anemo unit. This approximates matchups. It does not model every special effect, enemy wave or timer. A date match alone is not official verification. Review the upstream page and refresh lib/abyss.ts when markup or rules change.

## Optional assistant

Add OPENAI_API_KEY and either Redis credential pair from .env.example in the server environment. Redeploy after changes. Set COACH_MODEL, COACH_EMBEDDING_MODEL and COACH_HOURLY_LIMIT to override defaults. Account exports stay in the browser. Only opt-in questions and displayed summaries go to the assistant. Keep personal information out of questions. No write tools are exposed.

The six short, original guide notes in lib/advice.ts serve as both the local lexical index and the remote retrieval corpus. Review their references before changing them. A content and embedding-model hash invalidates cached vectors. The server stores public vectors in Redis for seven days. Query vectors and player summaries are never added to the index. The remote path uses [embeddings](https://developers.openai.com/api/docs/guides/embeddings) and [Responses tool calls](https://developers.openai.com/api/docs/guides/function-calling). It reads already computed plan evidence. It cannot start a new simulation or change inventory. Source IDs and number checks do not establish factual entailment.

The endpoint limits request size and time, tool count, output length and calls per minute and hour. Logs contain duration, tool count and token count on success. If errors or costs rise, remove the provider key and redeploy. Roll back a bad release by restoring the last verified deployment. Avoid logging prompts or pasting inventories into issue reports.

## Reproducing checks

- Run the README checks. For an independent mobile smoke test, run `node scripts/smoke.mjs https://mygenshindashboard.vercel.app` with Chromium installed. It uses a fresh browser context, the synthetic demo, live catalog and actual browser worker. It checks the exported assignment for eight distinct weapons and forty artifacts.
- Run `pnpm exec vitest run tests/advice-eval.test.ts --reporter=verbose`. The version 1 lexical suite uses 30 development and 12 reserved short English queries with one relevant topic each, plus five abstentions. The gate is at least 90% recall at three per split and all abstentions. Local results were 30/30 and 12/12 with reciprocal rank means 0.983 and 1.000. “Artifact conflicts” returned the stats note before gear because the words hit both topics. These hand-authored cases overlap with the guide vocabulary. They do not measure real-world LLM accuracy.
- The assignment tests compare 39 small two-character matrices against exhaustive search. The paired test uses a synthetic catalog. Provider tests use mocks and check consent, missing credentials and unknown references. The real-provider path, citation entailment, hybrid retrieval quality, load limits and cost still require independent evaluation.
- The release suite covers GOOD import and reload, desktop and mobile interactions, theme persistence, a real bundled gcsim run and account recovery. The workflow in .github/workflows/check.yml repeats the offline checks. No hosted performance guarantee is implied.

## Demo and remaining work

Demonstrate the sample upload, compare a protected build with free swaps, export the paired checklist, and open the rotation in Compare. Show the local answer to “burst uptime” before enabling any remote provider. For a portfolio, distinguish what was measured from what is still experimental.

- Software engineering example — Implemented a browser worker with bit-mask matching for two teams and verified one exported plan had eight unique weapons and forty unique artifacts.
- Applied AI example — Built a consent-gated retrieval and tool-calling adapter and evaluated local topic retrieval on 42 prompts and five out-of-scope requests. Remote quality remains unmeasured.

Further work includes stable cross-import item reconciliation, complete passive and set modeling, broader encounter coverage, calibrated time estimates, domain and pull planning, multi-turn tools for new searches, larger reviewed guide corpora and hosted evaluations. The deployed planner should be treated as a test release.
