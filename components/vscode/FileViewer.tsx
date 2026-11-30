"use client";

import dynamic from "next/dynamic";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  type HighlightRequest,
  type HighlightResponse,
  type WorkerTokenStyle,
  type WorkerTokens,
} from "@/lib/shiki-types";
import { isMarkdownPath, langFor } from "@/lib/langs";
import { useStore } from "@/lib/store";

const MarkdownPreview = dynamic(() => import("./MarkdownPreview"), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-0 min-w-0 flex-1 items-center justify-center bg-vscode-editor text-xs text-vscode-dim">
      Loading preview…
    </div>
  ),
});

const repoBlobCache = new Map<string, string>();

const tokenCache = new Map<string, WorkerTokens>();

let requestId = 0;

function hashContent(content: string): string {
  let hash = 2166136261;
  for (let i = 0; i < content.length; i++) {
    hash ^= content.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

type RepoBlob = {
  path: string;
  content?: string;
  error?: string;
};

function tokenStyle(style: WorkerTokenStyle): CSSProperties {
  return style as CSSProperties;
}

function markSegments(
  text: string,
  term: string,
): { text: string; hit: boolean }[] {
  if (!term) return [{ text, hit: false }];
  const lower = text.toLowerCase();
  const needle = term.toLowerCase();
  const out: { text: string; hit: boolean }[] = [];
  let at = 0;
  for (;;) {
    const found = lower.indexOf(needle, at);
    if (found === -1) break;
    if (found > at) out.push({ text: text.slice(at, found), hit: false });
    out.push({ text: text.slice(found, found + needle.length), hit: true });
    at = found + needle.length;
  }
  if (at < text.length) out.push({ text: text.slice(at), hit: false });
  return out.length > 0 ? out : [{ text, hit: false }];
}

export default function FileViewer() {
  const tabs = useStore((s) => s.tabs);
  const activeTabId = useStore((s) => s.activeTabId);
  const edits = useStore((s) => s.edits);
  const tmpFs = useStore((s) => s.tmpFs);
  const drafts = useStore((s) => s.drafts);
  const setDraft = useStore((s) => s.setDraft);
  const saveDraft = useStore((s) => s.saveDraft);
  const caret = useStore((s) => s.caret);
  const setCaret = useStore((s) => s.setCaret);
  const searchQuery = useStore((s) => s.searchQuery);
  const mode = useStore((s) => s.mode);

  const [tokens, setTokens] = useState<WorkerTokens | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const latestRequest = useRef(0);
  const pendingKey = useRef("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (typeof Worker === "undefined") return;
    try {
      const worker = new Worker(
        new URL("../../workers/shiki.worker.ts", import.meta.url),
        { type: "module" },
      );
      workerRef.current = worker;
      worker.onmessage = (event: MessageEvent<HighlightResponse>) => {
        const data = event.data;
        if (data.id !== latestRequest.current) return;
        if (!data.ok) {
          setTokens(null);
          return;
        }
        const result: WorkerTokens = { fg: data.fg, lines: data.lines };
        tokenCache.set(pendingKey.current, result);
        setTokens(result);
      };
      return () => {
        worker.terminate();
        workerRef.current = null;
      };
    } catch {
      return;
    }
  }, []);

  const tab = tabs.find((t) => t.id === activeTabId);
  const path = tab?.kind === "code" ? tab.path : null;
  const sha = tab?.kind === "code" ? tab.sha : null;
  const mdViewMode = useStore((s) =>
    path ? (s.mdViewMode[path] ?? "preview") : "preview",
  );
  const previewing =
    path !== null && isMarkdownPath(path) && mdViewMode === "preview";
  const [loaded, setLoaded] = useState<RepoBlob | null>(null);

  useEffect(() => {
    setCaret(0, 0);
  }, [path, setCaret]);

  useEffect(() => {
    if (!path || !path.startsWith("Projects/") || !sha) {
      setLoaded(null);
      return;
    }
    const hit = repoBlobCache.get(sha);
    if (hit !== undefined) {
      setLoaded({ path, content: hit });
      return;
    }
    const parts = path.split("/");
    if (parts.length < 4) {
      setLoaded(null);
      return;
    }
    const owner = parts[1];
    const repo = parts[2];
    const rel = parts.slice(3).join("/");
    const state = useStore.getState();
    const repoKey = `${owner}/${repo}`;
    const branch = state.branchByRepo[repoKey] ?? state.treeBranch[repoKey];
    const query = new URLSearchParams({
      owner,
      repo,
      sha,
      path: rel,
    });
    if (branch) query.set("branch", branch);
    const controller = new AbortController();
    setLoaded(null);
    fetch(`/api/repo/blob?${query.toString()}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (res) => {
        const data: {
          content?: string;
          binary?: boolean;
          error?: string;
        } = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Could not load file");
        if (data.binary) throw new Error("Binary preview is not supported");
        const content = data.content ?? "";
        repoBlobCache.set(sha, content);
        setLoaded({ path, content });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setLoaded({
          path,
          error: error instanceof Error ? error.message : "Could not load file",
        });
      });
    return () => controller.abort();
  }, [path, sha]);

  const loadedForPath = loaded?.path === path ? loaded : null;
  const cached = loadedForPath?.error
    ? undefined
    : loadedForPath?.content;
  const content =
    path === null
      ? undefined
      : (drafts[path] ??
        edits[path] ??
        (path.startsWith("tmp/") ? tmpFs[path] : cached));
  const dirty =
    path === null
      ? null
      : drafts[path] !== undefined
        ? "unsaved"
        : edits[path] !== undefined
          ? "saved"
          : null;

  useEffect(() => {
    setTokens(null);
    if (
      !workerRef.current ||
      path === null ||
      content === undefined ||
      previewing
    ) {
      return;
    }

    const key = `${path}|${mode}|${hashContent(content)}`;
    const hit = tokenCache.get(key);
    if (hit) {
      setTokens(hit);
      return;
    }

    const id = ++requestId;
    latestRequest.current = id;
    pendingKey.current = key;
    const request: HighlightRequest = {
      id,
      content,
      lang: langFor(path),
      theme: mode === "light" ? "light-plus" : "dark-plus",
    };
    workerRef.current.postMessage(request);
  }, [content, path, previewing, mode]);

  const plainLines =
    tokens === null && content !== undefined ? content.split("\n") : null;

  const syncCaret = () => {
    const el = textareaRef.current;
    if (!el) return;
    const pos = el.selectionStart;
    let line = 0;
    let lineStart = 0;
    for (let i = 0; i < pos; i++) {
      if (el.value[i] === "\n") {
        line++;
        lineStart = i + 1;
      }
    }
    setCaret(line, pos - lineStart);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (path === null) return;
      if (document.querySelector('[role="dialog"]')) return;
      const target = e.target as HTMLElement | null;
      const foreign =
        target instanceof HTMLInputElement ||
        (target instanceof HTMLTextAreaElement && target !== textareaRef.current);
      if (foreign) return;
      const mod = e.ctrlKey && !e.shiftKey && !e.altKey;
      if (mod && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (drafts[path] !== undefined) saveDraft(path);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [path, drafts, saveDraft]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el || content === undefined) return;
    el.style.height = "auto";
    const floor = Math.max((scrollRef.current?.clientHeight ?? 0) - 16, 0);
    el.style.height = `${Math.max(el.scrollHeight, floor)}px`;
  }, [content, previewing]);

  if (path === null) return null;

  const lineRow = (key: number, body: ReactNode) => {
    const activeLine = key === caret.line;
    return (
      <div
        key={key}
        className={`flex ${activeLine ? "bg-vscode-line-highlight" : ""}`}
      >
        <span
          className={`sticky left-0 z-10 w-12 shrink-0 select-none pr-3 text-right ${
            activeLine
              ? "bg-vscode-line-highlight text-vscode-fg"
              : "bg-vscode-editor text-vscode-dim"
          }`}
        >
          {key + 1}
        </span>
        <span className="whitespace-pre">{body}</span>
      </div>
    );
  };

  const previewStatus = loadedForPath?.error
    ? loadedForPath.error
    : content === undefined
      ? path.startsWith("Projects/") && sha
        ? "Loading file…"
        : "File content is not available for this tab."
      : null;

  return (
    <div className="flex min-h-0 flex-1">
      {previewing ? (
        previewStatus ? (
          <div className="flex min-h-0 min-w-0 flex-1 items-start overflow-auto bg-vscode-editor">
            <p className="px-12 py-6 text-xs text-vscode-dim">
              {previewStatus}
            </p>
          </div>
        ) : (
          <MarkdownPreview
            key={path}
            path={path}
            content={content}
            dirty={dirty}
          />
        )
      ) : (
        <>
          <div
            ref={scrollRef}
            className="min-h-0 min-w-0 flex-1 overflow-auto font-code selection:bg-vscode-selection-soft"
          >
            {loadedForPath?.error ? (
              <p className="px-12 py-6 text-xs text-vscode-dim">
                {loadedForPath.error}
              </p>
            ) : content === undefined ? (
              <p className="px-12 py-6 text-xs text-vscode-dim">
                {path.startsWith("Projects/") && sha
                  ? "Loading file…"
                  : "File content is not available for this tab."}
              </p>
            ) : (
              <div className="grid w-max min-w-full py-2 pr-4">
                {
}
                <div
                  aria-hidden
                  className="pointer-events-none col-start-1 row-start-1 select-none"
                  style={{ color: tokens?.fg }}
                >
                  {tokens
                    ? tokens.lines.map((line, i) =>
                        lineRow(
                          i,
                          line.map((t, j) => (
                            <span key={j} style={tokenStyle(t.style)}>
                              {searchQuery ? (
                                markSegments(t.content, searchQuery).map(
                                  (seg, k) =>
                                    seg.hit ? (
                                      <span
                                        key={k}
                                        className="bg-vscode-find-match text-vscode-fg"
                                      >
                                        {seg.text}
                                      </span>
                                    ) : (
                                      <span key={k}>{seg.text}</span>
                                    ),
                                )
                              ) : (
                                t.content
                              )}
                            </span>
                          )),
                        ),
                      )
                    : plainLines?.map((line, i) =>
                        lineRow(
                          i,
                          searchQuery ? (
                            markSegments(line, searchQuery).map((seg, k) =>
                              seg.hit ? (
                                <span
                                  key={k}
                                  className="bg-vscode-find-match text-vscode-fg"
                                >
                                  {seg.text}
                                </span>
                              ) : (
                                <span key={k}>{seg.text}</span>
                              ),
                            )
                          ) : (
                            line
                          ),
                        ),
                      )}
                </div>
                <textarea
                  ref={textareaRef}
                  wrap="off"
                  spellCheck={false}
                  autoCapitalize="off"
                  autoCorrect="off"
                  value={content}
                  aria-label={`Edit ${path}`}
                  onChange={(e) => {
                    setDraft(path, e.target.value);
                    syncCaret();
                  }}
                  onSelect={syncCaret}
                  onClick={syncCaret}
                  className="col-start-1 row-start-1 w-full resize-none overflow-hidden bg-transparent py-0 pl-12 pr-4 text-transparent caret-vscode-accent selection:bg-vscode-selection-soft selection:text-transparent focus:outline-none"
                />
              </div>
            )}
          </div>
          <div
            aria-hidden
            className="pointer-events-none w-20 shrink-0 bg-gradient-to-b from-white/[0.05] via-white/[0.02] to-transparent"
          />
        </>
      )}
    </div>
  );
}
