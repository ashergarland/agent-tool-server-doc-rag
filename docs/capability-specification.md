# Doc RAG capability specification (draft)

This repository-local specification proposes observable rules for review. It follows the
[Platform documentation-driven development pilot](https://github.com/ashergarland/agent-tool-platform/blob/2f49714c158fc846895ea4081b7e2891c3c6b5e0/docs/documentation-driven-development.md)
as guidance under review; it does not make that pilot a released dependency or establish hosted
readiness.

The inspected baseline is `4d0f3f5ab7f6c163f5b57f4dc967abb0191fd8b0` (main, 2026-12-26). Package
metadata is `0.0.0-development`; the shared Platform runtime and testkit are pinned to `0.5.1`.
The local filesystem configuration schema is identified as `local-configuration:v1`. Re-check
these revisions when changing a contract.

## Status and evidence

Lifecycle and evidence are separate:

| Lifecycle    | Meaning                                                                                                                           |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| `unassigned` | Behavior is observed, but no owner decision assigns intent.                                                                       |
| `proposed`   | This specification proposes the rule; the owner has not accepted it.                                                              |
| `supported`  | The owner has explicitly approved the rule in repository guidance or review. This is not a claim of hosted or end-to-end support. |
| `deprecated` | An owner has announced that the rule should no longer be used.                                                                    |
| `retired`    | An owner has removed the rule and its replacement or removal is recorded.                                                         |

| Evidence   | Meaning                                                                       |
| ---------- | ----------------------------------------------------------------------------- |
| `verified` | The current definition and a representative test agree for the stated case.   |
| `partial`  | Some parts are traced or tested, but the complete rule or integration is not. |
| `missing`  | No current definition/test evidence was found for the claim.                  |

Tests establish behavior only for their exercised inputs. Mocks, fixtures, metadata, conformance
harnesses, and local validation do not prove external-provider operation, deployment, correctness
for every corpus, or end-to-end readiness. Record discrepancies instead of treating code as an
owner decision. A verified observation is not automatically supported intent. Only the owner can
approve a proposed rule or change a rule's lifecycle. No rules are marked deprecated or retired in
this draft.

## Rule register

### Coverage map

| Public surface or behavior                             | Local rule       | Representative evidence                                                                                                           | Gap                                                                                                               |
| ------------------------------------------------------ | ---------------- | --------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `search_docs` input/output and read-only boundary      | DRAG-01          | Tool definition; search unit tests                                                                                                | Caller answer generation is outside this capability.                                                              |
| Local configuration, corpus admission, and isolation   | DRAG-02          | Configuration schema; filesystem and policy tests                                                                                 | Full allow/ignore lists remain source-controlled.                                                                 |
| Build, refresh, and retrieval readiness                | DRAG-03          | Index lifecycle and search unit tests                                                                                             | No external deployment evidence.                                                                                  |
| Chunking, provenance, truncation, and merging          | DRAG-04          | Chunking and provenance tests; [DDD-2 composed local evidence](ddd-2-retrieval-evidence.md#drag-04-composed-fixture)              | No hosted-corpus or deployment-level end-to-end evidence.                                                         |
| Ranking, thresholds, limits, and insufficient evidence | DRAG-05, DRAG-06 | Ranking evaluation, benchmark, and [DDD-2 local status evidence](ddd-2-retrieval-evidence.md#drag-06-degraded-retrieval-fixtures) | Fixtures do not generalize to arbitrary corpora or answer generation; deadlines and queue refusal use test seams. |
| Platform transports and discovery metadata             | DRAG-07          | Platform conformance tests; local metadata validator wiring                                                                       | No external source-catalog or Platform Registry acceptance.                                                       |

### DRAG-01 — Read-only `search_docs` surface

- **Owner:** Doc RAG maintainers; Platform maintainers own shared transport projection.
- **Lifecycle / evidence:** `unassigned` / `verified` for the locally exercised tool schema and
  bounded search cases; transport parity is assessed separately in DRAG-07. No explicit owner
  decision approving this entire rule was found.
- **Controlling contract and revision:** [`src/tools/definitions.ts`](../src/tools/definitions.ts)
  at the baseline SHA above;
  `@agent-tool-platform/runtime` and `@agent-tool-platform/testkit` `0.5.1`.
- **Representative evidence:** [`tests/unit/search.test.ts`](../tests/unit/search.test.ts)
  (`returns provenance-rich evidence`, `reports no_match instead of weak evidence`) and
  [`tests/conformance/platform.test.ts`](../tests/conformance/platform.test.ts)
  (tool and transport contract assertions).
- **Inputs and defaults:** `query` is trimmed and 2–500 characters; `limit` is an integer 1–10
  with default 5; optional `sourcePrefix` is trimmed, at most 200 characters, and path-safe. An
  omitted prefix does not filter sources. The output schema and bounds are defined beside the tool.
- **Observable result and effects:** one read-only tool returns bounded passages with source,
  section/line provenance, a normalized score, corpus/index metadata, counts, truncation,
  `limitsReached`, and warnings. It does not generate an answer or modify the corpus.
- **Limitations and recovery:** query facts only from the configured corpus. On invalid input,
  correct the input to the declared bounds. A result is evidence for the caller to assess, not an
  answer or confidence score.
- **Positive acceptance:** a query such as `{"query":"How is readiness checked?","limit":3}` with
  matching corpus text returns `status: "ok"` and a result with a relative `source` and valid line
  range.
- **Negative acceptance:** `{"query":"x"}` fails input validation; a request for web search,
  arbitrary URL retrieval, generation, ingestion, or mutation is outside this tool's contract.
- **Open gaps:** the behavior of any consumer that turns retrieved passages into a final answer is
  outside this repository.

### DRAG-02 — Configuration, corpus admission, and isolation

- **Owner:** Doc RAG maintainers.
- **Lifecycle / evidence:** `unassigned` / `verified` for the filesystem admission and isolation
  cases listed below. No explicit owner decision approving this entire rule was found.
- **Controlling contract and revision:** [`schemas/local-configuration.schema.json`](../schemas/local-configuration.schema.json)
  (`local-configuration:v1`) describes the local filesystem profile;
  [`src/config/index.ts`](../src/config/index.ts) is the runtime environment parser and supplies
  defaults. [`src/corpus/policy.ts`](../src/corpus/policy.ts) controls format and identifier
  admission at the baseline SHA.
- **Representative evidence:** [`tests/unit/config.test.ts`](../tests/unit/config.test.ts),
  [`tests/corpus/policy.test.ts`](../tests/corpus/policy.test.ts), and
  [`tests/corpus/filesystem.test.ts`](../tests/corpus/filesystem.test.ts).
- **Inputs and prerequisites:** one process serves one configured corpus and authorization
  boundary. `CORPUS_SOURCE=filesystem` requires `DOCS_ROOT`; production requires an absolute,
  dedicated root. `CORPUS_SOURCE=none` is permitted but provides no retrieval index. Numeric
  ingestion, index, chunk, and search defaults and bounds are defined by the linked schema and
  [`src/config/index.ts`](../src/config/index.ts); do not maintain a second copy of their full
  field table here.
- **Observable result and effects:** only supported, readable text formats are admitted; ignored,
  unsafe, binary, duplicate, empty, unreadable, or over-budget content is skipped or limited.
  Returned identifiers are corpus-relative. Symbolic links and root escapes are refused.
- **Limitations and recovery:** this is a local filesystem source, not a document-upload or
  remote-source API. Correct the root or source policy/configuration, then allow a new index build.
  Document Optimizer prepares agent-native documents; Doc RAG indexes and retrieves an already
  prepared corpus. No optimizer execution or cross-product integration is claimed here.
- **Positive acceptance:** a supported Markdown file under the configured root is indexed and
  cited by its relative path.
- **Negative acceptance:** a symlink escaping the root, a traversal identifier, `.env`, binary
  data, or an unsupported extension does not become searchable evidence.
- **Open gaps:** the complete supported-extension and ignored-name lists remain authoritative in
  [`src/corpus/policy.ts`](../src/corpus/policy.ts); they are intentionally not duplicated in this
  prose.

### DRAG-03 — Index build, refresh, and readiness projection

- **Owner:** Doc RAG maintainers for index state; Platform maintainers for process/readiness
  aggregation.
- **Lifecycle / evidence:** `unassigned` / `verified` for initial build, empty-index distinction,
  last-good refresh behavior, and unconfigured retrieval; initial-failure and deadline projections
  have partial coverage. No explicit owner decision approving this entire rule was found.
- **Controlling contract and revision:** [`src/indexing/lifecycle.ts`](../src/indexing/lifecycle.ts)
  and [`src/search/service.ts`](../src/search/service.ts) at the baseline SHA; configuration in
  [`src/config/index.ts`](../src/config/index.ts).
- **Representative evidence:** [`tests/indexing/lifecycle.test.ts`](../tests/indexing/lifecycle.test.ts)
  (ready, empty, failed, atomic refresh) and
  [`tests/unit/search.test.ts`](../tests/unit/search.test.ts) (unconfigured, empty, stale results).
- **Inputs and prerequisites:** a configured corpus is enumerated and read under configured depth,
  entry, document, byte, concurrency, chunk, term, memory, and build-time ceilings. Builds occur
  at startup; filesystem watching defaults on, and interval refresh defaults to `0` (disabled).
- **Observable result and effects:** a validated candidate index is atomically swapped in and
  receives a new version. A failed refresh retains the last-good index and makes search degraded;
  a failed first build leaves no usable index. Process liveness is not retrieval readiness.
- **Limitations and recovery:** `unavailable` means no usable index was consulted. Restore or
  configure the local corpus and retry/rebuild; stale evidence is explicitly marked and must not be
  presented as fresh.
- **Positive acceptance:** after a successful build, a matching query returns `ok`; after a refresh
  failure with a last-good index, matching evidence remains available as `degraded`.
- **Negative acceptance:** an unconfigured process returns `unavailable`, not a successful empty
  answer; a successfully built, non-degraded empty corpus returns `no_match` with `corpus_empty`.
- **Open gaps:** readiness aggregation and process startup are Platform-owned; local conformance
  assertions do not establish behavior in an external deployment.

### DRAG-04 — Chunk structure, provenance, truncation, and merging

- **Owner:** Doc RAG maintainers.
- **Lifecycle / evidence:** `proposed` / `partial`. Chunking and provenance are explicit repository
  behavior; the exact merge rule is proposed here as specification intent, although current code
  implements the observed rule. The local cross-stage heading case is composed across chunking and
  selection; this does not establish hosted-corpus or deployment-level end-to-end behavior.
- **Controlling contract and revision:** [`src/indexing/chunking.ts`](../src/indexing/chunking.ts)
  and [`src/search/service.ts`](../src/search/service.ts) at the baseline SHA; result fields are
  bounded by [`src/tools/definitions.ts`](../src/tools/definitions.ts).
- **Representative evidence:** [`tests/indexing/chunking.test.ts`](../tests/indexing/chunking.test.ts)
  (headings, line ranges, grapheme limits, document truncation) and
  [`tests/unit/search-provenance.test.ts`](../tests/unit/search-provenance.test.ts) (adjacent
  merge ordering, provenance coverage, and refusal across a section transition, including a
  composed local Markdown fixture through chunking and result selection; see the
  [DDD-2 evidence record](ddd-2-retrieval-evidence.md#drag-04-composed-fixture).
- **Inputs and prerequisites:** admitted documents are split on format-aware structures. Markdown
  headings, paragraphs, fenced code, structured members, and source declarations guide boundaries;
  long text is split without breaking grapheme clusters.
- **Observable result and effects:** each result retains an opaque ID, safe relative source,
  section path, one-based source line range, bounded content, score, and per-result `truncated`
  flag. Adjacent chunks merge only when source, exact section path, and contiguous line ranges
  agree, neither chunk is truncated, and merged content fits the per-result limit. Merge order is
  source order, not ranking order.
- **Truncation distinction:** result-level `truncated` indicates source-document truncation or
  per-result content clipping. Response-level `truncated` and `results_truncated` describe a
  result/aggregate-output cutoff. Read `warnings` to distinguish document, content, and
  result-set truncation.
- **Positive acceptance:** adjacent, non-truncated chunks in the same source and section merge
  with continuous content and a line range covering both chunks.
- **Negative acceptance:** chunks on opposite sides of a heading transition, with a different
  section path, do not merge. A truncated chunk also does not merge.
- **Open gaps:** the composed fixture is local and synthetic; it does not establish behavior for
  arbitrary corpora, a hosted service, or deployment integration. Owner approval of this proposed
  merge contract is also open.

### DRAG-05 — Lexical ranking, evidence threshold, and output budgets

- **Owner:** Doc RAG maintainers.
- **Lifecycle / evidence:** `unassigned` / `verified` for the committed deterministic evaluation
  cases; `partial` for claims beyond those fixtures. No explicit owner decision approving this
  entire rule was found.
- **Controlling contract and revision:** [`src/indexing/inverted-index.ts`](../src/indexing/inverted-index.ts),
  [`src/search/service.ts`](../src/search/service.ts), and
  [`src/config/index.ts`](../src/config/index.ts) at the baseline SHA. BM25 is the default; TF-IDF
  is an alternative. `SEARCH_MIN_SCORE` defaults to `0.2`.
- **Representative evidence:** [`tests/indexing/ranking.test.ts`](../tests/indexing/ranking.test.ts),
  [`tests/retrieval/evaluation.test.ts`](../tests/retrieval/evaluation.test.ts), and
  [`tests/retrieval/benchmark.test.ts`](../tests/retrieval/benchmark.test.ts). The committed
  evaluation is also summarized in the [README](../README.md#chunking-ranking-and-limits).
- **Inputs and defaults:** tool `limit` defaults to 5; the service's configured maximum result
  count defaults to 10. Candidate count, score thresholds, per-source diversity, per-result and
  aggregate character budgets, concurrency, queue depth, and deadlines are bounded by the linked
  configuration contract. A request cannot raise those ceilings.
- **Observable result and effects:** ranking applies lexical scoring, minimum and best-relative
  thresholds, candidate and deadline limits, duplicate removal, per-source caps, and output
  budgets. Scores are bounded normalized lexical shares, not probabilities, confidence, or
  correctness.
- **Limitations and recovery:** a completed search against a non-degraded index with an empty
  corpus or no candidate meeting the evidence threshold returns `no_match`. Stale-index or ranking
  deadline conditions take precedence and return `degraded`, including when there are zero
  matches/results; see DRAG-06. Do not infer insufficient corpus evidence from an incomplete timed
  out search. Do not lower a threshold to imply evidence where none exists. Truncation and reached
  limits are explicit. Queue saturation is different: a full queue or a wait that exceeds its
  bound rejects the request with a rate-limit error and no search response/status; retry shortly.
- **Positive acceptance:** a benchmark query retrieves a matching fixture passage with source and
  line provenance and remains within the configured result/output bounds.
- **Negative acceptance:** an out-of-corpus query or a query containing only common/function terms
  returns no evidence (`no_match` with `weak_evidence`) rather than invented support.
- **Open gaps:** the benchmark corpus and retrieval evaluation are finite fixtures. They do not
  establish recall, precision, or correctness for arbitrary customer corpora.

### DRAG-06 — Statuses, insufficient evidence, and answer ownership

- **Owner:** Doc RAG maintainers for retrieval statuses; the calling agent/application owns answer
  generation and claim selection.
- **Lifecycle / evidence:** `unassigned` / `verified` for the status cases covered by unit and
  benchmark tests; timeout-to-status projection is partially covered by a deterministic service
  test using the ranking clock seam. Queue refusal is covered through a reentrant test seam, not
  ordinary overlapping ranking. No explicit owner decision approving this entire rule was found.
- **Controlling contract and revision:** [`src/search/service.ts`](../src/search/service.ts) and
  [`src/tools/definitions.ts`](../src/tools/definitions.ts) at the baseline SHA.
- **Representative evidence:** [`tests/unit/search.test.ts`](../tests/unit/search.test.ts)
  (unconfigured, empty, weak evidence, stale matches, stale empty and unmatched indexes, current
  no-match, simulated ranking deadline, and reentrant queue refusal; see the
  [DDD-2 evidence record](ddd-2-retrieval-evidence.md#drag-06-degraded-retrieval-fixtures)) and
  [`tests/retrieval/benchmark.test.ts`](../tests/retrieval/benchmark.test.ts) (positive and
  insufficient-context corpus).
- **Observable result and precedence:** first, no usable index yields `unavailable`. Otherwise a
  stale index adds `stale_index`; if it is empty, the service returns `degraded` with no results
  and `corpus_empty`. On a non-empty index, a timed-out search adds
  `search_deadline_exceeded`. If a search has no matches or its best score is below threshold, it
  returns `degraded` when the index is stale or the ranking timed out, even with zero results;
  otherwise it returns `no_match` with `weak_evidence`. When matching evidence is selected, status
  is `degraded` if stale or timed out and `ok` otherwise. Thus status precedence can qualify an
  empty result: `degraded` does not promise that results exist, and zero results after a timed-out
  search do not establish that the corpus lacks evidence.
- **Status meanings:** `ok` means usable evidence was selected from a current index; `no_match`
  means a completed search on a non-degraded index found an empty corpus or no sufficient lexical
  evidence; `degraded` means the index may be stale or ranking exceeded its deadline, with zero or
  more results; `unavailable` means no usable index could be consulted.
- **Positive acceptance — `ok`:** a query supported by the configured corpus returns one or more
  cited results:

  ```json
  {
    "status": "ok",
    "results": [
      {
        "id": "0123456789abcdef",
        "source": "guide.md",
        "section": "Retrieval",
        "sectionPath": ["Retrieval"],
        "startLine": 1,
        "endLine": 3,
        "content": "# Retrieval\n\nDoc RAG returns evidence.",
        "score": 0.8,
        "truncated": false
      }
    ],
    "corpus": {
      "sourceKind": "filesystem",
      "indexVersion": 1,
      "documentCount": 1,
      "chunkCount": 1
    },
    "counts": {
      "candidates": 1,
      "returned": 1,
      "contentCharacters": 38,
      "approximateTokens": 10
    },
    "truncated": false,
    "limitsReached": [],
    "warnings": []
  }
  ```

- **Recovery distinction:** for `stale_index`, restore corpus access and refresh/rebuild; keep any
  returned evidence qualified as stale. For `search_deadline_exceeded`, retry with a narrower
  query or after ranking load subsides; zero results from incomplete ranking are not proof that the
  corpus lacks evidence. If both warnings are present, both qualifications apply. Queue saturation
  is instead a rate-limit error with no search response/status; reduce concurrent requests or retry
  shortly.

- **Negative acceptance — `no_match`:** missing evidence is explicit and has no results:

  ```json
  {
    "status": "no_match",
    "results": [],
    "corpus": {
      "sourceKind": "filesystem",
      "indexVersion": 1,
      "documentCount": 1,
      "chunkCount": 1
    },
    "counts": {
      "candidates": 0,
      "returned": 0,
      "contentCharacters": 0,
      "approximateTokens": 0
    },
    "truncated": false,
    "limitsReached": [],
    "warnings": ["weak_evidence"]
  }
  ```

- **Acceptance — `degraded` with stale matches:** a failed refresh with a usable last-good index
  can return cited evidence and the `stale_index` warning:

  ```json
  {
    "status": "degraded",
    "results": [
      {
        "id": "0123456789abcdef",
        "source": "guide.md",
        "section": "Retrieval",
        "sectionPath": ["Retrieval"],
        "startLine": 1,
        "endLine": 3,
        "content": "# Retrieval\n\nDoc RAG returns evidence.",
        "score": 0.8,
        "truncated": false
      }
    ],
    "corpus": {
      "sourceKind": "filesystem",
      "indexVersion": 1,
      "documentCount": 1,
      "chunkCount": 1
    },
    "counts": {
      "candidates": 1,
      "returned": 1,
      "contentCharacters": 38,
      "approximateTokens": 10
    },
    "truncated": false,
    "limitsReached": [],
    "warnings": ["stale_index"]
  }
  ```

- **Acceptance — `degraded` with a stale empty index:** after a failed refresh, an empty
  last-good index returns zero results with `corpus_empty` and `stale_index`:

  ```json
  {
    "status": "degraded",
    "results": [],
    "corpus": {
      "sourceKind": "filesystem",
      "indexVersion": 1,
      "documentCount": 0,
      "chunkCount": 0
    },
    "counts": {
      "candidates": 0,
      "returned": 0,
      "contentCharacters": 0,
      "approximateTokens": 0
    },
    "truncated": false,
    "limitsReached": [],
    "warnings": ["corpus_empty", "stale_index"]
  }
  ```

- **Acceptance — timed-out ranking with no matches:** the deadline warning qualifies the empty
  result as `degraded`, not `no_match`:

  ```json
  {
    "status": "degraded",
    "results": [],
    "corpus": {
      "sourceKind": "filesystem",
      "indexVersion": 1,
      "documentCount": 1,
      "chunkCount": 1
    },
    "counts": {
      "candidates": 0,
      "returned": 0,
      "contentCharacters": 0,
      "approximateTokens": 0
    },
    "truncated": false,
    "limitsReached": [],
    "warnings": ["search_deadline_exceeded", "weak_evidence"]
  }
  ```

- **Negative acceptance — `unavailable`:** no configured or usable index returns no results and a
  safe warning, not an empty success:

  ```json
  {
    "status": "unavailable",
    "results": [],
    "corpus": {
      "sourceKind": "none",
      "indexVersion": 0,
      "documentCount": 0,
      "chunkCount": 0
    },
    "counts": {
      "candidates": 0,
      "returned": 0,
      "contentCharacters": 0,
      "approximateTokens": 0
    },
    "truncated": false,
    "limitsReached": [],
    "warnings": ["index_not_configured"]
  }
  ```

- **Limitations and recovery:** retrieval returns evidence, not a synthesized answer. A caller
  must not treat `no_match` or `unavailable` as an answer. For `degraded` with `stale_index`,
  restore corpus access and rebuild/refresh; keep any returned evidence qualified as stale. For
  `search_deadline_exceeded`, retry with a narrower query or after search load subsides; zero
  results from an incomplete ranking are not proof of absent corpus evidence. A bounded-queue
  rejection is a rate-limit error, not a `degraded` search response; retry shortly. The warnings
  identify these separate recovery paths.
- **Open gaps:** there is no end-to-end test of a separate answer generator, because generation is
  not part of this capability. The forced deadline uses an injected clock rather than elapsed-time
  or load testing, and queue refusal is invoked reentrantly rather than demonstrated by ordinary
  overlapping searches. These local fixtures do not establish hosted-provider or deployment
  behavior.

### DRAG-07 — Transport and metadata ownership boundary

- **Owner:** Platform maintainers own generic transport/application behavior; Doc RAG maintainers
  own this capability's tool and local metadata; standalone source-catalog maintainers own that
  catalog. The Platform Registry contract owner is not assigned in this repository.
- **Lifecycle / evidence:** transport boundary `unassigned` / `partial`; external catalog mapping
  `unassigned` / `missing`. No explicit owner decision approving this entire rule was found.
- **Controlling contract and revision:** [`package.json`](../package.json) and
  [`src/stdio.ts`](../src/stdio.ts) at the baseline SHA;
  Platform runtime/testkit `0.5.1`; local metadata in `server.json`,
  `capability-profiles.json`, and `examples/central-registry-entry.json`.
- **Representative evidence:** [`tests/conformance/platform.test.ts`](../tests/conformance/platform.test.ts)
  exercises Platform routing, configuration, transport parity, and metadata contracts.
- **Observable result and effects:** the package's declared executable is stdio. Generic HTTP,
  MCP, and OpenAPI application/transport behavior belongs to Platform assembly, not to a
  capability-owned listener. This repository declares one local filesystem profile, not a hosted
  deployment.
- **Metadata boundary:** `npm run metadata:validate` points the local Platform metadata validator
  at `server.json`, `package.json`, and the example registry-entry helper. Passing that local
  validation is not a submission to, acceptance by, or registration in either the standalone
  source catalog or the Platform Registry. The standalone
  [source catalog's contributor contract](https://github.com/ashergarland/agent-tool-server-registry/blob/6fa7d51c1b4186688255905ac7ad3f08c0f377fa/CONTRIBUTING.md)
  describes a separate `catalog.json` PR containing only broad discovery/lifecycle fields; this
  repository's example helper is not that direct catalog entry. Keep the source catalog and
  Platform Registry distinct and identify the target's controlling schema before proposing a
  submission.
- **Positive acceptance:** local metadata validation is reported only as local structural
  validation; a profile description matches the actual local filesystem/stdio capability.
- **Negative acceptance:** do not claim a hosted listener, external catalog registration, or
  registry readiness from local metadata, a mock, or a conformance fixture; do not submit the
  legacy example wrapper as if it were the source catalog contract.
- **Open gaps:** no external source-catalog or Platform Registry submission/acceptance has been
  inspected or verified for this draft. Confirm the named target and its current contract with its
  owner before documenting one.

## Source, tests, and operational limits

The [README](../README.md) remains the concise operator overview. The linked local configuration
schema and [`src/config/index.ts`](../src/config/index.ts) control configuration shape, defaults, and bounds; this
specification intentionally links rather than restates their full tables. The
[`tests/fixtures/benchmark-corpus/operations-runbook.md`](../tests/fixtures/benchmark-corpus/operations-runbook.md)
and [`tests/fixtures/benchmark-insufficient-corpus/maintenance.md`](../tests/fixtures/benchmark-insufficient-corpus/maintenance.md)
are retrieval fixtures, not production guidance. In particular,
[`tests/retrieval/benchmark.test.ts`](../tests/retrieval/benchmark.test.ts) proves bounded local
retrieval and a missing-evidence result for those fixtures only; it does not prove deployment,
provider, or answer-generation behavior.

Document Optimizer remains the preparation owner and Doc RAG the retrieval owner. No dependency
change or cross-repository runtime integration is implied by this proposal.
