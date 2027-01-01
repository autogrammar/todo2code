# Ticket 118: Stream candidate pairs before deterministic scoring (PLF-44557)

- **ID**: ticket-118
- **Owner**: agent:codex
- **Status**: IN_PROGRESS
- **Workflow state**: PUBLICATION
- **Created**: 2027-01-01

## Goal and scope

SESSION_EXECUTION_AUTHORIZATION under the 2026-12-31 owner request for PLF-44557 (issue #163). Bound memory during intent pairing while preserving complete, deterministic evidence for each scored relationship.

Index sorted bucket membership by the first record and emit one group of distinct neighbours at a time. Apply the existing exclusions per bucket before deduplicating. Retain the first 300 distinct identifiers per bucket, the original direction and comparison order, and all final graph and diagnostic rules.

Keep graph reader limits, workflow pins, runners, credentials, deployment and dependencies unchanged. Keep the public API and graph schema intact.

## Acceptance criteria

- [x] AC-01: A dense comparison completes within a bounded heap. Every allowed pair is emitted once, including pairs found through duplicate aliases, independent of input order.
- [x] AC-02: The bucket limit, suppression rules, directions and scoring remain intact. Compare the full graph and diagnostics with a reference on identical input.
- [x] AC-03: The change stays inside the approved scope and passes the project governance checks.

## Tracking boundary

The protected Validator must independently verify and approve the submitted commit before integration. The existing comparison reader work remains separate. Only anonymized counts and test results belong in the PR.

## Verification

The previous implementation exhausted a 64 MiB heap on a fixture with
448,500 eligible pairs. The new implementation completes at that limit.
All 48 graph and pairing tests pass. Both full offline runs passed all
466 tests without skips. The Java, CLI and Docker smoke checks passed.

A separate comparison against the original implementation matched the
order and content of 845,139 pairs across 100 inputs. A cold comparison
of two large revisions at 1,372 MiB reproduced the reference coverage,
diagnostics and diff from the same package version at 3,072 MiB.
The reference run had a larger budget only to capture the expected output.
No downstream pins or runner settings changed.

The submitted commit still requires independent review and merge.
