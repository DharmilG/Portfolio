"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import Codicon from "./Codicon";
import SkillIcon from "./SkillIcon";

type ExpandableCardProps = {
  title: ReactNode;
  subtitle?: ReactNode;
  summary?: string | null;
  tags?: string[];
  icon?: string;
  iconClassName?: string;
  meta?: ReactNode;
  children: ReactNode;
  width?: string | number;
  maxHeight?: string | number;
  defaultOpen?: boolean;
  className?: string;
};

function cssValue(value: string | number | undefined, fallback: string) {
  if (value === undefined || value === null) return fallback;
  return typeof value === "number" ? `${value}px` : value;
}

export default function ExpandableCard({
  title,
  subtitle,
  summary,
  tags = [],
  icon = "chevron-right",
  iconClassName = "text-[#60a5fa]",
  meta,
  children,
  width,
  maxHeight,
  defaultOpen = false,
  className = "",
}: ExpandableCardProps) {
  const [open, setOpen] = useState(defaultOpen);
  const headerRef = useRef<HTMLButtonElement>(null);
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const panelId = `expandable-panel-${id}`;
  const headerId = `expandable-header-${id}`;

  const toggle = () => setOpen((current) => !current);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      headerRef.current?.focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const style = {
    width: cssValue(width, "100%"),
    maxWidth: "100%",
  } as CSSProperties;
  const panelStyle =
    maxHeight === undefined
      ? undefined
      : ({ maxHeight: cssValue(maxHeight, "640px") } as CSSProperties);

  return (
    <div
      style={style}
      className={`overflow-hidden rounded-control border bg-vscode-page-card transition-colors ${
        open
          ? "border-vscode-accent/60 shadow-[0_0_0_1px_rgba(0,120,212,0.18)]"
          : "border-vscode-page-border hover:border-vscode-accent/40"
      } ${className}`}
    >
      <div className="flex items-start gap-3 p-5 transition-colors hover:bg-vscode-page-card-hover">
        <button
          ref={headerRef}
          type="button"
          id={headerId}
          aria-expanded={open}
          aria-controls={panelId}
          onClick={toggle}
          className="flex min-w-0 flex-1 items-start gap-3 text-left focus-visible:outline focus-visible:outline-1 focus-visible:outline-vscode-accent"
        >
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-vscode-activity-active-bg">
            <Codicon name={icon} size={18} className={iconClassName} />
          </span>

          <span className="min-w-0 flex-1">
            <span className="block text-page-lead font-bold text-vscode-fg-active">
              {title}
            </span>
            {subtitle ? (
              <span className="mt-0.5 block text-page-meta text-vscode-muted">
                {subtitle}
              </span>
            ) : null}
            {summary ? (
              <span className="mt-1.5 hidden text-page-meta leading-relaxed text-vscode-dim sm:block">
                {summary}
              </span>
            ) : null}

            {tags.length > 0 ? (
              <span className="mt-3 flex flex-wrap gap-1.5">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-control border border-vscode-page-border bg-vscode-page-chip px-2 py-0.5 text-page-micro font-medium text-vscode-muted"
                  >
                    <SkillIcon name={tag} size={12} />
                    <span>{tag}</span>
                  </span>
                ))}
              </span>
            ) : null}
          </span>
        </button>

        <span className="flex shrink-0 items-center gap-3 self-start pt-0.5">
          {meta}
          <button
            type="button"
            aria-label={open ? "Collapse details" : "Expand details"}
            aria-controls={panelId}
            onClick={toggle}
            className="flex h-6 w-6 items-center justify-center rounded-control text-vscode-dim transition-colors hover:bg-vscode-page-card-hover hover:text-vscode-fg focus-visible:outline focus-visible:outline-1 focus-visible:outline-vscode-accent"
          >
            <Codicon
              name="chevron-down"
              size={16}
              className={`transition-transform duration-200 ${
                open ? "rotate-180" : ""
              }`}
            />
          </button>
        </span>
      </div>

      {open ? (
        <div
          id={panelId}
          role="region"
          aria-labelledby={headerId}
          style={panelStyle}
          className={`border-t border-vscode-border/50 bg-vscode-editor/40 px-5 py-4 ${
            panelStyle ? "overflow-auto" : ""
          }`}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}