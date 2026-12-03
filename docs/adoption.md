# Adoption

## Included scope

The repository supplies governance documents, skills, command wrappers, policy
configuration, workflows, a checks engine, a scaffolding CLI, and test suites.

## Greenfield adoption

1. Agree on the repository scope, language, and acceptance checks.
2. Review AGENTS.md, CONTRIBUTING.md, and repo-kit.json for the project.
3. Review the runtime entry points below and the language templates.
4. Run setup, checks, and tests locally before enabling required CI.
5. Have an administrator apply .github/branch-protection.json to the target branch.

## Brownfield adoption

Inspect the working tree and current checks first. Merge policy deliberately;
never overwrite project instructions or unrelated edits without review.
Connect the established checks to the entry points below, then verify both the
existing checks and the new CI gate. Keep working integrations intact.

## Runtime contract

The Makefile, shell wrappers, and workflows expect:

- `scripts/setup.mjs`: Prepare the repository or exit nonzero with a clear error.
- `checks/check-all.mjs`: Enforce policy from repo-kit.json and exit nonzero on failure.
- `checks/*.test.mjs`: Checks-engine tests, with at least one matching test file.
- `scripts/*.test.mjs`: Script tests, with at least one matching test file.
- `guard-examples/ts/guards.test.mjs`: Guard example tests.

These entry points must remain aligned with local commands and CI. Do not
skip missing suites or create success-only placeholders. The setup implementation
must not silently create fake tests to satisfy CI.

Node.js 24, Git, GNU Make, and a POSIX shell are the command prerequisites.
No package manifest or dependency installation is needed for the Node.js checks.
If a future implementation needs dependencies, declare and lock them in that change.

## CI and branch protection

Both workflow definitions run setup, policy checks, and the same test command.
The `ci-gate` job runs even when its dependency fails and accepts only success.
The reusable workflow exposes this behavior through `workflow_call`.

The branch protection JSON is a request body for the hosting provider's branch
protection API. Apply it to the intended branch with administrator authorization.
It requires `ci-gate`, an up-to-date branch, and one approving review. Review
these settings before applying them to an existing project.

## Acceptance

Confirm every file is at most 600 lines, links resolve, and files use LF.
Run `make setup`, `make check`, and `make test` before proposing a merge.
Confirm a failing check also fails `ci-gate`. Report which checks were actually
run and distinguish local verification from hosted CI results.
