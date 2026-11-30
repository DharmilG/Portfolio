import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import {
  LocalCommit,
  RealCommit,
  ViewCommit,
  isEdited,
  makeLocalCommit,
  mergeCommits,
  resolveContent,
} from "./localGit";
import { isMarkdownPath } from "./langs";
import type { TerminalShell } from "./terminal/parser";

const noopStorage: Storage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
  clear: () => {},
  key: () => null,
  get length() {
    return 0;
  },
};

export type TabKind = "code" | "markdown" | "browser" | "page";

export type MarkdownViewMode = "preview" | "source";

export type ExperienceAchievement = {
  lead: string;
  body: string;
  tags?: string[];
};

export type ExperiencePhase = {
  label: string;
  title: string;
  summary?: string;
  tags?: string[];
  achievements: ExperienceAchievement[];
};

export type Experience = {
  id: string;
  company: string;
  role: string;
  period: string;
  summary: string | null;
  highlights: string[];
  phases: ExperiencePhase[];
  kind: "work" | "hackathon";
  tags: string[];
  url: string | null;
  location: string | null;
  orders: number;
};

export type ProfileContent = {
  profile: {
    name: string;
    avatar_url: string | null;
    bio: string | null;
    location: string | null;
    website: string | null;
    data: Record<string, unknown>;
    about: Record<string, unknown>;
  } | null;
  experiences: Experience[];
  education: {
    id: string;
    institution: string;
    degree: string;
    field: string | null;
    location: string | null;
    period: string;
    score: string | null;
    summary: string | null;
    url: string | null;
    orders: number;
  }[];
  skills: { id: string; category: string; items: string[]; orders: number }[];
  socials: { id: string; label: string; url: string; icon: string; orders: number }[];
  certificates: {
    id: string;
    title: string;
    issuer: string;
    issued_at: string | null;
    credential_id: string | null;
    url: string | null;
    summary: string | null;
    icon: string | null;
    orders: number;
  }[];
  settings: Record<string, unknown>;
};

export type ToastKind = "info" | "success" | "warning";

export type Toast = {
  id: string;
  message: string;
  kind: ToastKind;
};

export type ActivityId = "explorer" | "search" | "scm" | "run" | "extensions";

export type PaletteMode = "files" | "commands";

export type EditorTab = {
  id: string;
  path: string;
  sha: string | null;
  kind: TabKind;
};

export type Section = {
  id: string;
  slug: string;
  title: string;
  icon: string;
  orders: number;
};

export type Project = {
  id: string;
  repo_owner: string;
  repo_name: string;
  title_override: string | null;
  description_override: string | null;
  description: string | null;
  group_slug: string | null;
  highlights: string[];
  tags: string[];
  stars: number;
  forks: number;
  language: string | null;
  languages: Record<string, number>;
  branch: string;
  sha: string | null;
  readme_path?: string | null;
  readme_sha?: string | null;
  preview_url: string | null;
  preview_embeddable: boolean;
  orders: number;
  featured: boolean;
};

export type ProjectGroup = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  highlights: string[];
  icon: string;
  orders: number;
  featured: boolean;
};

export type TreeEntry = {
  path: string;
  type: "blob" | "tree";
  sha: string;
  size?: number;
};

export type BranchInfo = {
  default_branch: string;
  branches: { name: string; sha: string }[];
  fetched_at?: string;
};

export function repoTreeKey(repo: string, branch?: string | null): string {
  return branch ? `${repo}@${branch}` : repo;
}

export function projectDescription(
  s: {
    readmes: Record<string, string>;
    repoMeta: Record<string, { description: string | null }>;
    projects?: Project[];
  },
  repo: string,
): string {
  const override = s.projects?.find(
    (p) => `${p.repo_owner}/${p.repo_name}` === repo,
  )?.description_override;
  return override || s.readmes[repo] || s.repoMeta[repo]?.description || "";
}

export type TerminalPane = "left" | "right";

export type TerminalSession = {
  id: string;
  hist: string[];
  cwd: string;
  shell: TerminalShell;
  name?: string;};

const TERM_HIST_KEY = "vscode-term-hist";

function readTermHistory(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(TERM_HIST_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string").slice(-100)
      : [];
  } catch {
    return [];
  }
}

function writeTermHistory(hist: string[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      TERM_HIST_KEY,
      JSON.stringify(hist.slice(-100)),
    );
  } catch {
  }
}


export type BrowserTabState = {
  url: string;  hist: string[];  idx: number;  reloadKey: number;  suspended: boolean;};

const BROWSER_HISTORY_CAP = 200;

let browserSeq = 0;

export function browserTabLabel(url: string): string {
  if (!url) return "Browser";
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

export function normalizeBrowserUrl(raw: string): string | null {
  const t = raw.trim();
  if (!t || /\s/.test(t)) return null;
  if (/^https?:\/\//i.test(t)) return t;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(t)) return null;
  const host = t.split(/[/?#]/)[0];
  const local =
    /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host) ||
    /^\d{1,3}(\.\d{1,3}){3}(:\d+)?$/.test(host);
  if (local) return `http://${t}`;
  return /^(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?$/i.test(host)
    ? `https://${t}`
    : null;
}

function pushBrowserHistory(hist: string[], url: string): string[] {
  return [url, ...hist.filter((x) => x !== url)].slice(0, BROWSER_HISTORY_CAP);
}

type State = {
  sections: Section[];
  projects: Project[];
  projectGroups: ProjectGroup[];
  trees: Record<string, TreeEntry[]>;
  explorerLoading: boolean;
  setSections: (s: Section[]) => void;
  setProjects: (p: Project[]) => void;
  setProjectGroups: (g: ProjectGroup[]) => void;
  setTree: (repo: string, branch: string, tree: TreeEntry[]) => void;
  setExplorerLoading: (b: boolean) => void;

  profile: ProfileContent | null;
  setProfile: (p: ProfileContent) => void;


  activeRepo: string | null;
  branchByRepo: Record<string, string>;
  branchInfo: Record<string, BranchInfo>;
  treeBranch: Record<string, string>;
  setActiveRepo: (repo: string | null) => void;
  setBranch: (repo: string, branch: string) => void;
  setBranchInfo: (repo: string, info: BranchInfo) => void;
  setTreeBranch: (repo: string, branch: string) => void;

  readmes: Record<string, string>;
  repoMeta: Record<string, { description: string | null }>;
  setReadme: (repo: string, text: string) => void;
  setRepoMeta: (repo: string, meta: { description: string | null }) => void;

  sidebarWidth: number;  sidebarPreview: number | null;  setSidebarWidth: (w: number) => void;
  setSidebarPreview: (w: number | null) => void;

  view: ActivityId;
  showSidebar: boolean;
  paletteMode: PaletteMode | null;
  selectView: (id: ActivityId) => void;
  showView: (id: ActivityId) => void;
  toggleSidebar: () => void;
  openPalette: (mode?: PaletteMode) => void;
  closePalette: () => void;
  setPaletteMode: (mode: PaletteMode) => void;

  tabs: EditorTab[];
  activeTabId: string | null;
  activeSection: string;
  setActiveSection: (section: string) => void;
  scrollTargetSection: string | null;
  setScrollTargetSection: (target: string | null) => void;
  openTab: (t: Omit<EditorTab, "id">, activate?: boolean) => void;
  closeTab: (id: string) => void;
  setActiveTab: (id: string | null) => void;

  caret: { line: number; col: number };  setCaret: (line: number, col: number) => void;

  toasts: Toast[];
  pushToast: (message: string, kind?: ToastKind) => void;
  dismissToast: (id: string) => void;

  searchQuery: string;
  setSearchQuery: (q: string) => void;

  expanded: Record<string, boolean>;
  toggleExpanded: (key: string) => void;
  collapseAll: () => void;

  selectedPath: string | null;
  revealNonce: number;
  selectPath: (path: string | null) => void;
  revealPath: (path: string) => void;

  edits: Record<string, string>;
  commits: LocalCommit[];
  renames: Record<string, string>;
  tmpFs: Record<string, string>;
  commitMsg: string;  setCommitMsg: (msg: string) => void;
  drafts: Record<string, string>;  saveEdit: (path: string, content: string) => void;
  setDraft: (path: string, content: string) => void;
  saveDraft: (path: string) => void;
  discardDraft: (path: string) => void;
  commitLocal: (msg: string) => LocalCommit | null;
  discardEdit: (path?: string) => void;
  rename: (path: string, name: string | null) => void;
  writeTmp: (path: string, content: string) => void;
  deleteTmp: (path: string) => void;

  sessions: TerminalSession[];
  activeSessionId: string | null;
  splitSessionId: string | null;
  focusedPane: TerminalPane;
  splitRatio: number;  initTerminal: () => void;
  setActiveSession: (id: string) => void;
  setFocusedPane: (pane: TerminalPane) => void;
  spawnSession: (shell?: TerminalShell) => void;
  splitTerminal: (shell?: TerminalShell) => void;
  unsplitTerminal: () => void;
  renameSession: (id: string, name: string | null) => void;
  setSplitRatio: (ratio: number) => void;
  killSession: (id: string) => void;
  pushHist: (id: string, line: string) => void;
  setCwd: (id: string, cwd: string) => void;

  panelOpen: boolean;
  panelHeight: number;
  panelPreview: number | null;
  panelMaximized: boolean;
  togglePanel: () => void;
  closePanel: () => void;
  setPanelHeight: (h: number) => void;
  setPanelPreview: (h: number | null) => void;
  togglePanelMaximized: () => void;
  termClearNonce: number;
  clearTerminal: () => void;

  browser: Record<string, BrowserTabState>;
  browserHistory: string[];  browserFocusNonce: number;  openBrowser: (url?: string) => string;
  navigateBrowser: (id: string, url: string) => void;
  browserBack: (id: string) => void;
  browserForward: (id: string) => void;
  reloadBrowser: (id: string) => void;
  suspendBrowser: (id: string) => void;
  focusBrowserUrl: () => void;
  clearBrowserHistory: () => void;

  mdViewMode: Record<string, MarkdownViewMode>;
  setMdViewMode: (path: string, mode: MarkdownViewMode) => void;
  toggleMdView: (path: string) => void;

  mode: "dark" | "light";
  setMode: (m: "dark" | "light") => void;
};

export const ROOT_NAME = "Dharmil Gajjar";

function ancestorKeys(path: string): string[] {
  const parts = path.split("/");
  const keys = [ROOT_NAME];
  if (parts[0] === "Projects" && parts.length >= 3) {
    keys.push("projects", `Projects/${parts[1]}/${parts[2]}`);
    for (let i = 4; i < parts.length; i++) {
      keys.push(
        `Projects/${parts[1]}/${parts[2]}/${parts.slice(3, i).join("/")}`,
      );
    }
  } else if (parts[0] === "tmp") {
    keys.push("tmp");
    if (parts.length >= 3) keys.push(`tmp/${parts[1]}`);
  } else if (parts.length >= 2) {
    keys.push(parts[0]);
  }
  return keys;
}

function revealed(
  s: {
    expanded: Record<string, boolean>;
    revealNonce: number;
    projects?: Project[];
  },
  path: string,
): {
  expanded: Record<string, boolean>;
  selectedPath: string;
  revealNonce: number;
} {
  const expanded = { ...s.expanded };
  for (const k of ancestorKeys(path)) expanded[k] = true;
  const parts = path.split("/");
  if (parts[0] === "Projects" && parts.length >= 3) {
    const repo = `${parts[1]}/${parts[2]}`;
    const group = s.projects?.find(
      (p) => `${p.repo_owner}/${p.repo_name}` === repo,
    )?.group_slug;
    if (group) expanded[`Projects/${group}`] = true;
  }
  return { expanded, selectedPath: path, revealNonce: s.revealNonce + 1 };
}

export const useStore = create<State>()(
  persist(
    (set) => ({
      sections: [],
      projects: [],
      projectGroups: [],
      trees: {},
      explorerLoading: false,
      setSections: (sections) => set({ sections }),
      setProjects: (projects) =>
        set((s) => ({
          projects,
          activeRepo:
            s.activeRepo ??
            (projects[0]
              ? `${projects[0].repo_owner}/${projects[0].repo_name}`
              : null),
        })),
      setProjectGroups: (projectGroups) => set({ projectGroups }),
      setTree: (repo, branch, tree) =>
        set((s) => ({
          trees: { ...s.trees, [repoTreeKey(repo, branch)]: tree },
        })),
      setExplorerLoading: (explorerLoading) => set({ explorerLoading }),

      profile: null,
      setProfile: (profile) => set({ profile }),


      activeRepo: null,
      branchByRepo: {},
      branchInfo: {},
      treeBranch: {},
      setActiveRepo: (activeRepo) => set({ activeRepo }),
      setBranch: (repo, branch) =>
        set((s) => ({ branchByRepo: { ...s.branchByRepo, [repo]: branch } })),
      setBranchInfo: (repo, info) =>
        set((s) => ({ branchInfo: { ...s.branchInfo, [repo]: info } })),
      setTreeBranch: (repo, branch) =>
        set((s) => ({ treeBranch: { ...s.treeBranch, [repo]: branch } })),

      readmes: {},
      repoMeta: {},
      setReadme: (repo, text) =>
        set((s) => ({ readmes: { ...s.readmes, [repo]: text } })),
      setRepoMeta: (repo, meta) =>
        set((s) => ({ repoMeta: { ...s.repoMeta, [repo]: meta } })),

      sidebarWidth: 280,
      sidebarPreview: null,      setSidebarWidth: (sidebarWidth) => set({ sidebarWidth }),
      setSidebarPreview: (sidebarPreview) => set({ sidebarPreview }),

      view: "explorer",
      showSidebar: true,
      paletteMode: null,
      selectView: (id) =>
        set((s) =>
          id === s.view
            ? { showSidebar: !s.showSidebar }
            : { view: id, showSidebar: true },
        ),
      showView: (id) => set({ view: id, showSidebar: true }),
      toggleSidebar: () => set((s) => ({ showSidebar: !s.showSidebar })),
      openPalette: (mode = "files") => set({ paletteMode: mode }),
      closePalette: () => set({ paletteMode: null }),
      setPaletteMode: (paletteMode) => set({ paletteMode }),

      tabs: [],
      activeTabId: null,
      activeSection: "about",
      setActiveSection: (activeSection) => set({ activeSection }),
      scrollTargetSection: null,
      setScrollTargetSection: (scrollTargetSection) => set({ scrollTargetSection }),
      expanded: { [ROOT_NAME]: true },
      openTab: (t, activate = true) =>
        set((s) => {
          const id = `${t.kind}:${t.path}`;
          const tab = { ...t, id };
          const reveal =
            activate && t.kind === "code"
              ? revealed(s, t.path)
              : {};
          const mdViewMode =
            t.kind === "code" &&
            isMarkdownPath(t.path) &&
            s.mdViewMode[t.path] === undefined
              ? { ...s.mdViewMode, [t.path]: "preview" as const }
              : s.mdViewMode;
          if (s.tabs.some((x) => x.id === id)) {
            return activate
              ? { activeTabId: id, mdViewMode, ...reveal }
              : { mdViewMode };
          }
          return {
            tabs: [...s.tabs, tab],
            ...(activate ? { activeTabId: id } : {}),
            mdViewMode,
            ...reveal,
          };
        }),
      closeTab: (id) =>
        set((s) => {
          const closed = s.tabs.find((x) => x.id === id);
          const tabs = s.tabs.filter((x) => x.id !== id);
          const activeTabId =
            s.activeTabId === id
              ? (tabs[tabs.length - 1]?.id ?? null)
              : s.activeTabId;
          let mdViewMode = s.mdViewMode;
          if (
            closed?.kind === "code" &&
            isMarkdownPath(closed.path) &&
            !tabs.some((t) => t.path === closed.path)
          ) {
            mdViewMode = { ...s.mdViewMode };
            delete mdViewMode[closed.path];
          }
          const browser = { ...s.browser };
          delete browser[id];
          return { tabs, activeTabId, mdViewMode, browser };
        }),
      setActiveTab: (activeTabId) =>
        set((s) => {
          const tab = s.tabs.find((x) => x.id === activeTabId);
          return {
            activeTabId,
            ...(tab && tab.kind !== "browser" ? revealed(s, tab.path) : {}),
          };
        }),
      caret: { line: 0, col: 0 },      setCaret: (line, col) => set({ caret: { line, col } }),

      toasts: [],
      pushToast: (message, kind = "info") =>
        set((s) => ({
          toasts: [
            ...s.toasts,
            { id: `toast-${Date.now()}-${s.toasts.length}`, message, kind },
          ].slice(-4),
        })),
      dismissToast: (id) =>
        set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
      searchQuery: "",
      setSearchQuery: (searchQuery) => set({ searchQuery }),
      toggleExpanded: (key) =>
        set((s) => ({
          expanded: { ...s.expanded, [key]: !s.expanded[key] },
        })),
      collapseAll: () => set({ expanded: {} }),

      selectedPath: null,
      revealNonce: 0,
      selectPath: (selectedPath) => set({ selectedPath }),
      revealPath: (path) => set((s) => revealed(s, path)),

      edits: {},
      commits: [],
      renames: {},
      tmpFs: {},
      commitMsg: "",
      setCommitMsg: (commitMsg) => set({ commitMsg }),
      saveEdit: (path, content) =>
        set((s) => ({
          edits: { ...s.edits, [path]: content },
        })),
      drafts: {},
      setDraft: (path, content) =>
        set((s) => ({ drafts: { ...s.drafts, [path]: content } })),
      saveDraft: (path) => {
        const content = useStore.getState().drafts[path];
        set((s) => {
          const drafts = { ...s.drafts };
          delete drafts[path];
          if (content === undefined) return { drafts };
          return { edits: { ...s.edits, [path]: content }, drafts };
        });
        if (content !== undefined) {
          useStore.getState().pushToast("Saved locally", "success");
        }
      },
      discardDraft: (path) =>
        set((s) => {
          const drafts = { ...s.drafts };
          delete drafts[path];
          return { drafts };
        }),
      commitLocal: (msg) => {
        const files = Object.keys(useStore.getState().edits);
        if (files.length === 0) return null;
        const commit = makeLocalCommit(msg, files);
        const edits = { ...useStore.getState().edits };
        files.forEach((f) => delete edits[f]);
        set((s) => ({ commits: [commit, ...s.commits], edits }));
        useStore
          .getState()
          .pushToast(`Committed locally: ${commit.msg}`, "success");
        return commit;
      },
      discardEdit: (path) =>
        set((s) => {
          if (!path) return { edits: {} };
          const edits = { ...s.edits };
          delete edits[path];
          return { edits };
        }),
      rename: (path, name) =>
        set((s) => {
          const renames = { ...s.renames };
          if (name) renames[path] = name;
          else delete renames[path];
          return { renames };
        }),
      writeTmp: (path, content) =>
        set((s) => ({ tmpFs: { ...s.tmpFs, [path]: content } })),
      deleteTmp: (path) =>
        set((s) => {
          const tmpFs = { ...s.tmpFs };
          delete tmpFs[path];
          return { tmpFs };
        }),

      sessions: [],
      activeSessionId: null,
      splitSessionId: null,
      focusedPane: "left",
      splitRatio: 0.5,
      initTerminal: () =>
        set((s) => {
          if (s.sessions.length) return {};
          const hist = readTermHistory();
          const pwsh: TerminalSession = {
            id: "term-pwsh",
            hist: [],
            cwd: "~",
            shell: "pwsh",
          };
          const bash: TerminalSession = {
            id: "term-bash",
            hist,
            cwd: "~",
            shell: "bash",
          };
          return {
            sessions: [pwsh, bash],
            activeSessionId: bash.id,
            splitSessionId: null,
            focusedPane: "left",
          };
        }),
      setActiveSession: (id) =>
        set((s) => {
          if (!s.sessions.some((x) => x.id === id)) return {};
          if (id === s.activeSessionId) return { focusedPane: "left" };
          if (id === s.splitSessionId) return { focusedPane: "right" };
          if (!s.splitSessionId)
            return { activeSessionId: id, focusedPane: "left" };
          if (s.focusedPane === "right") return { splitSessionId: id };
          return { activeSessionId: id };
        }),
      setFocusedPane: (focusedPane) =>
        set((s) =>
          focusedPane === "right" && !s.splitSessionId ? {} : { focusedPane },
        ),
      spawnSession: (shell = "bash") =>
        set((s) => {
          const id = `term-${Date.now()}-${s.sessions.length}`;
          const session: TerminalSession = {
            id,
            hist: readTermHistory(),
            cwd: "~",
            shell,
          };
          if (!s.sessions.length) {
            return {
              sessions: [session],
              activeSessionId: id,
              splitSessionId: null,
              focusedPane: "left" as const,
              panelOpen: true,
            };
          }
          const target: TerminalPane = s.splitSessionId
            ? s.focusedPane
            : "left";
          return {
            sessions: [...s.sessions, session],
            ...(target === "right"
              ? { splitSessionId: id }
              : { activeSessionId: id }),
            focusedPane: target,
            panelOpen: true,
          };
        }),
      splitTerminal: (shell = "bash") =>
        set((s) => {
          const id = `term-${Date.now()}-${s.sessions.length}`;
          const session: TerminalSession = {
            id,
            hist: readTermHistory(),
            cwd: "~",
            shell,
          };
          if (!s.sessions.length) {
            return {
              sessions: [session],
              activeSessionId: id,
              splitSessionId: null,
              focusedPane: "left" as const,
              panelOpen: true,
            };
          }
          if (s.splitSessionId) {
            const target: TerminalPane = s.focusedPane;
            return {
              sessions: [...s.sessions, session],
              ...(target === "right"
                ? { splitSessionId: id }
                : { activeSessionId: id }),
              focusedPane: target,
              panelOpen: true,
            };
          }
          return {
            sessions: [...s.sessions, session],
            activeSessionId: s.activeSessionId ?? s.sessions[0].id,
            splitSessionId: id,
            focusedPane: "right" as const,
            panelOpen: true,
          };
        }),
      unsplitTerminal: () =>
        set({ splitSessionId: null, focusedPane: "left" }),
      renameSession: (id, name) =>
        set((s) => ({
          sessions: s.sessions.map((x) =>
            x.id === id ? { ...x, name: name?.trim() || undefined } : x,
          ),
        })),
      setSplitRatio: (ratio) =>
        set({ splitRatio: Math.min(0.8, Math.max(0.2, ratio)) }),
      killSession: (id) =>
        set((s) => {
          const sessions = s.sessions.filter((x) => x.id !== id);
          if (!sessions.length) {
            return {
              sessions,
              activeSessionId: null,
              splitSessionId: null,
              focusedPane: "left" as const,
              panelOpen: false,
            };
          }
          let activeSessionId = s.activeSessionId;
          let splitSessionId = s.splitSessionId;
          let focusedPane = s.focusedPane;
          if (!sessions.some((x) => x.id === activeSessionId)) {
            const next = [...sessions]
              .reverse()
              .find((x) => x.id !== splitSessionId);
            activeSessionId = next?.id ?? sessions[sessions.length - 1].id;
            if (activeSessionId === splitSessionId) splitSessionId = null;
          }
          if (splitSessionId === id) {
            splitSessionId =
              [...sessions]
                .reverse()
                .find((x) => x.id !== activeSessionId)?.id ?? null;
            if (!splitSessionId) focusedPane = "left";
          }
          return {
            sessions,
            activeSessionId,
            splitSessionId,
            focusedPane,
          };
        }),
      pushHist: (id, line) => {
        const session = useStore.getState().sessions.find((x) => x.id === id);
        if (!session) return;
        const hist = [...session.hist, line].slice(-100);
        writeTermHistory(hist);
        set((s) => ({
          sessions: s.sessions.map((x) => (x.id === id ? { ...x, hist } : x)),
        }));
      },
      setCwd: (id, cwd) =>
        set((s) => ({
          sessions: s.sessions.map((x) =>
            x.id === id ? { ...x, cwd } : x,
          ),
        })),

      panelOpen: false,
      panelHeight: 280,
      panelPreview: null,
      panelMaximized: false,
      togglePanel: () =>
        set((s) => {
          if (s.panelOpen) return { panelOpen: false };
          if (s.sessions.length) return { panelOpen: true };
          const id = `term-${Date.now()}`;
          return {
            panelOpen: true,
            sessions: [
              { id, hist: readTermHistory(), cwd: "~", shell: "bash" as const },
            ],
            activeSessionId: id,
            splitSessionId: null,
            focusedPane: "left" as const,
          };
        }),
      closePanel: () => set({ panelOpen: false }),
      setPanelHeight: (panelHeight) => set({ panelHeight }),
      setPanelPreview: (panelPreview) => set({ panelPreview }),
      togglePanelMaximized: () =>
        set((s) => ({
          panelMaximized: !s.panelMaximized,
          panelPreview: null,
        })),
      termClearNonce: 0,
      clearTerminal: () =>
        set((s) => ({ termClearNonce: s.termClearNonce + 1 })),

      browser: {},
      browserHistory: [],
      browserFocusNonce: 0,
      openBrowser: (url) => {
        const target = url ? normalizeBrowserUrl(url) : null;
        const id = `browser:${++browserSeq}`;
        set((s) => ({
          tabs: [
            ...s.tabs,
            { id, kind: "browser", path: target ?? "", sha: null },
          ],
          activeTabId: id,
          browser: {
            ...s.browser,
            [id]: {
              url: target ?? "",
              hist: target ? [target] : [],
              idx: target ? 0 : -1,
              reloadKey: 0,
              suspended: false,
            },
          },
          ...(target
            ? { browserHistory: pushBrowserHistory(s.browserHistory, target) }
            : {}),
        }));
        return id;
      },
      navigateBrowser: (id, url) =>
        set((s) => {
          const st = s.browser[id];
          if (!st) return {};
          const target = normalizeBrowserUrl(url);
          if (!target) return {};
          const hist = [...st.hist.slice(0, st.idx + 1), target];
          return {
            browser: {
              ...s.browser,
              [id]: {
                ...st,
                url: target,
                hist,
                idx: hist.length - 1,
                suspended: false,
              },
            },
            browserHistory: pushBrowserHistory(s.browserHistory, target),
            tabs: s.tabs.map((t) => (t.id === id ? { ...t, path: target } : t)),
          };
        }),
      browserBack: (id) =>
        set((s) => {
          const st = s.browser[id];
          if (!st || st.idx <= 0) return {};
          const idx = st.idx - 1;
          const url = st.hist[idx];
          return {
            browser: { ...s.browser, [id]: { ...st, url, idx } },
            tabs: s.tabs.map((t) => (t.id === id ? { ...t, path: url } : t)),
          };
        }),
      browserForward: (id) =>
        set((s) => {
          const st = s.browser[id];
          if (!st || st.idx >= st.hist.length - 1) return {};
          const idx = st.idx + 1;
          const url = st.hist[idx];
          return {
            browser: { ...s.browser, [id]: { ...st, url, idx } },
            tabs: s.tabs.map((t) => (t.id === id ? { ...t, path: url } : t)),
          };
        }),
      reloadBrowser: (id) =>
        set((s) => {
          const st = s.browser[id];
          if (!st || !st.url) return {};
          return {
            browser: {
              ...s.browser,
              [id]: { ...st, suspended: false, reloadKey: st.reloadKey + 1 },
            },
          };
        }),
      suspendBrowser: (id) =>
        set((s) => {
          const st = s.browser[id];
          if (!st || !st.url) return {};
          return { browser: { ...s.browser, [id]: { ...st, suspended: true } } };
        }),
      focusBrowserUrl: () =>
        set((s) => ({ browserFocusNonce: s.browserFocusNonce + 1 })),
      clearBrowserHistory: () => set({ browserHistory: [] }),

      mdViewMode: {},
      setMdViewMode: (path, mode) =>
        set((s) => ({
          mdViewMode: { ...s.mdViewMode, [path]: mode },
        })),
      toggleMdView: (path) =>
        set((s) => {
          const current = s.mdViewMode[path] ?? "preview";
          return {
            mdViewMode: {
              ...s.mdViewMode,
              [path]: current === "preview" ? "source" : "preview",
            },
          };
        }),

      mode: "dark",
      setMode: (mode) => set({ mode }),
    }),
    {
      name: "vscode-local-v1",
      storage: createJSONStorage(() =>
        typeof window === "undefined" ? noopStorage : localStorage,
      ),
      partialize: (s) => ({
        edits: s.edits,
        commits: s.commits,
        renames: s.renames,
        tmpFs: s.tmpFs,
        mode: s.mode,
        sidebarWidth: s.sidebarWidth,
        browserHistory: s.browserHistory,
      }),
      skipHydration: true,
    },
  ),
);

if (typeof window !== "undefined") {
  void useStore.persist.rehydrate();
}

export const isDirty = (
  edits: Record<string, string>,
  path: string,
): boolean => isEdited(path, edits);

export const hasChanges = (
  path: string,
  edits: Record<string, string>,
  drafts: Record<string, string>,
): boolean => edits[path] !== undefined || drafts[path] !== undefined;

export const displayContent = (
  path: string,
  edits: Record<string, string>,
  cached: string,
): string => resolveContent(path, edits, cached);

export const dirtyCount = (edits: Record<string, string>): number =>
  Object.keys(edits).length;

export const viewCommits = (
  local: LocalCommit[],
  real: RealCommit[],
): ViewCommit[] => mergeCommits(local, real);
