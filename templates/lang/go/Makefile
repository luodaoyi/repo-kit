REPO_ROOT := $(realpath $(dir $(lastword $(MAKEFILE_LIST))))
ifneq ($(realpath $(CURDIR)),$(REPO_ROOT))
$(error Run make from the repository root: $(REPO_ROOT))
endif

.DEFAULT_GOAL := check
.PHONY: setup build test check

setup:
	go mod download

build:
	go build ./...

test:
	go test ./...

check:
	node scripts/checks/check-all.mjs
	go vet ./...
