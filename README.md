# Repository Kit

A small repository governance scaffold with contributor guidance, reusable
skills, subsystem maps, and CI configuration.

## Status

The repository provides setup, checks, scaffolding, and test entry points.
See [adoption](docs/adoption.md) for prerequisites and integration steps.

## Commands

With Node.js 24, GNU Make, and a POSIX shell available:

```sh
make setup
make check
make test
```

`sh .agents/setup` runs setup. `sh .agents/resume` runs the checks.
These entry points propagate failures.

## Contents

- [Repository instructions](AGENTS.md) and [contributing](CONTRIBUTING.md)
- [Code standards](docs/code-standards.md) and [contributors](docs/contributors.md)
- [Subsystem maps](docs/subsystems/README.md)
- [Bootstrap skill](skills/bootstrap/SKILL.md)
- [Lessons review skill](skills/lessons-review/SKILL.md)
- [Recorded lessons](LESSONS.md)

Every file has a 600-line ceiling. Policy is declared in
[repo-kit.json](repo-kit.json) and checked by the checks engine.
The supplied branch protection policy requires `ci-gate` and must be installed
by a repository administrator. Workflow actions are pinned to full commit SHAs.

[Chinese README](README.zh-CN.md) | [MIT License](LICENSE)
