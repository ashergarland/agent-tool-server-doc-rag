# Contributing

Use Node.js 22 and install with `npm ci`.

## Boundaries to preserve

- Keep corpus policy, adapters, ingestion, chunking, ranking, retrieval selection, provenance, and
  domain readiness in this capability.
- Keep generic application startup, transports, authentication, OpenAPI, registry behavior, error
  projection, lifecycle state, readiness aggregation, and shutdown in Agent Tool Platform.
- One process serves one read-only corpus and authorization boundary.
- Document Optimizer prepares agent-native documents; Doc RAG only indexes and retrieves an already
  prepared corpus.

## Non-negotiables

Do not weaken corpus isolation, read-only behavior, input validation, ingestion/retrieval limits,
provenance, insufficient-context behavior, or tests. This capability must never generate, mutate,
fetch arbitrary URLs, accept uploads, or silently call process liveness retrieval readiness.

Every schema field is bounded. Requests cannot raise corpus, index, or retrieval ceilings.

## Changing retrieval

Ranking changes require `npm run eval:retrieval` and must keep
[`tests/retrieval/evaluation.test.ts`](tests/retrieval/evaluation.test.ts) green. Add positive and
`no_match` fixtures together; improving recall by inventing evidence is a regression.

## Proposed documentation-impact review

Owner: Doc RAG maintainers. The proposed local map in
[`.github/documentation-impact.json`](.github/documentation-impact.json) associates search and
tool contracts, corpus and indexing, and readiness and public configuration with the
[capability specification](docs/capability-specification.md) and relevant local evidence or
deployment guidance. It relates to DRAG-01 through DRAG-06 without changing their existing
lifecycle, evidence status, or contract revisions. The map is advisory and awaits owner review;
it does not establish that a shared check is installed or passing.

- Positive: a change to `src/tools/definitions.ts` with no change to the mapped specification or
  retrieval evidence should be flagged for documentation review.
- Negative: an unrelated change, such as `tests/retrieval/evaluation.test.ts`, should not be
  flagged by this map. A change to `README.md` alone is not a substitute for a mapped document.

A mapped document change is only a prompt for human review, not proof that the documentation is
correct or complete. Reviewers should also update the README, schema references, or runbooks when
appropriate. Retrieval tests remain local. The shared Platform consumer contract and integration
are still under review; no workflow is installed by this proposal.

## Before opening a pull request

Run the full validation list in [`README.md`](README.md). Never commit corpora, generated indexes,
deployment outputs, credentials, provider account details, or invented endpoints.
