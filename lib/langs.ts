
const LANG_BY_EXT: Record<string, string> = {
  ts: "ts",
  tsx: "tsx",
  js: "js",
  jsx: "jsx",
  mjs: "js",
  cjs: "js",
  json: "json",
  md: "md",
  css: "css",
  scss: "scss",
  html: "html",
  yml: "yml",
  yaml: "yml",
  py: "py",
  sh: "sh",
  bash: "sh",
  zsh: "sh",
  sql: "sql",
  env: "dotenv",
};

const LABEL_BY_LANG: Record<string, string> = {
  ts: "TypeScript",
  tsx: "TypeScript React",
  js: "JavaScript",
  jsx: "JavaScript React",
  json: "JSON",
  md: "Markdown",
  css: "CSS",
  scss: "SCSS",
  html: "HTML",
  yml: "YAML",
  py: "Python",
  sh: "Shell Script",
  sql: "SQL",
  dotenv: "Dotenv",
  text: "Plain Text",
};

export function langFor(path: string): string {
  const name = path.split("/").pop() ?? "";
  if (name.startsWith(".env")) return "dotenv";
  const dot = name.lastIndexOf(".");
  if (dot < 1) return "text";
  return LANG_BY_EXT[name.slice(dot + 1).toLowerCase()] ?? "text";
}

export function langLabelFor(path: string): string {
  return LABEL_BY_LANG[langFor(path)] ?? "Plain Text";
}

export function isMarkdownPath(path: string): boolean {
  const name = path.split("/").pop() ?? "";
  const dot = name.lastIndexOf(".");
  if (dot < 1) return false;
  const ext = name.slice(dot + 1).toLowerCase();
  return ext === "md" || ext === "mdx";
}
