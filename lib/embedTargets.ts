const GOOGLE_HOST = /^(?:www\.)?google\.[a-z]{2,}(?:\.[a-z]{2,})?$/i;
const YOUTUBE_HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com"]);
const VIDEO_ID = /^[\w-]{6,}$/;

function youtubeEmbed(id: string, start: string | null): string {
  const mapped = new URL(`https://www.youtube.com/embed/${id}`);
  if (start && /^\d+$/.test(start)) mapped.searchParams.set("start", start);
  return mapped.href;
}

export function resolveEmbedSrc(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return raw;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return raw;

  const host = url.hostname.toLowerCase();

  if (GOOGLE_HOST.test(host)) {
    if (url.pathname === "/" || url.pathname === "/webhp") {
      return "https://www.google.com/search?igu=1";
    }
    if (url.pathname === "/search") {
      const mapped = new URL("https://www.google.com/search");
      url.searchParams.forEach((value, key) => {
        if (key !== "igu") mapped.searchParams.append(key, value);
      });
      mapped.searchParams.set("igu", "1");
      return mapped.href;
    }
    return raw;
  }

  if (host === "youtu.be") {
    const id = url.pathname.slice(1).split("/")[0] ?? "";
    if (!VIDEO_ID.test(id)) return raw;
    return youtubeEmbed(id, url.searchParams.get("t"));
  }

  if (YOUTUBE_HOSTS.has(host)) {
    if (url.pathname === "/watch") {
      const id = url.searchParams.get("v") ?? "";
      if (!VIDEO_ID.test(id)) return raw;
      return youtubeEmbed(
        id,
        url.searchParams.get("t") ?? url.searchParams.get("start"),
      );
    }
    const short = /^\/(?:shorts|live)\/([\w-]+)/.exec(url.pathname);
    if (short) return youtubeEmbed(short[1], url.searchParams.get("t"));
    return raw;
  }

  return raw;
}
