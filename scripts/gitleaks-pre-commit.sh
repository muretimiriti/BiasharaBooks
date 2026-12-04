#!/usr/bin/env bash
# Pre-commit secret scan. Uses the official gitleaks Docker image so nobody
# needs the binary installed locally — Docker is already a project dependency.
set -euo pipefail

REPO_ROOT="$(git rev-parse --show-toplevel)"

if ! command -v docker >/dev/null 2>&1; then
  echo "gitleaks pre-commit: docker not found, skipping secret scan (install docker or gitleaks locally)" >&2
  exit 0
fi

docker run --rm -v "${REPO_ROOT}:/repo" -w /repo \
  zricethezav/gitleaks:latest protect \
  --staged --redact --config /repo/.gitleaks.toml -v
