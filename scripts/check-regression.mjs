#!/usr/bin/env node
/**
 * check-regression.mjs — fail-on-critical-regression gate.
 *
 * Parses Playwright's JUnit XML output and exits NON-ZERO when any test tagged
 * `@critical` has failed. Non-critical failures do NOT trip this gate (they still
 * fail their own matrix leg) — the gate exists to give branch protection a single,
 * meaningful signal: "a critical test regressed, block the merge."
 *
 * Usage:  node scripts/check-regression.mjs [dir-or-file ...]
 *         (defaults to ./reports/junit)
 *
 * When run inside GitHub Actions it also appends a summary table to
 * $GITHUB_STEP_SUMMARY listing every critical regression and its source leg.
 *
 * Zero dependencies: a small, forgiving scanner over the JUnit `<testcase>`
 * elements — enough for the well-formed XML Playwright emits.
 */

import { readdirSync, readFileSync, statSync, appendFileSync } from "node:fs";
import { join, basename } from "node:path";

const CRITICAL_TAG = "@critical";

const inputs = process.argv.slice(2);
const targets = inputs.length ? inputs : ["reports/junit"];

/** Recursively collect every *.xml path under the given files/dirs. */
function collectXml(paths) {
  const out = [];
  for (const p of paths) {
    let st;
    try {
      st = statSync(p);
    } catch {
      console.warn(`⚠️  Path not found, skipping: ${p}`);
      continue;
    }
    if (st.isDirectory()) {
      for (const entry of readdirSync(p)) {
        out.push(...collectXml([join(p, entry)]));
      }
    } else if (p.endsWith(".xml")) {
      out.push(p);
    }
  }
  return out;
}

function decode(s) {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function attr(tag, name) {
  const m = tag.match(new RegExp(`${name}="([^"]*)"`));
  return m ? decode(m[1]) : "";
}

/** Parse one JUnit file into an array of testcase records. */
function parseCases(xml, source) {
  const cases = [];
  // Match both self-closing and block <testcase> elements.
  const re = /<testcase\b([^>]*?)(\/>|>([\s\S]*?)<\/testcase>)/g;
  let m;
  while ((m = re.exec(xml)) !== null) {
    const attrs = m[1];
    const body = m[3] ?? "";
    const name = attr(attrs, "name");
    const classname = attr(attrs, "classname");
    const failed = /<failure\b|<error\b/.test(body);
    const skipped = /<skipped\b/.test(body);
    cases.push({ name, classname, failed, skipped, source });
  }
  return cases;
}

const files = collectXml(targets);
if (files.length === 0) {
  console.warn(
    `⚠️  No JUnit XML found under: ${targets.join(", ")} — nothing to gate on.`,
  );
}

let total = 0;
let critical = 0;
const regressions = [];

for (const file of files) {
  const xml = readFileSync(file, "utf8");
  // Prefer an explicit leg name from artifact folders (junit-<browser>-<node>).
  const source = basename(file) === "results.xml" ? legFrom(file) : basename(file);
  for (const c of parseCases(xml, source)) {
    total++;
    const isCritical = c.name.includes(CRITICAL_TAG);
    if (isCritical) critical++;
    if (isCritical && c.failed) {
      regressions.push(c);
    }
  }
}

/** Derive a readable leg label from a downloaded-artifact path. */
function legFrom(file) {
  const parts = file.split("/");
  const dir = parts[parts.length - 2] ?? "";
  return dir || basename(file);
}

console.log(
  `Scanned ${files.length} report(s): ${total} test(s), ${critical} tagged ${CRITICAL_TAG}.`,
);

const lines = [];
lines.push("## 🚦 Critical-regression gate", "");
if (regressions.length === 0) {
  console.log(`✅ No ${CRITICAL_TAG} regressions. Gate passes.`);
  lines.push(
    `✅ **Passed** — no \`${CRITICAL_TAG}\` tests failed across ${files.length} report(s).`,
  );
} else {
  console.error(
    `❌ ${regressions.length} ${CRITICAL_TAG} regression(s) detected — blocking merge:`,
  );
  lines.push(
    `❌ **Failed** — ${regressions.length} \`${CRITICAL_TAG}\` regression(s) blocked the merge.`,
    "",
    "| Test | Leg |",
    "| --- | --- |",
  );
  for (const r of regressions) {
    console.error(`   • ${r.name}  [${r.source}]`);
    lines.push(`| ${r.name} | \`${r.source}\` |`);
  }
}

if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join("\n") + "\n");
}

process.exit(regressions.length > 0 ? 1 : 0);
