import { execSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const TS_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs"]);
const TEXT_EXTENSIONS = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".css",
  ".scss",
  ".sql",
]);

const PROTECTED_MARKERS = [
  "eslint-disable",
  "@ts-expect-error",
  "@ts-ignore",
  "prettier-ignore",
  "@license",
  "copyright",
  "licensed under",
];

export function listCodeFiles() {
  const output = execSync("git ls-files", {
    encoding: "utf8",
    maxBuffer: 20 * 1024 * 1024,
  });
  return output
    .split(/\r?\n/)
    .filter(Boolean)
    .filter((file) => TEXT_EXTENSIONS.has(path.extname(file).toLowerCase()));
}

function normalizeWhitespace(value) {
  return value.replace(/\s+/g, " ").trim();
}

export function commentKey(record) {
  return `${record.file}#${crypto
    .createHash("sha1")
    .update(normalizeWhitespace(record.text))
    .digest("hex")}`;
}

export function isProtectedComment(text) {
  const lowered = text.toLowerCase();
  return PROTECTED_MARKERS.some((marker) => lowered.includes(marker));
}

function collectTsComments(text, fileName) {
  const extension = path.extname(fileName).toLowerCase();
  const languageVariant =
    extension === ".tsx" || extension === ".jsx"
      ? ts.LanguageVariant.JSX
      : ts.LanguageVariant.Standard;
  const sourceFile = ts.createSourceFile(
    fileName,
    text,
    ts.ScriptTarget.Latest,
    true,
    languageVariant,
  );

  const ranges = new Map();
  const addRange = (range) => {
    const key = `${range.pos}:${range.end}:${range.kind}`;
    ranges.set(key, range);
  };

  const visit = (node) => {
    for (const range of ts.getLeadingCommentRanges(text, node.getFullStart()) ??
      []) {
      addRange(range);
    }
    for (const range of ts.getTrailingCommentRanges(text, node.getEnd()) ??
      []) {
      addRange(range);
    }
    for (const child of node.getChildren(sourceFile)) visit(child);
  };

  visit(sourceFile);

  return [...ranges.values()]
    .sort((a, b) => a.pos - b.pos)
    .map((range) => ({
      start: range.pos,
      end: range.end,
      kind:
        range.kind === ts.SyntaxKind.SingleLineCommentTrivia
          ? "line"
          : "block",
    }));
}

function collectTextStyleComments(text, style) {
  const comments = [];
  const length = text.length;
  let index = 0;

  while (index < length) {
    const char = text[index];
    const next = text[index + 1];

    if (char === "/" && next === "/" && style !== "sql") {
      const start = index;
      index += 2;
      while (index < length && text[index] !== "\n" && text[index] !== "\r") {
        index += 1;
      }
      comments.push({ start, end: index, kind: "line" });
      continue;
    }

    if (char === "-" && next === "-" && style === "sql") {
      const start = index;
      index += 2;
      while (index < length && text[index] !== "\n" && text[index] !== "\r") {
        index += 1;
      }
      comments.push({ start, end: index, kind: "line" });
      continue;
    }

    if (char === "/" && next === "*") {
      const start = index;
      index += 2;
      while (
        index < length &&
        !(text[index] === "*" && text[index + 1] === "/")
      ) {
        index += 1;
      }
      index = index >= length ? length : index + 2;
      comments.push({ start, end: index, kind: "block" });
      continue;
    }

    if (char === "'" || char === '"') {
      index += 1;
      while (index < length) {
        if (text[index] === "\\") {
          index += 2;
          continue;
        }
        if (text[index] === char) {
          index += 1;
          break;
        }
        index += 1;
      }
      continue;
    }

    index += 1;
  }

  return comments;
}

function splitText(text) {
  const newline = text.includes("\r\n") ? "\r\n" : "\n";
  const lines = text.split(/\r?\n/);
  const lineStarts = [];
  let offset = 0;
  for (const line of lines) {
    lineStarts.push(offset);
    offset += line.length + newline.length;
  }
  return { lines, lineStarts, newline };
}

function locate(position, lineStarts) {
  let low = 0;
  let high = lineStarts.length - 1;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (lineStarts[mid] <= position) low = mid;
    else high = mid - 1;
  }
  return { line: low, column: position - lineStarts[low] };
}

export function readRecords(file) {
  const text = fs.readFileSync(file, "utf8");
  const extension = path.extname(file).toLowerCase();
  const rawComments = TS_EXTENSIONS.has(extension)
    ? collectTsComments(text, file)
    : collectTextStyleComments(text, extension === ".sql" ? "sql" : "css");

  const { lines, lineStarts } = splitText(text);

  return rawComments.map((comment) => {
    const startLoc = locate(comment.start, lineStarts);
    const endLoc = locate(comment.end, lineStarts);
    const before = lines[startLoc.line].slice(0, startLoc.column).trim();
    const after = lines[endLoc.line].slice(endLoc.column).trim();
    return {
      file,
      start: comment.start,
      end: comment.end,
      startLine: startLoc.line,
      startColumn: startLoc.column,
      endLine: endLoc.line,
      endColumn: endLoc.column,
      type: comment.kind,
      text: text.slice(comment.start, comment.end),
      protected: isProtectedComment(
        text.slice(comment.start, comment.end),
      ),
      standalone: before.length === 0 && after.length === 0,
    };
  });
}

export function stripComments(file) {
  const original = fs.readFileSync(file, "utf8");
  const comments = readRecords(file).filter((comment) => !comment.protected);
  if (comments.length === 0) {
    return { changed: false, text: original, removed: 0 };
  }

  const { lines, newline } = splitText(original);
  const cutsByLine = Array.from({ length: lines.length }, () => []);

  for (const comment of comments) {
    for (let line = comment.startLine; line <= comment.endLine; line += 1) {
      if (line < 0 || line >= lines.length) continue;
      const from = line === comment.startLine ? comment.startColumn : 0;
      const to = line === comment.endLine ? comment.endColumn : lines[line].length;
      cutsByLine[line].push({ from, to });
    }
  }

  const outputLines = [];
  for (let line = 0; line < lines.length; line += 1) {
    let value = lines[line];
    const cuts = cutsByLine[line]
      .slice()
      .sort((a, b) => b.from - a.from);
    for (const cut of cuts) {
      value = value.slice(0, cut.from) + value.slice(cut.to);
    }
    if (cuts.length > 0 && value.trim().length === 0) continue;
    outputLines.push(value);
  }

  const text = outputLines.join(newline);
  if (text === original) {
    return { changed: false, text: original, removed: 0 };
  }

  fs.writeFileSync(file, text);
  return { changed: true, text, removed: comments.length };
}

export function summarize(records) {
  const byFile = new Map();
  for (const record of records) {
    const entry = byFile.get(record.file) ?? {
      file: record.file,
      total: 0,
      protected: 0,
      line: 0,
      block: 0,
    };
    entry.total += 1;
    if (record.protected) entry.protected += 1;
    if (record.type === "line") entry.line += 1;
    else entry.block += 1;
    byFile.set(record.file, entry);
  }
  return [...byFile.values()].sort((a, b) => b.total - a.total);
}

export function collectAllRecords() {
  return listCodeFiles().flatMap((file) => readRecords(file));
}