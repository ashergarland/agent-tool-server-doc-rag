# Contributor guidance

This repository's [capability specification](docs/capability-specification.md) records proposed
observable contracts, owners, evidence, and open gaps. Treat it as advisory until maintainers accept
a proposed rule. Source and tests describe implementation; they do not establish intent or
end-to-end readiness by themselves. Record the reviewed base revision and overlapping work; when
sources disagree, record both claims and request an owner decision rather than choosing silently.

For an observable behavior change, include in the same pull request:

1. A proposed spec delta with affected rule IDs, owners, lifecycle/evidence status, contract
   revision/version, checks, and unresolved gaps.
2. Positive and negative acceptance examples before implementation.
3. Verification results, then synchronized specification, README, schema references, and runbooks
   where applicable.

If a change is internal and has no observable effect, explain why and record the checks and gaps.
Do not duplicate schema fields or defaults when linking to the controlling schema is sufficient.
