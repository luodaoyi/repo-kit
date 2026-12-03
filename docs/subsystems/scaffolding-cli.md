# Scaffolding CLI

## Status and responsibility

The CLI creates repository scaffolding. The documents define the adoption
process and the wrappers provide local runtime entry points.

| Existing path | Responsibility |
| --- | --- |
| [Scaffolding CLI](../../scripts/repo-kit.mjs) | Generate and adopt repository scaffolding |
| [Setup implementation](../../scripts/setup.mjs) | Check runtime prerequisites |
| [Bootstrap skill](../../skills/bootstrap/SKILL.md) | Greenfield and brownfield adoption procedure |
| [Adoption guide](../adoption.md) | Prerequisites, missing runtime pieces, and acceptance |
| [Setup wrapper](../../.agents/setup) | Shell entry point for setup |
| [Resume wrapper](../../.agents/resume) | Shell entry point for checks |
| [Makefile](../../Makefile) | Local command interface |
| [Repository policy](../../repo-kit.json) | Shared policy values |
| [Contributor guide](../contributors.md) | Review and ownership expectations |
| [Lessons review](../../skills/lessons-review/SKILL.md) | Review after three occurrences of a failure pattern |

## Contract

Scaffolding must respect the chosen root, preserve unrelated files, and
report conflicts before overwriting content. Greenfield work starts from agreed
requirements; brownfield work starts from existing interfaces and checks.
Neither path may claim setup succeeded when required implementations are absent.
