REPO_ROOT := $(realpath $(dir $(lastword $(MAKEFILE_LIST))))
ifneq ($(realpath $(CURDIR)),$(REPO_ROOT))
$(error Run make from the repository root: $(REPO_ROOT))
endif

.DEFAULT_GOAL := check
.PHONY: setup build test check

setup:
	cargo fetch

build:
	cargo build --locked

test:
	cargo test --locked

check:
	node scripts/checks/check-all.mjs
	cargo fmt --check
	cargo clippy --locked --all-targets -- -D warnings
