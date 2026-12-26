# DDD-2 local retrieval evidence

## Scope and pins

- Owner: Doc RAG maintainers.
- Base: `4d0f3f5ab7f6c163f5b57f4dc967abb0191fd8b0` (current `main` when work began).
- Reference: [reviewed specification at `9781bcea35e3f369aec0e33e219ac431cb85a786`](https://github.com/ashergarland/agent-tool-server-doc-rag/blob/9781bcea35e3f369aec0e33e219ac431cb85a786/docs/capability-specification.md),
  [DRAG-04](https://github.com/ashergarland/agent-tool-server-doc-rag/blob/9781bcea35e3f369aec0e33e219ac431cb85a786/docs/capability-specification.md#drag-04--chunk-structure-provenance-truncation-and-merging)
  and [DRAG-06](https://github.com/ashergarland/agent-tool-server-doc-rag/blob/9781bcea35e3f369aec0e33e219ac431cb85a786/docs/capability-specification.md#drag-06--statuses-insufficient-evidence-and-answer-ownership).
  PR #21 is open; this evidence is independent of its files.
- Contract pins: the base's chunker, search service, response definitions, and lockfile. No
  production behavior, schema, threshold, or dependency changes are proposed.

## Proposed evidence delta

Lifecycle is not decided by these tests: DRAG-04 remains `proposed` and DRAG-06 remains
`unassigned` in the pinned specification. The proposed delta is local evidence for the cases
below, not owner approval or a claim about all corpora.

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
  Assert counts and warnings as well as absence of fabricated evidence.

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
concurrent traffic. This is an observation, not a decision to change queue behavior. The tests do
not establish external-provider operation, deployment, or general behavior for every corpus.
No credentials, live providers, deployment, publish, or merge were used.
