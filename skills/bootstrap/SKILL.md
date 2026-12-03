---
name: bootstrap
description: Bootstrap a greenfield or brownfield repository with minimal, explicit scope and verified adoption steps.
---

# Bootstrap

Use this skill when asked to initialize a repository or adopt repository
conventions in an existing project.

## Establish scope

Identify the authorized repository root and requested deliverables. Read the
instructions within that root and inspect the working tree. Record required
interfaces, existing checks, and acceptance criteria before changing files.
Ask only about decisions that block the requested work.

## Greenfield

For an empty repository, create only the requested foundation. Use the chosen
language's standard tools and avoid speculative dependencies or abstractions.
Keep configuration, documentation, and command entry points consistent.
Clearly identify any requested configuration whose implementation is outside
the authorized scope.

## Brownfield

For an existing repository, trace current entry points and their callers.
Reuse established commands and merge instructions deliberately. Preserve user
changes, public interfaces, and working integrations. Report conflicting files
before performing an overwrite that has not been authorized.

## Verify and hand off

Run applicable existing checks and inspect the final diff. Verify documented
paths exist and commands match their implementations. Do not replace missing
tools or tests with success-only placeholders.

Report created or changed files, checks actually run, missing prerequisites,
and remaining risks. Do not commit, push, publish, or change repository settings
without authorization. Keep follow-up implementation separate when the request
only authorizes documentation or configuration.
