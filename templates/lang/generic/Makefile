REPO_ROOT := $(realpath $(dir $(lastword $(MAKEFILE_LIST))))
ifneq ($(realpath $(CURDIR)),$(REPO_ROOT))
$(error Run make from the repository root: $(REPO_ROOT))
endif

.DEFAULT_GOAL := check
.PHONY: setup build test check

setup:
	node --version

build:
	node --check scripts/checks/check-all.mjs

test:
	node --test scripts/checks/check-all.mjs

check:
	node scripts/checks/check-all.mjs
	node --check scripts/checks/check-all.mjs
