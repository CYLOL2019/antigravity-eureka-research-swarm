#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
command -v node >/dev/null 2>&1 || { echo "ERROR: Node.js (>= 20) is required." >&2; exit 1; }

exec node "$REPO_ROOT/uninstall.mjs" "$@"
