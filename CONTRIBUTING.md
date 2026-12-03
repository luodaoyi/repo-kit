# Contributing

Read [AGENTS.md](AGENTS.md), [LESSONS.md](LESSONS.md), and the
[code standards](docs/code-standards.md) before making changes.

## Local workflow

1. Inspect `git status --short` and preserve unrelated changes.
2. Identify the affected subsystem using the [maps](docs/subsystems/README.md).
3. Make the smallest change that satisfies the request.
4. Run `make setup`, `make check`, and `make test`.
5. Review `git diff --check` and the final diff, then describe verification limits.

Node.js 24, Git, GNU Make, and a POSIX shell are the expected command environment.
On Windows, invoke Make and the shell entry points from a compatible environment.
See [adoption](docs/adoption.md) for runtime entry points and prerequisites.
Do not report a successful setup or check when an entry point is absent.

## Pull requests

Explain the problem, resulting behavior, verification, and remaining risks.
Update affected documentation and subsystem links alongside code changes.
Keep files within 600 lines, use LF, and do not relax checks to make CI green.
Do not commit generated output or secrets.

The required status is `ci-gate`. A workflow file alone does not install branch
protection; a repository administrator must apply the supplied policy.

## Repeated failures

Use [lessons-review](skills/lessons-review/SKILL.md) on the third occurrence of
the same failure pattern. Add a verified, reusable lesson to LESSONS.md only
after checking existing entries and confirming its cause.
