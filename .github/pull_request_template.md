## Summary

<!-- What changed and why? -->

## Contract and documentation impact

- These prompts are advisory; they do not add a CI gate.
- [ ] For an observable behavior change, propose the affected spec rule(s), owner(s),
      lifecycle/evidence status, controlling contract revision/version, checks, and unresolved gaps
      before implementation.
- [ ] Include a positive and a negative acceptance example for each proposed behavior change.
- [ ] After implementation, verify the examples and synchronize the specification, README, schema
      references, and runbooks as applicable in this pull request.
- [ ] For an internal change with no observable effect, explain why and record checks and gaps.

## Validation

- [ ] Formatting, linting, typechecking, tests/coverage, and build pass
- [ ] Container smoke test passes, including readiness against a mounted corpus
- [ ] Bicep builds and lints
- [ ] Metadata and generated OpenAPI are valid and describe only what exists
- [ ] Retrieval evaluation gates pass; ranking changes cite `npm run eval:retrieval` evidence
- [ ] No secrets, corpora, generated indexes, or copied deployment identifiers were added
- [ ] Corpus isolation, read-only behavior, limits, authentication and provenance are not weakened
