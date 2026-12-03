REPO_ROOT := $(realpath $(dir $(lastword $(MAKEFILE_LIST))))
ifneq ($(realpath $(CURDIR)),$(REPO_ROOT))
$(error Run make from the repository root: $(REPO_ROOT))
endif

.DEFAULT_GOAL := check
.PHONY: setup build test check

setup:
	zig version

build:
	zig build

test:
	zig build test

check:
	node scripts/checks/check-all.mjs
	zig fmt --check build.zig src
