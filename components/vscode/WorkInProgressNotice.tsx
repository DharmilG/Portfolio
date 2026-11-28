"use client";

// WorkInProgressNotice — mobile/tablet-only guidance modal. Desktop visitors
// get the full workbench without interruption; smaller viewports get a centered,
// highlighted dialog over a blurred backdrop until they dismiss it.
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import Codicon from "./Codicon";

const STORAGE_KEY = "vscode-wip-dismissed";

export default function WorkInProgressNotice() {
  const [mounted, setMounted] = useState(false);
  const [isDismissed, setIsDismissed] = useState(true);
  const [isExiting, setIsExiting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isSmallViewport, setIsSmallViewport] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const gotItRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setMounted(true);
    const dismissed = sessionStorage.getItem(STORAGE_KEY) === "true";
    if (!dismissed) setIsDismissed(false);

    const query = window.matchMedia("(max-width: 1023px)");
    const syncViewport = () => setIsSmallViewport(query.matches);
    syncViewport();
    query.addEventListener("change", syncViewport);
    return () => query.removeEventListener("change", syncViewport);
  }, []);

  const dismiss = useCallback(() => {
    setIsExiting(true);
    try {
      sessionStorage.setItem(STORAGE_KEY, "true");
    } catch {
      // Storage quota or private mode fallback
    }
    window.setTimeout(() => {
      setIsDismissed(true);
      setIsExiting(false);
    }, 180);
  }, []);

  useEffect(() => {
    const visible = mounted && !isDismissed && isSmallViewport;
    if (!visible) return;

    const previous = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    gotItRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        dismiss();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      previous?.focus();
    };
  }, [mounted, isDismissed, isSmallViewport, dismiss]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const onDialogKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Tab") return;
    const root = dialogRef.current;
    if (!root) return;
    const focusable = Array.from(
      root.querySelectorAll<HTMLElement>("button:not([disabled])"),
    );
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  if (!mounted || isDismissed || !isSmallViewport) return null;

  return (
    <div
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) dismiss();
      }}
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm transition-opacity duration-200 ${
        isExiting ? "opacity-0" : "opacity-100"
      }`}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="mobile-view-title"
        aria-describedby="mobile-view-description"
        onKeyDown={onDialogKeyDown}
        className="w-full max-w-[420px] rounded-section border border-vscode-accent/60 bg-vscode-widget-bg p-5 text-vscode-fg shadow-[0_0_0_1px_rgba(0,120,212,0.25),0_24px_70px_-20px_rgba(0,0,0,0.8)]"
      >
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-vscode-accent/15 text-vscode-accent">
            <Codicon name="device-desktop" size={22} />
          </span>
          <div className="min-w-0">
            <h2
              id="mobile-view-title"
              className="text-page-lead font-bold text-vscode-fg-active"
            >
              Best viewed on desktop
            </h2>
            <p
              id="mobile-view-description"
              className="mt-1.5 text-page-meta leading-relaxed text-vscode-muted"
            >
              This portfolio is a desktop VS Code workspace. Some sections may
              be constrained on smaller screens.
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex h-8 items-center gap-1.5 rounded-control border border-vscode-page-border bg-vscode-page-chip px-3 text-page-micro font-medium text-vscode-muted transition-colors hover:border-vscode-accent/60 hover:text-vscode-fg focus-visible:outline focus-visible:outline-1 focus-visible:outline-vscode-accent"
          >
            <Codicon
              name={copied ? "check" : "copy"}
              size={13}
              className={copied ? "text-vscode-added" : undefined}
            />
            <span>{copied ? "Link Copied!" : "Copy Link"}</span>
          </button>
          <button
            ref={gotItRef}
            type="button"
            onClick={dismiss}
            className="h-8 rounded-control bg-vscode-accent px-4 text-page-micro font-medium text-vscode-badge-fg transition-colors hover:bg-vscode-accent-hover focus-visible:outline focus-visible:outline-1 focus-visible:outline-white"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
