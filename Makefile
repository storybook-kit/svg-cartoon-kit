# The same checks CI runs (.github/workflows/ci.yml), so a green local run predicts a green CI run.
.PHONY: verify syntax test

verify: syntax test

syntax:
	for f in $$(git ls-files '*.mjs'); do node --check "$$f" || exit 1; done

test:
	node --test test/*.test.mjs
