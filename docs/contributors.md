# Contributor guide

## Responsibilities

Contributors keep changes focused, document observable behavior, and report
verification honestly. Reviewers check correctness, scope, failure handling,
and whether the existing checks cover the changed behavior.

Maintainers own policy changes and release decisions. Repository administrators
apply branch protection and manage permissions; configuration files alone do
not change hosting settings.

## Finding the right place

Start with [CONTRIBUTING.md](../CONTRIBUTING.md), then use the
[subsystem index](subsystems/README.md) to find the relevant contracts.
Use the issue templates for reproducible bugs and concrete feature proposals.
Use the pull request template to describe behavior, checks, and limitations.

## Review expectations

- Preserve unrelated work and avoid speculative restructuring.
- Check affected callers, configuration, documentation, and tests.
- Keep every file within 600 lines and all subsystem links valid.
- Require `ci-gate` once the administrator installs branch protection.
- Use the lessons-review skill after three occurrences of the same failure.
