"use client";

// ProjectHealth — reusable live status strip for any project. The endpoint
// list lives in site_settings.project_health; this component only renders the
// verdict returned by the server-side checker.
import { useCallback, useEffect, useState } from "react";
import type { ServiceHealth } from "@/lib/project-health";
import Codicon from "./Codicon";

type HealthResponse = {
  project: string;
  label: string;
  mode: "single" | "services";
  checkedAt: string;
  services: ServiceHealth[];
};

type ViewState = "loading" | "ready" | "none" | "error";

const DOT: Record<ServiceHealth["status"], string> = {
  operational: "bg-[#4ade80]",
  down: "bg-[#f48771]",
  unconfigured: "bg-[#f48771]",
};

const LABEL: Record<ServiceHealth["status"], string> = {
  operational: "Operational",
  down: "Non-operational",
  unconfigured: "Non-operational",
};

const TEXT: Record<ServiceHealth["status"], string> = {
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
        <span className="text-page-micro text-vscode-dim">Checking services…</span>
      </div>
    );
  }

  const allOperational = data.services.every(
    (service) => service.status === "operational",
  );
  const checkedAt = new Date(data.checkedAt).toLocaleTimeString();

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
          <button
            type="button"
            onClick={() => void load()}
            aria-label="Refresh service status"
            title="Refresh service status"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-control text-vscode-dim transition-colors hover:bg-vscode-page-card-hover hover:text-vscode-fg focus-visible:outline focus-visible:outline-1 focus-visible:outline-vscode-accent"
          >
            <Codicon name="sync" size={12} />
          </button>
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
        <button
          type="button"
          onClick={() => void load()}
          aria-label="Refresh service status"
          title="Refresh service status"
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-control text-vscode-dim transition-colors hover:bg-vscode-page-card-hover hover:text-vscode-fg focus-visible:outline focus-visible:outline-1 focus-visible:outline-vscode-accent"
        >
          <Codicon name="sync" size={12} />
        </button>
      </div>

      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5">
        {data.services.map((service) => (
          <span
            key={service.name}
            title={service.note}
            className="inline-flex items-center gap-1.5 text-page-micro text-vscode-dim"
          >
            <span className={`h-1.5 w-1.5 rounded-full ${DOT[service.status]}`} />
            {service.url ? (
              <a
                href={service.url}
                target="_blank"
                rel="noopener noreferrer"
                title={`Open ${service.name}`}
                className="inline-flex items-center gap-1 transition-colors hover:text-vscode-quick-match hover:underline"
              >
                <span>{service.name}</span>
                <Codicon name="link-external" size={10} />
              </a>
            ) : (
              <span>{service.name}</span>
            )}
            <span className={TEXT[service.status]}>
              {LABEL[service.status]}
            </span>
          </span>
        ))}
      </div>

      <p className="mt-2 text-page-micro text-vscode-dim">
        Live check · {new Date(data.checkedAt).toLocaleTimeString()}
      </p>
    </div>
  );
}
