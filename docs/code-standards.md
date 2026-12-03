# Code standards

## Design

Solve the requested problem with the smallest complete change. Follow existing
interfaces and patterns before adding new ones. Keep each module responsible
for one clear concern and trace callers before changing behavior.

Validate external input at trust boundaries. Preserve cleanup and error details.
Do not swallow failures, fabricate successful output, or silently downgrade
behavior. New dependencies require a concrete need that existing tools cannot meet.

## Files and documentation

- Keep every file at or below 600 lines, including documentation and fixtures.
- Use UTF-8 and LF line endings.
- Write English except in README.zh-CN.md, which should stay concise.
- Explain non-obvious decisions; do not narrate the code.
- Keep subsystem maps tied to existing paths without line-number anchors.
- Keep generated output and credentials out of version control.

## Checks

Use existing tests and static checks appropriate to the changed behavior.
Report missing or unavailable checks explicitly. Do not disable a check or expand
the baseline merely to hide a violation.

The line-ratchet configuration exempts `templates/` and `guard-examples/` from
that specific check. These exemptions do not waive the repository-wide 600-line
rule. The initial baseline has version 1 and an empty `files` mapping; there are
no grandfathered violations. The checker validates the baseline format before
using its entries.
