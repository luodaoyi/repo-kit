REPO_ROOT := $(realpath $(dir $(lastword $(MAKEFILE_LIST))))
ifneq ($(realpath $(CURDIR)),$(REPO_ROOT))
$(error Run make from the repository root: $(REPO_ROOT))
endif

.DEFAULT_GOAL := check
.PHONY: setup build test check

setup:
	python --version

build:
	python -m compileall -q src tests

test:
	python -m unittest discover -s tests

check:
	node scripts/checks/check-all.mjs
	python -m compileall -q src tests
