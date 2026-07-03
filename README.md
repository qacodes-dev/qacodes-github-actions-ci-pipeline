# GitHub Actions CI Pipeline for Test Automation

[![CI](https://github.com/qacodes-dev/qacodes-github-actions-ci-pipeline/actions/workflows/ci.yml/badge.svg)](https://github.com/qacodes-dev/qacodes-github-actions-ci-pipeline/actions/workflows/ci.yml)
[![Nightly](https://github.com/qacodes-dev/qacodes-github-actions-ci-pipeline/actions/workflows/nightly.yml/badge.svg)](https://github.com/qacodes-dev/qacodes-github-actions-ci-pipeline/actions/workflows/nightly.yml)

A **production-style GitHub Actions CI pipeline** for a test-automation suite. The
**workflows are the product**: a matrix that fans out across browsers and Node
versions, dependency + browser-binary caching, per-test flaky retries, a
fail-on-regression gate that blocks merges when a `@critical` test breaks,
HTML + JUnit reports published as artifacts and check summaries, a nightly
scheduled run, and shared logic factored into a **reusable workflow**.

A tiny but real **Playwright** suite against [Sauce Demo](https://www.saucedemo.com)
ships alongside so the pipeline has something genuine to run and can go green.

> 📚 Part of the qa.codes project samples —
> **<https://qa.codes/practice/project-samples/github-actions-ci-pipeline>**

---

## Overview

```
Trigger  →  Reusable Workflow  →  Matrix Jobs  →  Artifacts  →  Gate
```

| Layer | File | Responsibility |
| --- | --- | --- |
| **Triggers** | `ci.yml`, `nightly.yml` | push / pull_request / schedule / workflow_dispatch — thin callers |
| **Reusable workflow** | `test-suite.yml` | `workflow_call`: matrix, caching, retry, reporting — shared, versioned logic |
| **Matrix jobs** | (within `test-suite.yml`) | one job per `{browser × node}`, `fail-fast: false` |
| **Gate** | `gate.yml` | `workflow_call`: aggregates JUnit, fails on `@critical` regression — the required check |

`ci.yml` and `nightly.yml` both call `test-suite.yml` (the matrix) then `gate.yml`
(the merge gate). Because the gate is a single aggregating check, branch
protection stays simple: require **one** status check, not six matrix legs.

## Prerequisites

- **Node.js 18+** locally (mirrors the CI matrix).
- **npm** (the pipeline uses `npm ci` + `actions/setup-node` caching).
- Repository **admin access** to add secrets and configure branch protection.
- Optional: **`act`** + Docker to dry-run workflows locally.
- Optional: the **GitHub CLI (`gh`)** authenticated for manual dispatch and artifact download.

## Install

```bash
git clone https://github.com/qacodes-dev/qacodes-github-actions-ci-pipeline.git
cd qacodes-github-actions-ci-pipeline

npm install                          # dependencies
npx playwright install --with-deps   # browser binaries (chromium/firefox/webkit)

cp .env.example .env                 # local config (defaults target public Sauce Demo)
npm test                             # run the suite the way CI does
```

To reuse the pipeline in **your own** repo:

1. Copy `.github/workflows/` (`ci.yml`, `nightly.yml`, `test-suite.yml`, `gate.yml`).
2. Copy `scripts/` (`seed-data.sh`, `wait-for-app.sh`, `check-regression.mjs`).
3. Adjust the matrix inputs in `test-suite.yml` to the browsers/Node versions you support.
4. Add repository secrets: `BASE_URL`, `TEST_USER`, `TEST_PASSWORD`, `API_TOKEN`
   (Settings → Secrets and variables → Actions). All are optional here — the
   defaults target public Sauce Demo so the pipeline is green without them.
5. Confirm the `test` npm script exists and set a concurrency group name.
6. Push a branch, open a PR, and confirm the report artifacts upload.
7. In Settings → Branches, mark the **`gate`** job as a **required status check**.

## Run commands

| Label | Command | What it does |
| --- | --- | --- |
| Dry-run locally with `act` | `act pull_request -W .github/workflows/ci.yml` | Runs CI in a local Docker container to catch YAML/step errors before pushing |
| Trigger the pipeline manually | `gh workflow run ci.yml --ref my-branch` | Dispatches the `workflow_dispatch` trigger without a new commit |
| Watch the latest run | `gh run watch` | Streams live status of the most recent run |
| Run the suite the way CI does | `npm test` | The exact command the matrix job invokes |
| Run a single matrix combo | `BROWSER=chromium npm test` | Mirrors one leg so you can debug a browser-specific failure |
| Download report artifacts | `gh run download <run-id> -n html-report-chromium-20` | Pulls an uploaded HTML report for local inspection |
| Re-run only failed jobs | `gh run rerun <run-id> --failed` | Retries just the failed matrix legs |

Local helpers: `npm run test:report` opens the last HTML report;
`npm run check:regression` runs the gate over `reports/junit`.

## Environment / secrets

Documented in [`.env.example`](.env.example). **No real secrets are committed.**
In CI, secrets cross the `workflow_call` boundary via **`secrets: inherit`** and
are referenced as `${{ secrets.NAME }}` in the reusable workflow.

| Variable | Required | Description | Example |
| --- | --- | --- | --- |
| `BASE_URL` | yes | Root URL under test | `https://www.saucedemo.com` |
| `TEST_USER` | yes | Seeded test-account username | `standard_user` |
| `TEST_PASSWORD` | yes (secret) | Test-account password | `•••••••• (secret)` |
| `API_TOKEN` | yes (secret) | Seed/reset API token, least-privilege, scoped to the test tenant | `•••••••• (secret)` |
| `BROWSER` | no | Matrix-injected browser for the current leg | `chromium` |
| `RETRIES` | no | Per-test retry count for flaky specs in CI | `2` |

> Sauce Demo has no real seed/reset API. `scripts/seed-data.sh` + `API_TOKEN`
> demonstrate the **pattern** (idempotent, API-based, namespaced) and are
> **no-op-safe** against the public demo — present and documented, but harmless
> without a private backend.

## Folder structure

```
.github/workflows/ci.yml           # Caller for push + pull_request → test-suite + gate
.github/workflows/nightly.yml      # Scheduled (cron) caller — full matrix nightly + manual dispatch
.github/workflows/test-suite.yml   # Reusable workflow: matrix, caching, retry, reporting
.github/workflows/gate.yml         # Reusable workflow: aggregates results, fails on @critical regression
scripts/seed-data.sh               # Idempotent, API-based, namespaced test-data seeding (no-op-safe)
scripts/wait-for-app.sh            # Polls BASE_URL until healthy (no cold-start failures)
scripts/check-regression.mjs       # Parses JUnit; exits non-zero on any @critical failure
tests/                             # Minimal Playwright specs (Sauce Demo); login is @critical
reports/                           # HTML + JUnit output; uploaded as CI artifacts
playwright.config.ts               # Reporters (HTML + JUnit + github), retries, trace-on-failure
package.json                       # The `test` script CI calls + reporter config
README.md  .env.example  .gitignore  LICENSE
```

## Reporting

- **HTML report** → `reports/html`, uploaded on **every** run (`if: always()`) as
  `html-report-<browser>-<node>` with a short `retention-days` — available for
  passing *and* failing runs.
- **JUnit XML** → `reports/junit/results.xml`, uploaded as `junit-<browser>-<node>`;
  the built-in `github` reporter also surfaces failures as **check annotations** on the PR.
- **Job summary** → each matrix leg appends a pass/fail table to `$GITHUB_STEP_SUMMARY`,
  readable without opening an artifact.
- **Traces + screenshots on failure only** (`trace: on-first-retry`,
  `screenshot: only-on-failure`) keep artifacts small yet debuggable.
- The **gate job's summary** lists any `@critical` regressions that blocked the
  merge, with the failing leg.

## CI patterns baked in

- **Reusable workflow** (`workflow_call`) so every repo consumes one versioned pipeline.
- **Concurrency group + `cancel-in-progress`** aborts superseded PR runs.
- **`fail-fast: false`** so one browser's failure never hides the others.
- **Caching** — `setup-node` caches npm; `actions/cache` restores browser binaries
  keyed on Playwright version + browser.
- **Per-test retries** (`RETRIES`) for genuine flakes — not job-level reruns that mask real bugs.
- **Single aggregating gate** as the required check, not one-per-leg.
- **Pinned action versions** (`@v4`) updated deliberately.
- **Nightly full-matrix build** catches dependency/environment drift early.

## License

[MIT](LICENSE) — © qa.codes.
