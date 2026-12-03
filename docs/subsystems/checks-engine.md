# Checks engine

## Status and responsibility

The engine runs policy checks and reports failures. This map covers its policy
inputs, implementations, and local and CI entry points.

| Existing path | Responsibility |
| --- | --- |
| [Checks runner](../../checks/check-all.mjs) | Run the repository checks |
| [Documentation check](../../checks/check-docs.mjs) | Validate documentation links |
| [Workflow check](../../checks/check-workflows.mjs) | Validate action pins and CI policy |
| [Line ratchet](../../checks/check-line-ratchet.mjs) | Enforce file line limits against a baseline |
| [repo-kit.json](../../repo-kit.json) | Documentation directories, CI gate policy, and line ratchet settings |
| [Baseline](../../scripts/line-ratchet-baseline.json) | Empty initial versioned line-ratchet baseline |
| [Makefile](../../Makefile) | Local setup, check, and test commands |
| [Resume wrapper](../../.agents/resume) | Shell entry point for checks |
| [CI workflow](../../.github/workflows/ci.yml) | Pull request and main-branch checks with a final gate |
| [Reusable workflow](../../.github/workflows/reusable-guardrails.yml) | Callable checks and final gate |
| [Branch protection](../../.github/branch-protection.json) | Administrator-applied required status policy |
| [Code standards](../code-standards.md) | File limits and verification expectations |

## Contract

The engine must read the declared policy, report actionable failures,
and return a nonzero exit status when checks fail. No missing suite or script
may be treated as a successful run. The final gate accepts only a successful
checks job. See [adoption](../adoption.md) for implementation prerequisites.
