import fs from "node:fs";
import { commentKey, collectAllRecords } from "./lib/comments.mjs";

const BASELINE_PATH = "comment-baseline.json";
const command = process.argv[2] ?? "check";

function countComments() {
  const counts = {};
  for (const record of collectAllRecords()) {
    if (record.protected) continue;
    const key = commentKey(record);
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return Object.fromEntries(
    Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)),
  );
}

function readBaseline() {
  if (!fs.existsSync(BASELINE_PATH)) {
    throw new Error(`Missing ${BASELINE_PATH}. Run "pnpm comments:baseline:init".`);
  }
  return JSON.parse(fs.readFileSync(BASELINE_PATH, "utf8"));
}

function writeBaseline(counts) {
  fs.writeFileSync(
    BASELINE_PATH,
    `${JSON.stringify(counts, null, 2)}\n`,
  );
}

const counts = countComments();

if (command === "init" || command === "update") {
  writeBaseline(counts);
  console.log(
    JSON.stringify(
      {
        command,
        baseline: BASELINE_PATH,
        comments: Object.values(counts).reduce(
          (total, value) => total + value,
          0,
        ),
        keys: Object.keys(counts).length,
      },
      null,
      2,
    ),
  );
  process.exit(0);
}

if (command !== "check") {
  console.error(`Unknown command: ${command}`);
  process.exit(1);
}

const baseline = readBaseline();
const added = [];

for (const [key, count] of Object.entries(counts)) {
  const allowed = baseline[key] ?? 0;
  if (count > allowed) {
    added.push({
      key,
      added: count - allowed,
      total: count,
      allowed,
    });
  }
}

const stale = Object.entries(baseline).filter(([key, allowed]) => {
  const count = counts[key] ?? 0;
  return count < allowed;
});

if (added.length > 0) {
  console.error(
    JSON.stringify(
      {
        ok: false,
        rule: "comments-are-banned",
        added: added.length,
        baselineFile: BASELINE_PATH,
        addedComments: added.slice(0, 50),
      },
      null,
      2,
    ),
  );
  process.exit(1);
}

console.log(
  JSON.stringify(
    {
      ok: true,
      rule: "comments-are-banned",
      comments: Object.values(counts).reduce(
        (total, value) => total + value,
        0,
      ),
      baseline_keys: Object.keys(baseline).length,
      stale_baseline_keys: stale.length,
    },
    null,
    2,
  ),
);