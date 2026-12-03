# Native guard adapters

These optional tests run the same vendored repository check from each language's
test runner. Copy the relevant adapter into your project's test suite after
initialization or adoption. The repository root must be the working directory;
the adapters deliberately fail if the scanner is missing or cannot run.
They require Node.js 22 or newer and no npm dependencies.

- Go: add guards_test.go to a test package and match its package declaration.
- Rust: include guard_tests.rs in the crate's test modules or integration tests.
- TypeScript: run guards.test.mjs with `node --test` from the root.
- Python: include test_guards.py in unittest discovery from the root.
- Zig 0.16.0: include guards_test.zig in the build's test step.

The shared scanner enforces the 600-line limit, any configured legacy ratchet,
CJK detection, conflict-marker checks, and full SHA pins for workflow actions.
Keeping the policy in one scanner prevents different native adapters from
drifting into different definitions of the same rule.

The kit authoring tests use `node --test scripts/repo-kit.test.mjs`.
Do not run an adapter directly in this kit checkout: the vendored scanner and
rendered configuration exist only after initialization, adoption, or detachment.
