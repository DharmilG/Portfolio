import { isMarkdownPath } from "./langs";
import { useStore } from "./store";

export type Command = {
  id: string;
  label: string;
  keybinding?: string;
  hint?: string;
  disabled?: boolean;
  keepOpen?: boolean;
  confirm?: { message: string; confirmLabel: string };
  run: () => void;
};

export function nextFreeKey(
  tmpFs: Record<string, string>,
  first: string,
  numbered: (n: number) => string,
): string {
  if (!tmpFs[first]) return first;
  let n = 2;
  while (tmpFs[numbered(n)]) n += 1;
  return numbered(n);
}

export function newTextFile(): void {
  const st = useStore.getState();
  const path = nextFreeKey(st.tmpFs, "tmp/untitled-1", (n) => `tmp/untitled-${n}`);
  st.writeTmp(path, "");
  if (!st.expanded["tmp"]) st.toggleExpanded("tmp");
  st.openTab({ kind: "code", path, sha: null });
}

function browserTarget(): string | null {
  const st = useStore.getState();
  const active = st.tabs.find((t) => t.id === st.activeTabId);
  if (active?.kind === "browser") return active.id;
  return st.tabs.find((t) => t.kind === "browser")?.id ?? null;
}

export const COMMANDS: Command[] = [
  {
    id: "quick-open",
    label: "Go to File…",
    keybinding: "Ctrl+P",
    keepOpen: true,
    run: () => useStore.getState().setPaletteMode("files"),
  },
  {
    id: "palette",
    label: "Show All Commands",
    keybinding: "Ctrl+Shift+P",
    keepOpen: true,
    run: () => useStore.getState().setPaletteMode("commands"),
  },

  { id: "new-tmp-file", label: "File: New Text File", run: newTextFile },
  {
    id: "save-local",
    label: "File: Save (local)",
    keybinding: "Ctrl+S",
    run: () => {
      const st = useStore.getState();
      const tab = st.tabs.find((t) => t.id === st.activeTabId);
      if (tab && tab.kind === "code" && st.drafts[tab.path] !== undefined) {
        st.saveDraft(tab.path);
      }
    },
  },

  {
    id: "markdown-preview",
    label: "Markdown: Toggle Preview",
    keybinding: "Ctrl+Shift+V",
    run: () => {
      const st = useStore.getState();
      const tab = st.tabs.find((t) => t.id === st.activeTabId);
      if (tab && tab.kind === "code" && isMarkdownPath(tab.path)) {
        st.toggleMdView(tab.path);
      }
    },
  },
  {
    id: "markdown-open-source",
    label: "Markdown: Open Source",
    run: () => {
      const st = useStore.getState();
      const tab = st.tabs.find((t) => t.id === st.activeTabId);
      if (tab && tab.kind === "code" && isMarkdownPath(tab.path)) {
        st.setMdViewMode(tab.path, "source");
      }
    },
  },

  {
    id: "view-explorer",
    label: "View: Explorer",
    run: () => useStore.getState().showView("explorer"),
  },
  {
    id: "view-search",
    label: "View: Search",
    run: () => useStore.getState().showView("search"),
  },
  {
    id: "view-scm",
    label: "View: Source Control",
    run: () => useStore.getState().showView("scm"),
  },
  {
    id: "view-run",
    label: "View: Run",
    run: () => useStore.getState().showView("run"),
  },
  {
    id: "view-extensions",
    label: "View: Extensions",
    run: () => useStore.getState().showView("extensions"),
  },
  {
    id: "toggle-sidebar",
    label: "View: Toggle Primary Side Bar",
    keybinding: "Ctrl+B",
    run: () => useStore.getState().toggleSidebar(),
  },
  {
    id: "toggle-panel",
    label: "View: Toggle Panel",
    keybinding: "Ctrl+J",
    run: () => useStore.getState().togglePanel(),
  },
  {
    id: "toggle-terminal",
    label: "View: Toggle Terminal",
    keybinding: "Ctrl+`",
    run: () => useStore.getState().togglePanel(),
  },
  {
    id: "collapse",
    label: "View: Collapse Folders in Explorer",
    run: () => useStore.getState().collapseAll(),
  },

  {
    id: "new-terminal",
    label: "Terminal: New Terminal",
    keybinding: "Ctrl+Shift+`",
    run: () => useStore.getState().spawnSession("bash"),
  },
  {
    id: "split-terminal",
    label: "Terminal: Split Terminal",
    keybinding: "Ctrl+Shift+5",
    run: () => useStore.getState().splitTerminal("bash"),
  },
  {
    id: "unsplit-terminal",
    label: "Terminal: Unsplit Terminal",
    run: () => useStore.getState().unsplitTerminal(),
  },
  {
    id: "kill-terminal",
    label: "Terminal: Kill Terminal",
    run: () => {
      const st = useStore.getState();
      const id =
        st.focusedPane === "right" && st.splitSessionId
          ? st.splitSessionId
          : st.activeSessionId;
      if (id) st.killSession(id);
    },
  },
  {
    id: "clear-terminal",
    label: "Terminal: Clear",
    run: () => useStore.getState().clearTerminal(),
  },

  {
    id: "discard-edits",
    label: "Edits: Discard All Local Edits",
    confirm: {
      message:
        "Are you sure you want to discard all local edits? This cannot be undone.",
      confirmLabel: "Discard All",
    },
    run: () => useStore.getState().discardEdit(),
  },

  {
    id: "reload-window",
    label: "Developer: Reload Window",
    run: () => window.location.reload(),
  },

  {
    id: "open-preview",
    label: "Browser: Open Integrated Browser",
    run: () => {
      useStore.getState().openBrowser();
    },
  },
  {
    id: "browser-focus-url",
    label: "Browser: Focus URL Input",
    keybinding: "Ctrl+L",
    run: () => {
      const id = browserTarget();
      if (!id) return;
      const st = useStore.getState();
      if (st.activeTabId !== id) st.setActiveTab(id);
      st.focusBrowserUrl();
    },
  },
  {
    id: "browser-reload",
    label: "Browser: Reload",
    run: () => {
      const id = browserTarget();
      if (id) useStore.getState().reloadBrowser(id);
    },
  },

  {
    id: "toggle-theme",
    label: "Preferences: Toggle Light / Dark Theme",
    run: () => {
      const st = useStore.getState();
      st.setMode(st.mode === "dark" ? "light" : "dark");
    },
  },
  {
    id: "theme-dark",
    label: "Preferences: Color Theme — Dark Modern",
    run: () => useStore.getState().setMode("dark"),
  },
  {
    id: "theme-light",
    label: "Preferences: Color Theme — Light Modern",
    run: () => useStore.getState().setMode("light"),
  },
];
