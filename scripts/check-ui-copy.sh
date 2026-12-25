#!/usr/bin/env bash
# Fails if packages/ui was edited in this repo instead of in popshorts-ui.
# Needs full history (fetch-depth: 0).
set -euo pipefail
s=$(git log -1 --grep='^git-subtree-dir: packages/ui$' --format=%H)
[ -n "$s" ] || { echo "no subtree record for packages/ui"; exit 1; }
[ "$(git rev-parse HEAD:packages/ui)" = "$(git rev-parse "$s^{tree}")" ] || { echo "packages/ui was edited here; change it in popshorts-ui and pull"; exit 1; }
echo "packages/ui matches the last subtree sync"
