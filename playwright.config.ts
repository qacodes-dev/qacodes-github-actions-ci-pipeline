import { defineConfig, devices } from "@playwright/test";

/**
 * Playwright configuration for the CI-pipeline demo suite.
 *
 * Reporters, retries, and trace/screenshot capture are tuned for CI:
 *   - HTML report  -> reports/html   (uploaded as an artifact, if: always())
 *   - JUnit XML    -> reports/junit  (feeds the regression gate + PR annotations)
 *   - github       -> inline check annotations on the PR (CI only, built-in)
 *
 * The BROWSER env var (injected per matrix leg) narrows execution to a single
 * project so `BROWSER=chromium npm test` mirrors one leg of the CI matrix.
 */

const isCI = !!process.env.CI;

const allProjects = [
  { name: "chromium", use: { ...devices["Desktop Chrome"] } },
  { name: "firefox", use: { ...devices["Desktop Firefox"] } },
  { name: "webkit", use: { ...devices["Desktop Safari"] } },
];

const selected = process.env.BROWSER;
const projects = selected
  ? allProjects.filter((p) => p.name === selected)
  : allProjects;

if (selected && projects.length === 0) {
  throw new Error(
    `BROWSER="${selected}" does not match a configured project (chromium | firefox | webkit).`,
  );
}

export default defineConfig({
  testDir: "./tests",
  // Fail the build if test.only is committed by accident.
  forbidOnly: isCI,
  // Retry flaky specs at the TEST level in CI so intermittent blips don't fail
  // the leg — but never in local runs, where a flake should be visible.
  retries: isCI ? Number(process.env.RETRIES ?? 2) : 0,
  // Deterministic, single-worker execution keeps the demo report easy to read.
  workers: isCI ? 1 : undefined,
  reporter: [
    ["list"],
    ["html", { outputFolder: "reports/html", open: "never" }],
    ["junit", { outputFile: "reports/junit/results.xml" }],
    ...(isCI ? [["github"] as const] : []),
  ],
  use: {
    baseURL: process.env.BASE_URL ?? "https://www.saucedemo.com",
    // Keep artifacts small and debuggable: capture only on failure/retry.
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "off",
  },
  projects,
});
