"use client";

import type { ComponentProps, ReactNode } from "react";
import ActivityBar from "./ActivityBar";
import Section from "./Section";
import SideBar from "./SideBar";

type PrimarySideBarProps = ComponentProps<typeof ActivityBar> & {
  title?: string;
  onOverflow?: () => void;
  children?: ReactNode;
};

export default function PrimarySideBar({
  title,
  onOverflow,
  children,
  ...activity
}: PrimarySideBarProps) {
  return (
    <Section
      orientation="row"
      label="Primary side bar"
      className="shrink-0 bg-vscode-side"
    >
      <ActivityBar {...activity} />
      <SideBar title={title} onOverflow={onOverflow}>
        {children}
      </SideBar>
    </Section>
  );
}
