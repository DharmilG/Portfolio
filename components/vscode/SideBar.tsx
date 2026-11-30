"use client";

import type { ReactNode } from "react";
import { useStore } from "@/lib/store";
import ViewActionButton from "./ViewActionButton";

type SideBarProps = {
  title?: string;
  onOverflow?: () => void;
  children?: ReactNode;
};

export default function SideBar({
  title = "Explorer",
  onOverflow,
  children,
}: SideBarProps) {
  const sidebarWidth = useStore((s) => s.sidebarWidth);
  const sidebarPreview = useStore((s) => s.sidebarPreview);
  return (
    <aside
      style={{ width: sidebarPreview ?? sidebarWidth }}
      className="group/pane flex shrink-0 flex-col bg-vscode-side text-vscode-fg"
    >
      <div className="flex h-9 shrink-0 items-center justify-between pl-4 pr-[4px] text-[11px] font-medium tracking-normal text-vscode-emphasis">
        <span>{title}</span>
        <div className="flex items-center">
          <ViewActionButton
            icon="more"
            label="Views and More Actions..."
            align="end"
            onClick={onOverflow}
          />
        </div>
      </div>
      {
}
      <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto">
        {children}
      </div>
    </aside>
  );
}
