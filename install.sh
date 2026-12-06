#!/usr/bin/env bash
set -euo pipefail

# Install Eureka Research Swarm v2.0.0 across detected CLIs/IDEs globally
# or scoped to a single workspace (--workspace <path>).

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
command -v node >/dev/null 2>&1 || { echo "ERROR: Node.js (>= 20) is required." >&2; exit 1; }

exec node "$REPO_ROOT/install.mjs" "$@"
