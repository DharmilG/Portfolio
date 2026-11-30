import { listCodeFiles, stripComments } from "./lib/comments.mjs";

const args = process.argv.slice(2);
const all = args.includes("--all");
const files = all
  ? listCodeFiles()
  : args.filter((arg) => !arg.startsWith("-"));

if (files.length === 0) {
  console.error("No files provided. Use --all or pass exact file paths.");
  process.exit(1);
}

const changes = [];
for (const file of files) {
  const result = stripComments(file);
  if (result.changed) {
    changes.push({ file, removed: result.removed });
  }
}

console.log(
  JSON.stringify(
    {
      changedFiles: changes.length,
      removedComments: changes.reduce(
        (total, change) => total + change.removed,
        0,
      ),
      changes,
    },
    null,
    2,
  ),
);