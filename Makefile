# The same checks CI runs (.github/workflows/ci.yml), so a green local run predicts a green CI run.
.PHONY: verify syntax test consumer

verify: syntax test consumer

syntax:
	for f in $$(git ls-files '*.mjs'); do node --check "$$f" || exit 1; done

test:
	node --test test/*.test.mjs

# Installs the packed kit into a scratch project (needs the npm registry) and renders a scene there.
consumer:
	sh test/consumer.sh
