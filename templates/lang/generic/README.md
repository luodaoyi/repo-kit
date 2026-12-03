# {{PROJECT_NAME}}

## generic project

Node.js 22 or newer. Replace the build and test commands with application commands when the project acquires them. The initial test command executes the real repository checks.
All repository tooling uses Node.js >=22 ESM and has no npm dependencies.
Language toolchains and application manifests belong to the application.

## Commands

Run these from the repository root with GNU Make:

- `make setup`: verify or prepare the language toolchain and dependencies.
- `make build`: build or validate the project.
- `make test`: run the language tests.
- `make check`: run the repository guard and language checks.

The commands are also listed in Makefile for environments without Make.
Read AGENTS.md, CONTRIBUTING.md, LESSONS.md, and docs/code-standards.md.
CI runs repository checks, builds, and tests before the required ci-gate job.
Apply .github/branch-protection.json separately using administrator access.

## Kit lifecycle

From a kit checkout, use `node scripts/repo-kit.mjs init ../project --lang generic`
to create a repository in an empty directory. Use `adopt ../project` for an
existing repository; existing files are skipped unless `--force` is supplied.
If ci.yml already exists, adoption writes repo-kit-guardrails.yml instead.

After GitHub **Use this template**, run
`node scripts/repo-kit.mjs detach . --lang generic` from the copied root.
Detach installs the project files and vendors scripts/checks/check-all.mjs,
then removes the known kit templates, examples, CLI, and authoring tests.
Unrecognized files remain. Review existing skipped files for integration.
If checks/*.mjs is present, detach vendors that suite unchanged and removes
its authoring copies. Otherwise the embedded standalone checker is installed.

Use `--name NAME`, `--base-sha SHA`, and `--date YYYY-MM-DD` to fill the
project and lesson markers. BASE_SHA defaults to HEAD; supply an immutable
commit SHA when recording a completed review. Use `--with-ratchet` during
adoption to baseline legacy files above 600 lines. Later reductions require
lowering or removing the corresponding baseline entry; increases fail checks.
`--force` overwrites managed destinations and can reset the baseline, so
review and preserve local changes before using it.
