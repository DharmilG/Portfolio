import type { ReactNode } from "react";

type SectionProps = {
  orientation?: "row" | "col";
  label?: string;
  className?: string;
  children?: ReactNode;
};

export default function Section({
  orientation = "col",
  label,
  className = "",
  children,
}: SectionProps) {
  return (
    <section
      aria-label={label}
      className={`flex min-h-0 min-w-0 ${orientation === "row" ? "flex-row" : "flex-col"} overflow-hidden rounded-section border border-vscode-border ${className}`}
    >
      {children}
    </section>
  );
}
