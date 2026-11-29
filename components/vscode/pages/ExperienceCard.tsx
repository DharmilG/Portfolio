"use client";

// ExperienceCard — the experience-specific content shown inside the reusable
// ExpandableCard surface. Phase achievements render as reusable detail cards.
import { useMemo } from "react";
import type { Experience } from "@/lib/store";
import Codicon from "../Codicon";
import ExpandableCard from "../ExpandableCard";
import SkillIcon from "../SkillIcon";

type DetailItem = {
  id: string;
  lead: string;
  body: string;
  tags: string[];
};

type PhaseGroup = {
  id: string;
  label?: string;
  title?: string;
  summary?: string;
  items: DetailItem[];
};

export default function ExperienceCard({ experience }: { experience: Experience }) {
  const groups = useMemo<PhaseGroup[]>(() => {
    const phases = experience.phases ?? [];
    if (phases.length === 0) {
      return [
        {
          id: `${experience.id}-highlights`,
          items: (experience.highlights ?? []).map((body, index) => ({
            id: `${experience.id}-highlight-${index}`,
            lead: `Highlight ${index + 1}`,
            body,
            tags: experience.tags ?? [],
          })),
        },
      ];
    }

    return phases.map((phase, phaseIndex) => ({
      id: `${experience.id}-phase-${phaseIndex}`,
      label: phase.label,
      title: phase.title,
      summary: phase.summary,
      items: phase.achievements.map((achievement, achievementIndex) => ({
        id: `${experience.id}-phase-${phaseIndex}-achievement-${achievementIndex}`,
        lead: achievement.lead,
        body: achievement.body,
        tags:
          achievement.tags && achievement.tags.length > 0
            ? achievement.tags
            : phase.tags ?? [],
      })),
    }));
  }, [experience]);

  const linkLabel = experience.url?.includes("theunpluggedwear.com")
    ? "Check project"
    : "Visit company";

  return (
    <ExpandableCard
      title={experience.company}
      subtitle={
        <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="whitespace-nowrap">{experience.role}</span>
          <span className="text-vscode-dim">·</span>
          <span className="whitespace-nowrap">{experience.period}</span>
        </span>
      }
      summary={experience.summary}
      tags={experience.tags ?? []}
      icon="briefcase"
      iconClassName="text-[#60a5fa]"
      meta={
        <span className="flex items-center gap-3">
          {experience.url ? (
            <a
              href={experience.url}
              target="_blank"
              rel="noopener noreferrer"
              title={linkLabel}
              aria-label={linkLabel}
              className="inline-flex items-center gap-1 text-page-micro text-vscode-quick-match hover:underline"
            >
              <Codicon name="link-external" size={12} />
              <span className="hidden sm:inline">{linkLabel}</span>
            </a>
          ) : null}
          {experience.location ? (
            <span className="hidden items-center gap-1 text-page-micro text-vscode-dim sm:inline-flex">
              <Codicon name="location" size={13} />
              <span>{experience.location}</span>
            </span>
          ) : null}
        </span>
      }
    >
      <div className="space-y-4">
        {groups.map((group) => (
          <div key={group.id} className="space-y-2.5">
            {group.title ? (
              <div className="rounded-control border border-vscode-border/60 bg-vscode-side/70 px-3 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  {group.label ? (
                    <span className="rounded-full border border-vscode-accent/40 bg-vscode-accent/15 px-2 py-0.5 text-page-micro font-semibold tracking-wide text-vscode-quick-match">
                      {group.label}
                    </span>
                  ) : null}
                  <h3 className="text-page-meta font-semibold text-vscode-fg-active">
                    {group.title}
                  </h3>
                </div>
                {group.summary ? (
                  <p className="mt-1.5 text-page-micro leading-relaxed text-vscode-dim">
                    {group.summary}
                  </p>
                ) : null}
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {group.items.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-control border border-vscode-page-border bg-vscode-page-card p-4 transition-colors hover:border-vscode-accent/50 hover:bg-vscode-page-card-hover"
                >
                  <div>
                    <h4 className="text-page-body font-bold text-vscode-fg-active">
                      {item.lead}
                    </h4>
                    <p className="mt-1.5 text-page-meta leading-relaxed text-vscode-muted">
                      {item.body}
                    </p>
                  </div>
                  {item.tags.length > 0 ? (
                    <div className="mt-3 flex flex-wrap gap-1.5 border-t border-vscode-border/30 pt-2.5">
                      {item.tags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center gap-1 rounded-control border border-vscode-page-border bg-vscode-page-chip px-2 py-0.5 text-page-micro font-medium text-vscode-dim"
                        >
                          <SkillIcon name={tag} size={12} />
                          <span>{tag}</span>
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </ExpandableCard>
  );
}
