English | [Chinese](README.zh-CN.md)

# repo-kit

A zero-dependency, generic AI code governance framework designed for fast, small-step, high-confidence iteration.

Instead of heavy ticket queues, role ceremony, or external approval bots, `repo-kit` puts guardrails directly inside your repository:

- **Minimal agent entry points**: 2-line [CLAUDE.md](CLAUDE.md) + concise [AGENTS.md](AGENTS.md) so any coding agent knows the rules in seconds.
- **Living subsystem maps**: [docs/subsystems/](docs/subsystems/README.md) documents real source-of-truth files, runtime paths, test anchors, and exact verification commands (no brittle line numbers).
- **Engineering standards & harm-first review**: [docs/code-standards.md](docs/code-standards.md) and [docs/contributors.md](docs/contributors.md).
- **In-tree guard tests**: [guard-examples/](guard-examples/README.md) shows how to enforce architecture and safety invariants directly inside `go test`, `cargo test`, `node --test`, `pytest`, or `zig build test`.
- **Deterministic zero-dependency checks**: [checks/](docs/subsystems/checks-engine.md) validates Markdown links, subsystem references, SHA-pinned Actions, concurrency safety, and 600-line file budgets with Node.js >= 22 only.
- **3-strike self-evolving lessons**: [LESSONS.md](LESSONS.md) + [skills/lessons-review/SKILL.md](skills/lessons-review/SKILL.md) promote recurring failures into permanent rules and guard tests.

---

## Choosing an Adoption Mode

| Mode | Best For | Entry Point | Existing Files |
| :--- | :--- | :--- | :--- |
| **1. GitHub Template + `detach`** | Brand-new repo created on GitHub UI | **Use this template** -> `detach` | Cleans kit-authoring files and resets project skeleton |
| **2. Local CLI `init`** | Brand-new repo initialized locally | `node .../repo-kit.mjs init` | Refuses non-empty target (safe by default) |
| **3. Non-destructive `adopt`** | Existing repo migrating mid-flight | `node .../repo-kit.mjs adopt` | Never overwrites existing files unless `--force`; snapshots `>600`-line legacy files into `.repo-kit-baseline.json` |

Supported `--lang` presets: `go`, `rust`, `ts`, `python`, `zig`, `generic`.

Prerequisites: **Node.js >= 22** and **Git** (plus GNU Make / POSIX shell if using `Makefile` and `.agents/*` wrappers).

---

## Method 1: New Repository via GitHub Template (`detach`)

### Manual Steps

1. On GitHub, open [luodaoyi/repo-kit](https://github.com/luodaoyi/repo-kit) and click **Use this template** -> **Create a new repository**.
2. Clone your new repository and run `detach` once from the repository root:

```sh
git clone git@github.com:<you>/<your-repo>.git
cd <your-repo>
node scripts/repo-kit.mjs detach . --name "<your-repo>" --lang go --with-ratchet
```

3. Verify the generated repository:

```sh
node scripts/setup.mjs
node scripts/checks/check-all.mjs
```

4. Commit and push to `main`:

```sh
git add -A
git commit -m "chore: initialize project governance from repo-kit"
git push -u origin main
```

`detach` removes authoring-only files (`templates/`, `guard-examples/`, `checks/`, `scripts/repo-kit.mjs`, kit self-docs) while installing standalone `scripts/checks/*.mjs` and keeping `skills/` ready for your AI agent.

### AI Prompt (Copy & Paste After Cloning)

```text
I just created this repository from the luodaoyi/repo-kit GitHub template.
Please convert it into a clean standalone project:

1. Run `node scripts/repo-kit.mjs detach . --name "<PROJECT_NAME>" --lang <go|rust|ts|python|zig|generic> --with-ratchet`.
2. Read `skills/bootstrap/SKILL.md`, `AGENTS.md`, and `docs/code-standards.md`.
3. Update `AGENTS.md`, `Makefile`, and `.github/workflows/ci.yml` with the real build, test, and lint commands for this project.
4. Create initial living subsystem map(s) under `docs/subsystems/` (no line-number anchors; link real source paths and test names).
5. Verify locally by running `node scripts/setup.mjs` and `node scripts/checks/check-all.mjs`, then summarize what changed and what checks passed.
```

---

## Method 2: New Repository via Local CLI (`init`)

### Manual Steps

1. Clone `luodaoyi/repo-kit` once alongside your projects:

```sh
git clone git@github.com:luodaoyi/repo-kit.git
```

2. Stamp a new project directory:

```sh
node repo-kit/scripts/repo-kit.mjs init ./my-app --name my-app --lang rust --with-ratchet
cd my-app
git init -b main
node scripts/setup.mjs
node scripts/checks/check-all.mjs
```

### AI Prompt (Copy & Paste)

```text
Bootstrap a brand-new repository at `<TARGET_DIR>` named `<PROJECT_NAME>` using `<go|rust|ts|python|zig|generic>` and `luodaoyi/repo-kit` (available at `<REPO_KIT_PATH>`, or clone `git@github.com:luodaoyi/repo-kit.git` if missing):

1. Run `node <REPO_KIT_PATH>/scripts/repo-kit.mjs init <TARGET_DIR> --name <PROJECT_NAME> --lang <LANG> --with-ratchet`.
2. Initialize Git (`git -C <TARGET_DIR> init -b main`) if not already initialized.
3. Read `<REPO_KIT_PATH>/skills/bootstrap/SKILL.md`, `AGENTS.md`, and `docs/code-standards.md`.
4. Tailor `AGENTS.md`, `Makefile`, `.agents/setup`, and `.github/workflows/ci.yml` to the stack's real commands, and add an initial subsystem map in `docs/subsystems/`.
5. Add at least one starter in-tree guard test modeled after `<REPO_KIT_PATH>/guard-examples/`.
6. Run `node scripts/setup.mjs`, `node scripts/checks/check-all.mjs`, and the language test suite, and report exact commands and results.
```

---

## Method 3: Migrate an Existing Repository (`adopt`)

`adopt` is built for safe, incremental migration on live codebases:

- **Non-destructive**: existing `README.md`, `AGENTS.md`, `Makefile`, or docs are **skipped** unless you explicitly pass `--force`.
- **Zero CI clobbering**: if `.github/workflows/ci.yml` already exists, `adopt` writes a separate `.github/workflows/repo-kit-guardrails.yml` instead of overwriting your CI.
- **Legacy file ratchet**: passing `--with-ratchet` scans existing source files over 600 lines and records them in `.repo-kit-baseline.json`. Existing files can keep working on day 1 without blocking CI, while **new** files > 600 lines or **growth** in existing oversized files fail closed.

### Manual Steps

1. Create a feature branch or worktree in your existing repository:

```sh
git checkout -b chore/adopt-repo-kit
```

2. Run `adopt` from `repo-kit`:

```sh
node <REPO_KIT_PATH>/scripts/repo-kit.mjs adopt . --lang ts --with-ratchet
```

3. Verify checks locally:

```sh
node scripts/setup.mjs
node scripts/checks/check-all.mjs
```

4. Wire `node scripts/checks/check-all.mjs` into your existing CI gate (`ci-gate`) and fill in `docs/subsystems/*.md` for your core modules.

### AI Prompt (Copy & Paste Inside Your Existing Repo)

```text
Adopt `luodaoyi/repo-kit` governance into this existing repository safely on a new branch `chore/adopt-repo-kit` (source kit at `<REPO_KIT_PATH>`, or clone `git@github.com:luodaoyi/repo-kit.git` to a temp path):

1. Do NOT overwrite our existing `README.md`, working `ci.yml`, or business code.
2. Run `node <REPO_KIT_PATH>/scripts/repo-kit.mjs adopt . --lang <go|rust|ts|python|zig|generic> --with-ratchet`.
3. Follow `<REPO_KIT_PATH>/skills/bootstrap/SKILL.md`:
   - Inspect the real codebase and create accurate `docs/subsystems/*.md` maps (Source of truth, Runtime paths, Invariants & test anchors, Verification commands; zero line-number anchors).
   - If `AGENTS.md` or `Makefile` already existed, merge the `repo-kit` pointers and `node scripts/checks/check-all.mjs` check target cleanly without removing existing project instructions.
   - Ensure our existing CI workflow requires `node scripts/checks/check-all.mjs` (or aggregates `repo-kit-guardrails.yml` into `ci-gate`).
4. Add 2–3 in-tree guard tests modeled after `<REPO_KIT_PATH>/guard-examples/` for our highest-risk invariants.
5. Run all existing project tests plus `node scripts/setup.mjs` and `node scripts/checks/check-all.mjs`, and report exact results.
```

---

## Ongoing Maintenance: AI Skills & Lessons Review

`repo-kit` ships two generic, framework-agnostic skills:

- [skills/bootstrap/SKILL.md](skills/bootstrap/SKILL.md): guides AI agents through greenfield initialization or brownfield adoption.
- [skills/lessons-review/SKILL.md](skills/lessons-review/SKILL.md): guides AI agents to audit recent commits since `<!-- reviewed-through: ... -->` in `LESSONS.md` and enforce the **3-strike graduation rule** (once a failure pattern happens 3 times, promote it into `docs/code-standards.md` + an in-tree guard test).

You can copy `skills/bootstrap` and `skills/lessons-review` into your global `~/.agents/skills/` directory so any project can trigger them.

### AI Prompt for Periodic `lessons-review`

```text
Read `skills/lessons-review/SKILL.md`, `LESSONS.md`, and `docs/code-standards.md`.
Inspect commits on `main` since the `reviewed-through` cursor in `LESSONS.md`.
Identify repeated fixes, reverts, or missing test invariants, update `LESSONS.md` with evidence, graduate any 3rd-occurrence pattern into `docs/code-standards.md` plus an in-tree guard test, advance the `reviewed-through` cursor, and run `node scripts/checks/check-all.mjs` plus the test suite.
```

---

## Reusable CI Workflow & Branch Protection

### Option A: Offline Vendored Checks (Default)

`init`, `adopt`, and `detach` copy `checks/*.mjs` into `scripts/checks/`, so your repository runs offline with zero external workflow dependencies.

### Option B: Remote Reusable Workflow

```yaml
jobs:
  guardrails:
    uses: luodaoyi/repo-kit/.github/workflows/reusable-guardrails.yml@<40-char-commit-sha>
    with:
      docs_dirs: docs
      require_ci_gate: true
      run_line_ratchet: true
```

### Standardized Branch Protection

Apply [.github/branch-protection.json](.github/branch-protection.json) (`ci-gate`, `strict: true`, `enforce_admins: true`) to `main` after CI is running:

```sh
node scripts/apply-branch-protection.mjs <owner>/<repo> --dry-run
node scripts/apply-branch-protection.mjs <owner>/<repo>
```

---

## CLI Reference (`scripts/repo-kit.mjs`)

```text
Usage: node scripts/repo-kit.mjs <init|adopt|detach> [directory]
  --lang <go|rust|ts|python|zig|generic>   Language preset (default: generic)
  --name <NAME>                            Project display name
  --base-sha <SHA>                         Initial LESSONS.md cursor SHA
  --date <YYYY-MM-DD>                      Initial LESSONS.md cursor date
  --with-ratchet                           Enable 600-line ratchet & snapshot legacy >600-line files
  --force                                  Overwrite existing managed files during adopt/detach
```

## Documentation & License

- [Adoption guide](docs/adoption.md) | [Code standards](docs/code-standards.md) | [Contributor policy](docs/contributors.md)
- [Subsystem maps](docs/subsystems/README.md) | [In-tree guard examples](guard-examples/README.md)
- [Repository instructions](AGENTS.md) | [Contributing](CONTRIBUTING.md) | [Recorded lessons](LESSONS.md)
- License: [MIT](LICENSE)
