"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { buildCommitLanes, commitLaneCount } from "@/lib/commitGraph";
import { fileIcon } from "@/lib/fileIcons";
import type { RealCommit } from "@/lib/localGit";
import { dirtyCount, useStore } from "@/lib/store";
import Codicon from "./Codicon";
import CommitGraph from "./CommitGraph";
import Modal from "./Modal";
import Tooltip from "./Tooltip";

type SourceControlProps = {
  onOpenFile?: (path: string) => void;
};

type CommitPage = {
  commits: RealCommit[];
  hasMore: boolean;
};

const PAGE_SIZE = 16;

function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const s = Math.max(0, Math.floor((Date.now() - then) / 1000));
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  const mo = Math.floor(d / 30);
  if (mo < 12) return `${mo}mo ago`;
  return `${Math.floor(mo / 12)}y ago`;
}

function splitPath(path: string): { name: string; dir: string } {
  const parts = path.split("/");
  const name = parts[parts.length - 1] ?? path;
  const dir =
    parts[0] === "Projects" && parts.length >= 4
      ? parts.slice(3, -1).join("/")
      : parts.slice(0, -1).join("/");
  return { name, dir };
}

function CountBadge({ count }: { count: number }) {
  return (
    <span className="flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-[11px] bg-vscode-count-bg px-[5px] text-[11px] leading-[11px] text-vscode-count-fg">
      {count}
    </span>
  );
}

function GroupRow({
  label,
  count,
  open,
  onToggle,
}: {
  label: string;
  count?: number;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      aria-expanded={open}
      onClick={onToggle}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onToggle();
        }
      }}
      className="flex h-7 cursor-pointer select-none items-center gap-1 pl-2 pr-2 hover:bg-vscode-list-hover"
    >
      <span className="flex w-4 shrink-0 items-center justify-center text-vscode-dim">
        <Codicon
          name={open ? "chevron-down" : "chevron-right"}
          className="translate-y-px"
        />
      </span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {count !== undefined ? <CountBadge count={count} /> : null}
    </div>
  );
}

export default function SourceControl({ onOpenFile }: SourceControlProps) {
  const edits = useStore((s) => s.edits);
  const localCommits = useStore((s) => s.commits);
  const projects = useStore((s) => s.projects);
  const activeRepo = useStore((s) => s.activeRepo);
  const branchByRepo = useStore((s) => s.branchByRepo);
  const treeBranch = useStore((s) => s.treeBranch);
  const commitMsg = useStore((s) => s.commitMsg);
  const setCommitMsg = useStore((s) => s.setCommitMsg);
  const commitLocal = useStore((s) => s.commitLocal);
  const discardEdit = useStore((s) => s.discardEdit);

  const dirty = dirtyCount(edits);
  const files = Object.keys(edits).sort((a, b) => {
    const an = splitPath(a).name.toLowerCase();
    const bn = splitPath(b).name.toLowerCase();
    return an === bn ? a.localeCompare(b) : an.localeCompare(bn);
  });

  const [open, setOpen] = useState({
    changes: true,
    local: true,
    commits: true,
  });
  const [pendingDiscard, setPendingDiscard] = useState<string | null>(null);
  const [showError, setShowError] = useState(false);
  const [announce, setAnnounce] = useState("");

  const [real, setReal] = useState<RealCommit[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [historyState, setHistoryState] = useState<
    "idle" | "loading" | "error"
  >("idle");

  const msgRef = useRef<HTMLInputElement>(null);

  const repo =
    projects.find(
      (p) => `${p.repo_owner}/${p.repo_name}` === activeRepo,
    ) ?? null;
  const repoKey = repo ? `${repo.repo_owner}/${repo.repo_name}` : "";
  const branch = activeRepo
    ? (branchByRepo[activeRepo] ?? treeBranch[activeRepo] ?? "main")
    : "main";

  const toggle = (key: keyof typeof open) =>
    setOpen((o) => ({ ...o, [key]: !o[key] }));

  useEffect(() => {
    setReal([]);
    setPage(1);
    setHasMore(false);
    setHistoryState("idle");
    if (!repo) return;
    let cancelled = false;
    setHistoryState("loading");
    fetch(
      `/api/commits?owner=${encodeURIComponent(repo.repo_owner)}&repo=${encodeURIComponent(
        repo.repo_name,
      )}&branch=${encodeURIComponent(branch)}&per_page=${PAGE_SIZE}&page=1`,
    )
      .then((r) => (r.ok ? (r.json() as Promise<CommitPage>) : Promise.reject()))
      .then((data) => {
        if (cancelled) return;
        setReal(data.commits ?? []);
        setHasMore(Boolean(data.hasMore));
        setHistoryState("idle");
      })
      .catch(() => {
        if (!cancelled) setHistoryState("error");
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repoKey, branch]);

  const loadMore = () => {
    if (!repo || historyState === "loading") return;
    setHistoryState("loading");
    fetch(
      `/api/commits?owner=${encodeURIComponent(repo.repo_owner)}&repo=${encodeURIComponent(
        repo.repo_name,
      )}&branch=${encodeURIComponent(branch)}&per_page=${PAGE_SIZE}&page=${page + 1}`,
    )
      .then((r) => (r.ok ? (r.json() as Promise<CommitPage>) : Promise.reject()))
      .then((data) => {
        setReal((prev) => [...prev, ...(data.commits ?? [])]);
        setHasMore(Boolean(data.hasMore));
        setPage((p) => p + 1);
        setHistoryState("idle");
      })
      .catch(() => setHistoryState("error"));
  };

  const lanes = useMemo(() => buildCommitLanes(real), [real]);
  const laneCount = useMemo(() => commitLaneCount(lanes), [lanes]);

  const commit = () => {
    if (dirty === 0) return;
    if (commitMsg.trim() === "") {
      setShowError(true);
      msgRef.current?.focus();
      return;
    }
    const made = commitLocal(commitMsg);
    if (!made) return;
    setShowError(false);
    setCommitMsg("");
    setAnnounce(`Committed locally: ${made.msg}`);
    msgRef.current?.focus();
  };

  const confirmDiscard = (choice: string) => {
    const path = pendingDiscard;
    setPendingDiscard(null);
    if (path && choice === "discard") discardEdit(path);
  };

  const pendingName = pendingDiscard ? splitPath(pendingDiscard).name : "";

  return (
    <div className="text-[13px]">
      {}
      <div className="pl-[11px] pr-3 pt-[5px]">
        <input
          ref={msgRef}
          type="text"
          value={commitMsg}
          onChange={(e) => {
            setCommitMsg(e.target.value);
            if (showError) setShowError(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              commit();
            }
          }}
          placeholder='Message (Ctrl+Enter to commit on "main")'
          aria-label="Commit message"
          spellCheck={false}
          className={`block h-[26px] w-full rounded-[4px] border bg-vscode-scm-input-bg px-[6px] py-[2px] text-[13px] leading-[20px] text-vscode-fg placeholder:text-vscode-scm-placeholder ${
            showError
              ? "border-vscode-validation-error-border outline outline-1 outline-vscode-validation-error-border outline-offset-[-1px]"
              : "border-vscode-scm-input-border focus:outline focus:outline-1 focus:outline-vscode-accent focus:outline-offset-[-1px]"
          }`}
        />
        {showError ? (
          <div className="rounded-b-[2px] border border-t-0 border-vscode-validation-error-border bg-vscode-validation-error-bg px-[3px] py-px text-[12px] leading-[18px] text-vscode-fg">
            Please provide a commit message
          </div>
        ) : null}
      </div>

      {}
      <div className="relative flex h-9 items-center pl-[11px] pr-3">
        <button
          type="button"
          disabled={dirty === 0}
          onClick={commit}
          className="flex h-[26px] w-full items-center justify-center rounded-[4px] border border-transparent bg-vscode-accent px-2 py-[4px] text-[12px] leading-[16px] text-vscode-badge-fg enabled:hover:bg-vscode-accent-hover enabled:focus-visible:outline enabled:focus-visible:outline-1 enabled:focus-visible:outline-offset-2 enabled:focus-visible:outline-vscode-accent disabled:opacity-40"
        >
          <span>Commit</span>
        </button>
      </div>

      <p role="status" className="sr-only">
        {announce}
      </p>

      {}
      {dirty > 0 ? (
        <>
          <GroupRow
            label="Changes"
            count={dirty}
            open={open.changes}
            onToggle={() => toggle("changes")}
          />
          {open.changes ? (
            <div>
              {files.map((path) => {
                const { name, dir } = splitPath(path);
                return (
                  <div
                    key={path}
                    data-path={path}
                    onClick={() => onOpenFile?.(path)}
                    className="group/row flex h-7 cursor-pointer items-center gap-1 pl-6 pr-2 hover:bg-vscode-list-hover"
                  >
                    <span className="shrink-0 text-vscode-dim">
                      <Codicon name={fileIcon(name)} />
                    </span>
                    <span className="max-w-[60%] shrink-0 truncate">
                      {name}
                    </span>
                    {dir ? (
                      <span className="min-w-0 flex-1 truncate text-[11px] text-vscode-dim">
                        {dir}
                      </span>
                    ) : (
                      <span className="min-w-0 flex-1" />
                    )}
                    <span className="hidden shrink-0 items-center group-focus-within/row:flex group-hover/row:flex">
                      <Tooltip text="Discard Changes" position="bottom" align="end">
                        <button
                          type="button"
                          aria-label={`Discard changes in ${name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setPendingDiscard(path);
                          }}
                          className="flex h-7 w-7 items-center justify-center rounded-control hover:bg-vscode-list-hover hover:text-vscode-fg"
                        >
                          <Codicon name="discard" />
                        </button>
                      </Tooltip>
                    </span>
                    <span className="w-4 shrink-0 text-center text-[11px] font-semibold text-vscode-modified">
                      M
                    </span>
                  </div>
                );
              })}
            </div>
          ) : null}
        </>
      ) : (
        <div className="flex flex-col items-center gap-2 px-4 pb-2 pt-6 text-center">
          <Codicon
            name="source-control"
            size={28}
            className="text-vscode-dim opacity-60"
          />
          <p className="text-xs leading-relaxed text-vscode-dim">
            No local changes — edit any file to start the tree
          </p>
        </div>
      )}

      {
}
      {localCommits.length > 0 ? (
        <>
          <GroupRow
            label="Local (not pushed)"
            count={localCommits.length}
            open={open.local}
            onToggle={() => toggle("local")}
          />
          {open.local ? (
            <div>
              {localCommits.map((c, i) => {
                const first = i === 0;
                const last = i === localCommits.length - 1;
                return (
                  <div
                    key={c.id}
                    className="relative flex h-7 items-center gap-2 pl-6 pr-2 hover:bg-vscode-list-hover"
                  >
                    {localCommits.length > 1 ? (
                      <span
                        aria-hidden="true"
                        className={`absolute left-[15px] w-[2px] bg-vscode-accent/40 ${
                          first ? "top-1/2 h-1/2" : last ? "top-0 h-1/2" : "top-0 h-full"
                        }`}
                      />
                    ) : null}
                    <span
                      aria-hidden="true"
                      className={`absolute left-[11px] top-1/2 h-[9px] w-[9px] -translate-y-1/2 rounded-full border-2 border-vscode-side bg-vscode-accent ${
                        first ? "motion-safe:animate-pulse" : ""
                      }`}
                    />
                    <span className="min-w-0 flex-1 truncate" title={c.msg}>
                      {c.msg}
                    </span>
                    <span className="shrink-0 text-[11px] text-vscode-dim">
                      {c.files.length} {c.files.length === 1 ? "file" : "files"}
                    </span>
                    <span className="w-16 shrink-0 text-right text-[11px] text-vscode-dim tabular-nums">
                      {timeAgo(c.time)}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : null}
        </>
      ) : null}

      {
}
      <GroupRow
        label="Commits"
        open={open.commits}
        onToggle={() => toggle("commits")}
      />
      {open.commits ? (
        <div>
          {!repo ? (
            <p className="px-4 py-2 text-xs text-vscode-dim">
              No repository linked
            </p>
          ) : historyState === "loading" && real.length === 0 ? (
            <p className="px-4 py-2 text-xs text-vscode-dim">
              Loading commit history…
            </p>
          ) : historyState === "error" ? (
            <p className="px-4 py-2 text-xs text-vscode-dim">
              Couldn&apos;t load commit history.
            </p>
          ) : real.length === 0 ? (
            <p className="px-4 py-2 text-xs text-vscode-dim">
              No commits yet
            </p>
          ) : (
            <>
              {real.map((c, i) => (
                <a
                  key={c.sha}
                  href={c.url}
                  target="_blank"
                  rel="noreferrer"
                  title={`${c.author} · ${timeAgo(c.date)}`}
                  className="flex h-7 items-center gap-1 pr-2 hover:bg-vscode-list-hover"
                >
                  <CommitGraph row={lanes[i]} laneCount={laneCount} />
                  <span className="shrink-0 font-code text-[11px] text-vscode-dim">
                    {c.sha.slice(0, 7)}
                  </span>
                  <span className="min-w-0 flex-1 truncate">
                    {c.message.split("\n")[0]}
                  </span>
                  <span className="shrink-0 text-[11px] text-vscode-dim">
                    {timeAgo(c.date)}
                  </span>
                </a>
              ))}
              {hasMore ? (
                <button
                  type="button"
                  onClick={loadMore}
                  disabled={historyState === "loading"}
                  className="flex h-7 w-full items-center pl-6 pr-2 text-left text-[12px] text-vscode-dim hover:bg-vscode-list-hover hover:text-vscode-fg disabled:opacity-40"
                >
                  View more
                </button>
              ) : null}
            </>
          )}
        </div>
      ) : null}

      {pendingDiscard ? (
        <Modal
          message={`Are you sure you want to discard changes in '${pendingName}'?`}
          buttons={[
            { id: "discard", label: "Discard File", primary: true },
            { id: "cancel", label: "Cancel" },
          ]}
          onAction={confirmDiscard}
          onCancel={() => setPendingDiscard(null)}
        />
      ) : null}
    </div>
  );
}
