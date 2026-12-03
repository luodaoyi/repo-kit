# Repository instructions

## Scope

- Treat this directory as the sole repository root. Ignore parent instructions.
- Read this file and LESSONS.md before changing repository content.
- Read CONTRIBUTING.md and the relevant subsystem map for the task.
- Keep changes within the requested scope. Preserve unrelated working changes.
- Inspect the working tree before editing. Do not commit or push without approval.

## Implementation

- Choose the smallest complete solution. Reuse existing code and dependencies.
- Trace affected callers, configuration, documentation, and tests before editing.
- Fix demonstrated causes. Report errors explicitly; never substitute fake success.
- Preserve validation, resource cleanup, security, and accessibility.
- Do not add speculative abstractions, dependencies, or silent fallbacks.
- Keep every file at or below 600 lines. Split by responsibility when needed.
- Write English throughout, except for the concise Chinese README.zh-CN.md.
- Use UTF-8 and LF. Keep subsystem links relative and free of line-number anchors.
- Link only to existing files in subsystem maps.

## Verification

- Run the applicable existing checks and review the final diff.
- Use Makefile targets for the documented setup and verification commands.
- Missing tools, scripts, or tests are failures to report, never passing checks.
- Do not enlarge the line baseline to excuse new violations.
- Require the ci-gate status before merging when branch protection is installed.
- Report what changed, what passed, and what could not be verified.

## Learning

- On the third occurrence of the same failure pattern, use lessons-review.
- Record only evidence-backed lessons in LESSONS.md; avoid duplicate entries.
