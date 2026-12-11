"use client";

import { CheckCircle2, Circle } from "lucide-react";
import type { BusinessProfile } from "@/lib/types";
import { buildKeywordResearchBrief } from "@/lib/keyword-research";

interface KeywordResearchPanelProps {
  business: BusinessProfile;
  placesKey: boolean;
  modelConfigured: boolean;
}

export function KeywordResearchPanel({
  business,
  placesKey,
  modelConfigured,
}: KeywordResearchPanelProps) {
  const brief = buildKeywordResearchBrief(business, { placesKey, modelConfigured });

  return (
    <section className="ledger-card overflow-hidden">
      <div className="px-5 py-3.5 border-b border-[var(--rule)] bg-[var(--map-soft)] flex items-start justify-between gap-3">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--map)]">
            Research
          </div>
          <h3 className="mt-0.5 font-[family-name:var(--font-display)] text-base font-semibold text-ink">
            What this listing can rank for
          </h3>
        </div>
        <span className="shrink-0 text-[11px] font-mono text-[var(--map)] bg-paper-elevated border border-[rgba(29,78,137,0.22)] rounded-[3px] px-2 py-1">
          Coverage only
        </span>
      </div>

      <div className="px-5 py-4 space-y-4">
        <p className="text-sm text-ink-secondary leading-relaxed">{brief.summary}</p>

        {brief.phrases.length > 0 && (
          <ul className="flex flex-wrap gap-1.5">
            {brief.phrases.map((phrase) => (
              <li key={phrase.phrase}>
                <span
                  title={phrase.placement}
                  className={`inline-flex items-center h-7 px-2 text-xs rounded-[3px] border ${
                    phrase.covered
                      ? "bg-[var(--signal-soft)] text-[var(--signal)] border-[rgba(15,107,74,0.22)]"
                      : "bg-[var(--map-soft)] text-[var(--map)] border-[rgba(29,78,137,0.22)]"
                  }`}
                >
                  {phrase.phrase}
                </span>
              </li>
            ))}
          </ul>
        )}

        <ul className="divide-y divide-[var(--rule)] border-t border-[var(--rule)]">
          {brief.needs.map((need) => (
            <li key={need.id} className="py-2.5 flex items-start gap-2.5">
              {need.ready ? (
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-[var(--signal)]" />
              ) : (
                <Circle className="w-4 h-4 mt-0.5 shrink-0 text-[var(--star)]" />
              )}
              <div className="min-w-0">
                <div className="text-sm font-medium text-ink">{need.label}</div>
                <p className="text-xs text-ink-tertiary leading-relaxed">{need.detail}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
