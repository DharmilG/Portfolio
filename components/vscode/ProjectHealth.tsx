"use client";

// ProjectHealth — reusable live status surface for any project. The link list
// lives in site_settings.project_health, so a database entry is enough to
// render the right card UI: one link shows status only, several links show
// named clickable links with their own live status.
import { useCallback, useEffect, useState } from "react";
import type { LinkHealth } from "@/lib/project-health";
import Codicon from "./Codicon";

type HealthResponse = {
  project: string;
  label: string;
  mode: "single" | "services";
  checkedAt: string;
  links: LinkHealth[];
};

type ViewState = "loading" | "ready" | "none" | "error";

const DOT: Record<LinkHealth["status"], string> = {
  operational: "bg-[#4ade80]",
  down: "bg-[#f48771]",
  unconfigured: "bg-[#f48771]",
};

const LABEL: Record<LinkHealth["status"], string> = {
  operational: "Operational",
  down: "Non-operational",
  unconfigured: "Non-operational",
};

const TEXT: Record<LinkHealth["status"], string> = {
  operational: "text-[#4ade80]",
  down: "text-[#f48771]",
  unconfigured: "text-[#f48771]",
};

export default function ProjectHealth({ projectKey }: { projectKey: string }) {
  const [state, setState] = useState<ViewState>("loading");
  const [data, setData] = useState<HealthResponse | null>(null);

  const load = useCallback(async () => {
    setState((current) => (current === "ready" ? current : "loading"));
    try {
      const response = await fetch(
        `/api/project-health/${encodeURIComponent(projectKey)}`,
        { cache: "no-store" },
      );
      if (response.status === 404) {
        setData(null);
        setState("none");
        return;
      }
      if (!response.ok) throw new Error("health request failed");
      setData((await response.json()) as HealthResponse);
      setState("ready");
    } catch {
      setData(null);
      setState("error");
    }
  }, [projectKey]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 60_000);
    return () => window.clearInterval(timer);
  }, [load]);

  if (state === "none" || state === "error") return null;

  if (state === "loading" || !data) {
    return (
      <div className="mt-4 rounded-control border border-vscode-page-border bg-vscode-editor/50 px-3 py-2.5">
        <span className="text-page-micro text-vscode-dim">Checking status…</span>
      </div>
    );
  }

  const allOperational = data.links.every(
    (link) => link.status === "operational",
  );
  const checkedAt = new Date(data.checkedAt).toLocaleTimeString();

  const refreshButton = (
    <button
      type="button"
      onClick={() => void load()}
      aria-label="Refresh service status"
      title="Refresh service status"
      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-control text-vscode-dim transition-colors hover:bg-vscode-page-card-hover hover:text-vscode-fg focus-visible:outline focus-visible:outline-1 focus-visible:outline-vscode-accent"
    >
      <Codicon name="sync" size={12} />
    </button>
  );

  if (data.mode !== "services") {
    return (
      <div className="mt-4 rounded-control border border-vscode-page-border bg-vscode-editor/50 px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Codicon
              name={allOperational ? "check" : "error"}
              size={13}
              className={allOperational ? "text-[#4ade80]" : "text-[#f48771]"}
            />
            <span
              className={`truncate text-page-micro font-semibold ${
                allOperational ? "text-[#4ade80]" : "text-[#f48771]"
              }`}
            >
              {allOperational ? "Operational" : "Non-operational"}
            </span>
          </div>
          {refreshButton}
        </div>
        <p className="mt-2 text-page-micro text-vscode-dim">
          Live check · {checkedAt}
        </p>
      </div>
    );
  }

  return (
    <div className="mt-4 rounded-control border border-vscode-page-border bg-vscode-editor/50 px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Codicon
            name={allOperational ? "check" : "error"}
            size={13}
            className={allOperational ? "text-[#4ade80]" : "text-[#f48771]"}
          />
          <span className="truncate text-page-micro font-semibold text-vscode-fg-active">
            {allOperational
              ? "All systems operational"
              : "Some systems unavailable"}
          </span>
        </div>
        {refreshButton}
      </div>

      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5">
        {data.links.map((link) => (
          <span
            key={link.name}
            title={link.note}
            className="inline-flex items-center gap-1.5 text-page-micro text-vscode-dim"
          >
            <span className={`h-1.5 w-1.5 rounded-full ${DOT[link.status]}`} />
            {link.url ? (
              <a
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                title={`Open ${link.name}`}
                className="inline-flex items-center gap-1 transition-colors hover:text-vscode-quick-match hover:underline"
              >
                <span>{link.name}</span>
                <Codicon name="link-external" size={10} />
              </a>
            ) : (
              <span>{link.name}</span>
            )}
            <span className={TEXT[link.status]}>{LABEL[link.status]}</span>
          </span>
        ))}
      </div>

      <p className="mt-2 text-page-micro text-vscode-dim">
        Live check · {checkedAt}
      </p>
    </div>
  );
}