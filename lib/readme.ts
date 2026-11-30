
const MAX_DESCRIPTION = 280;

export function readmeDescription(markdown: string): string {
  const lines = markdown.split("\n");
  const paragraph: string[] = [];
  let inFence = false;

  for (const raw of lines) {
    const line = raw.trim();
    if (line.startsWith("```") || line.startsWith("~~~")) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    if (!line) {
      if (paragraph.length > 0) break;
      continue;
    }
    if (line.startsWith("#")) continue;    if (line.startsWith("<")) continue;    if (line.startsWith("![")) continue;    if (line.startsWith("[![")) continue;    if (/^[-*+]\s/.test(line)) continue;    if (/^\d+\.\s/.test(line)) continue;    if (line.startsWith("|")) continue;    if (/^={3,}$/.test(line)) continue;    paragraph.push(line);
  }

  const text = paragraph.join(" ").replace(/\s+/g, " ").trim();
  if (text.length <= MAX_DESCRIPTION) return text;
  return `${text.slice(0, MAX_DESCRIPTION - 1).trimEnd()}…`;
}
