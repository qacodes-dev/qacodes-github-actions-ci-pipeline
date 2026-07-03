#!/usr/bin/env bash
#
# wait-for-app.sh — poll BASE_URL until it responds, so the suite never starts
# against a cold service and fails on transient connection errors.
#
# Never hard-sleeps a fixed duration: it polls and exits as soon as the app is
# reachable (or fails loudly after a timeout).
#
# Env:
#   BASE_URL   URL to poll                (default: https://www.saucedemo.com)
#   TIMEOUT    max seconds to wait        (default: 60)
#   INTERVAL   seconds between attempts   (default: 3)

set -euo pipefail

BASE_URL="${BASE_URL:-https://www.saucedemo.com}"
TIMEOUT="${TIMEOUT:-60}"
INTERVAL="${INTERVAL:-3}"

echo "⏳ Waiting for ${BASE_URL} (timeout ${TIMEOUT}s)…"

deadline=$((SECONDS + TIMEOUT))
attempt=0

while (( SECONDS < deadline )); do
  attempt=$((attempt + 1))
  code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "${BASE_URL}" || echo 000)"
  if [[ "${code}" =~ ^(200|201|202|204|301|302|401|403)$ ]]; then
    echo "✅ ${BASE_URL} is reachable (HTTP ${code}) after ${attempt} attempt(s)."
    exit 0
  fi
  echo "   attempt ${attempt}: HTTP ${code} — retrying in ${INTERVAL}s"
  sleep "${INTERVAL}"
done

echo "❌ ${BASE_URL} did not become reachable within ${TIMEOUT}s." >&2
exit 1
