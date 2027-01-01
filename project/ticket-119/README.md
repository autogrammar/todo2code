# Ticket 119: Pin the parser required by the Koru workflow (PLF-44558)

- **ID**: ticket-119
- **Owner**: agent:codex
- **Status**: IN_PROGRESS
- **Workflow state**: PUBLICATION
- **Created**: 2027-01-01

## Goal and scope

SESSION_EXECUTION_AUTHORIZATION under the 2026-12-31 owner request for PLF-44558 (issue #165). Restore parser compatibility for the required Koru check on pull requests.

Pin the transitive language pack to the version from the last successful run. Verify its version and the parser entry point during setup so an incompatible installation fails with a direct diagnostic.

Keep Koru, Vallm, the advisory model, permissions and all review and attestation rules unchanged. Keep the product, the graph pairing implementation and other repositories outside this delivery.

## Acceptance criteria

- [x] AC-01: Install the compatible parser with the pinned review tools. Confirm that the install check detects an incompatible package before review. Validate the workflow definition.
- [x] AC-02: Replay the three TypeScript files with the compatible parser and verify the review accepts only complete evidence. Confirm that an invalid fixture fails. Run the application checks.
- [x] AC-03: Preserve the selected files, existing deterministic checks, advisory policy, attestation and independent review requirements.

## Tracking boundary

The protected Validator must independently verify and approve the submitted commit before integration. The source change in #164 will require a fresh review after the workflow is approved and integrated.

## Verification

The failing review selected three TypeScript files and returned no report.
The resolved language pack 2.4.0 lacks the parser entry point used by
Vallm 0.1.94. Replaying the same package set with only the language pack
restored to 1.25.2 checked all three files. The setup check now rejects
a mismatched version and a non-callable entry point.

The original and updated review checks gave identical results for six cases.
Only the complete review of the correct commit passed. Missing output,
a missing grammar, invalid syntax, incomplete coverage and a different
commit were rejected. These local runs exercised deterministic checks.
The hosted workflow retains its existing semantic review configuration.

All 464 tests, the explicit Java check, both smoke tests and workflow
validation passed. The protected Validator will decide publication.
