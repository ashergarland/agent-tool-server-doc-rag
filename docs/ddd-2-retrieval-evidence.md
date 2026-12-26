# DDD-2 local retrieval evidence

## Scope and pins

- Owner: Doc RAG maintainers.
- Implementation baseline: `4d0f3f5ab7f6c163f5b57f4dc967abb0191fd8b0` (current `main` when
  implementation began). The reviewed specification originated at
  [`9781bcea35e3f369aec0e33e219ac431cb85a786`](https://github.com/ashergarland/agent-tool-server-doc-rag/blob/9781bcea35e3f369aec0e33e219ac431cb85a786/docs/capability-specification.md)
  and merged to `main` at
  [`b8dc7d772c821e5bd6a351c28393fac1804003fd`](https://github.com/ashergarland/agent-tool-server-doc-rag/commit/b8dc7d772c821e5bd6a351c28393fac1804003fd).
- The PR branch merged current `main` normally; the merge commit is
  `66b134449d3a8b9946f9dedc026c3b33ea75159f`. The synchronized local source of truth is
  [`capability-specification.md`](capability-specification.md), including
  [DRAG-04](capability-specification.md#drag-04--chunk-structure-provenance-truncation-and-merging)
  and [DRAG-06](capability-specification.md#drag-06--statuses-insufficient-evidence-and-answer-ownership).
- Contract pins: the base's chunker, search service, response definitions, and lockfile. No
  production behavior, schema, threshold, or dependency changes are proposed.

## Proposed evidence delta

Lifecycle remains as recorded by the merged specification: DRAG-04 is `proposed` and DRAG-06 is
`unassigned`. These tests add local evidence only, not owner approval or a claim about all corpora.

- DRAG-04 positive: real Markdown produces adjacent eligible chunks in one section; selection
  merges them in source order with the original source, section path, and covering line range.
  Negative: adjacent chunks with different heading paths remain separate.
- DRAG-06 positive: a completed search on a current nonempty index with no matching evidence
  returns `no_match`, `weak_evidence`, and no results. Negative: an empty stale index returns
  `degraded` with `stale_index` and `corpus_empty`; an unmatched stale index returns `degraded`
  with `stale_index` and `weak_evidence`, without invented results.
- DRAG-06 timeout: a deterministic incomplete ranking returns `degraded` with
  `search_deadline_exceeded` and, if no evidence was selected, `weak_evidence`; it must not claim
  a completed `no_match`. Queue refusal is instead a rate-limit error, not a search response.
  Counts and warnings are asserted along with absence of fabricated evidence.

## DRAG-04 composed fixture

The local test passes real Markdown through `chunkDocument` and `selectSearchResults`. It verifies
that adjacent chunks in one heading section merge in source order with source, section path,
content, and line provenance intact, while chunks produced on opposite sides of a different
heading path do not merge. This is a composed local unit fixture, not a hosted-corpus or deployed
end-to-end test. DRAG-04 remains `proposed` / `partial`; owner approval remains open.

## DRAG-06 degraded retrieval fixtures

- Stale empty and stale unmatched indexes return `degraded`, the appropriate warning sets,
  accurate zero-result counts, and no fabricated evidence. A current completed no-match returns
  `no_match` with `weak_evidence` and zero result counts.
- The timeout test uses the real ranking implementation with the existing injected clock seam set
  past its deadline; it does not wait for wall-clock expiration. It first verifies that completed
  ranking returns the target evidence, then checks the incomplete run's `degraded` status,
  warnings, counts, and empty results.
- Queue refusal is checked through a reentrant snapshot seam to enter the full-queue branch while
  ranking is synchronous. It asserts the rate-limit error and rejection metric, not a degraded
  response. This is not evidence of ordinary concurrent-request refusal.

DRAG-06 remains `unassigned` / `verified` for the stated cases, with timeout projection partial;
the tests do not alter owner intent.

## Checks and gaps

Evidence at the base plus this change:

- DRAG-04: [`search-provenance.test.ts`](../tests/unit/search-provenance.test.ts) passes Markdown
  through the real chunker and selection, including reverse ranking, citation coverage, and an
  adjacent heading transition. This verifies those fixture cases, not every Markdown layout.
- DRAG-06: [`search.test.ts`](../tests/unit/search.test.ts) exercises stale empty and unmatched
  snapshots, a current no-match, and a real lexical ranking interrupted via its injected clock.
  The timeout fixture first proves the target evidence is retrievable when ranking completes.
  A reentrant snapshot seam exercises the queue-full rate-limit error separately.

Checks actually run:

- `npm ci --ignore-scripts` on Node 24.22.1; all subsequent checks used Node 22.23.5.
- Targeted `npx vitest run tests/unit/search-provenance.test.ts tests/unit/search.test.ts`: 24 passed.
- `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm run test:coverage` (114 tests),
  `npm run build`, `npm run openapi:emit`, `npm run metadata:validate`, `npm run eval:retrieval`,
  and `npm run test:benchmark`: passed. `npm audit --omit=dev --audit-level=high`: zero findings.
- Ran the built stdio server against `tests/fixtures/corpus`: `rotate API keys` returned `ok` and
  cited `guides/authentication.md`.
- Offline `npm run package:smoke` failed because the Platform runtime package was not cached;
  offline `npm run artifact:conformance` failed during bounded npm materialization. Packaged
  consumer verification remains open.

Gaps: ordinary searches execute synchronously, so the existing parallel-call queue test does not
demonstrate actual refusal; the new queue test reaches that branch by reentrancy, not by normal
concurrent traffic. The deadline is simulated via the injected clock, not a wall-clock timeout or
load test. The tests do not establish external-provider operation, deployment, or behavior for
every corpus. No credentials, live providers, deployment, or publish were used; current `main` was
merged into the draft branch, not merged to `main`.
