.PHONY: setup check test

setup:
	node scripts/setup.mjs

check:
	node checks/check-all.mjs

test:
	node --test checks/*.test.mjs scripts/*.test.mjs guard-examples/ts/guards.test.mjs
