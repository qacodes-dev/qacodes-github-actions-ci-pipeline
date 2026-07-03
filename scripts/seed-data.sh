#!/usr/bin/env bash
#
# seed-data.sh — prepare a known-good test-data state before the suite runs.
#
# This demonstrates the real-world PATTERN for API-based seeding:
#   - idempotent: reset + recreate, so retries and re-runs never collide
#   - API-driven: hits the app API with a least-privilege API_TOKEN instead of
#     driving the UI (fast + deterministic)
#   - namespaced: each matrix leg seeds under a unique prefix so parallel jobs
#     never share records
#
# Sauce Demo is a public read-only demo with no seed/reset API, so this script is
# intentionally NO-OP-SAFE: with no API_TOKEN it logs the plan and exits 0. Point
# SEED_API_URL + API_TOKEN at a real backend to make it live.
#
# Env:
#   BASE_URL       target environment root      (default: https://www.saucedemo.com)
#   API_TOKEN      least-privilege seed token   (optional; no-op if unset)
#   SEED_API_URL   seed/reset endpoint          (optional; defaults to BASE_URL/api/seed)
#   SEED_PREFIX    namespace for this leg       (default: local)

set -euo pipefail

BASE_URL="${BASE_URL:-https://www.saucedemo.com}"
SEED_API_URL="${SEED_API_URL:-${BASE_URL%/}/api/seed}"
# Namespace by run id + browser so parallel matrix legs never touch each other.
SEED_PREFIX="${SEED_PREFIX:-${GITHUB_RUN_ID:-local}-${BROWSER:-all}}"

echo "🌱 Seeding test data (prefix: ${SEED_PREFIX})"

if [[ -z "${API_TOKEN:-}" ]]; then
  echo "ℹ️  No API_TOKEN set — Sauce Demo has no seed API; skipping (no-op)."
  echo "    In a real project this step would reset + recreate namespaced data."
  exit 0
fi

echo "→ POST ${SEED_API_URL} (idempotent reset + recreate)"
status="$(curl -s -o /dev/null -w '%{http_code}' \
  --max-time 30 \
  -X POST "${SEED_API_URL}" \
  -H "Authorization: Bearer ${API_TOKEN}" \
  -H "Content-Type: application/json" \
  -d "{\"reset\":true,\"prefix\":\"${SEED_PREFIX}\"}" || echo 000)"

if [[ "${status}" =~ ^2 ]]; then
  echo "✅ Seed complete (HTTP ${status})."
  exit 0
fi

echo "❌ Seed request failed (HTTP ${status})." >&2
exit 1
