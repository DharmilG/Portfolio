import fs from "node:fs";
import path from "node:path";
import { collectAllRecords, summarize } from "./lib/comments.mjs";

function csvEscape(value) {
  const text = String(value ?? "");
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

const outIndex = process.argv.indexOf("--out");
const outputBase =
  outIndex >= 0 && process.argv[outIndex + 1]
    ? process.argv[outIndex + 1]
    : ".comment-audit";

const records = collectAllRecords();
const summary = summarize(records);

const jsonPath = `${outputBase}.json`;
const csvPath = `${outputBase}.csv`;

fs.writeFileSync(jsonPath, `${JSON.stringify(records, null, 2)}\n`);

const header = [
  "file",
  "startLine",
  "endLine",
  "type",
  "protected",
  "standalone",
  "text",
];
const rows = records.map((record) =>
  [
    record.file,
    record.startLine + 1,
    record.endLine + 1,
    record.type,
    record.protected,
    record.standalone,
    record.text.replace(/\r?\n/g, "\\n"),
  ]
    .map(csvEscape)
    .join(","),
);
fs.writeFileSync(csvPath, `${[header.join(","), ...rows].join("\n")}\n`);

console.log(
  JSON.stringify(
    {
      files: summary.length,
      comments: records.length,
      protected: records.filter((record) => record.protected).length,
      line: records.filter((record) => record.type === "line").length,
      block: records.filter((record) => record.type === "block").length,
      top: summary.slice(0, 15),
      jsonPath: path.resolve(jsonPath),
      csvPath: path.resolve(csvPath),
    },
    null,
    2,
  ),
);