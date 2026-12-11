"use client";

import { History } from "lucide-react";
import type { ActivityLogEntry } from "@/lib/types";

export function ActivityLedgerTab({
  activities,
}: {
  activities: ActivityLogEntry[];
}) {
  return (
    <div className="ledger-card overflow-hidden animate-enter">
      <div className="px-5 py-4 border-b border-[var(--rule)] bg-paper-recessed flex items-center justify-between">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-[var(--signal)]" />
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold text-ink">
              Proof-of-Work Activity Ledger
            </h2>
            <p className="text-xs text-ink-tertiary">
              Immutable timeline of audits, profile updates, review replies,
              posts, and Google sync results.
            </p>
          </div>
        </div>
        <span className="text-xs font-mono text-ink-muted tabular-nums">
          {activities.length} events
        </span>
      </div>

      {activities.length === 0 ? (
        <div className="p-8 text-center text-sm text-ink-tertiary">
          No actions logged yet. Run an audit or apply a fix to start the
          activity trail.
        </div>
      ) : (
        <ul className="divide-y divide-[var(--rule)]">
          {activities.map((entry) => (
            <li
              key={entry.id}
              className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-paper/60"
            >
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded-[4px] border ${
                      entry.actor === "gbp_sync"
                        ? "bg-[var(--signal-soft)] text-[var(--signal)] border-[rgba(15,107,74,0.22)]"
                        : entry.actor === "agent"
                          ? "bg-[var(--map-soft)] text-[var(--map)] border-[rgba(29,78,137,0.22)]"
                          : "bg-paper-recessed text-ink-secondary border-[var(--rule)]"
                    }`}
                  >
                    {entry.actor.replace("_", " ")}
                  </span>
                  <span className="text-sm font-medium text-ink">
                    {entry.summary}
                  </span>
                </div>
                {entry.detail && (
                  <p className="text-xs text-ink-tertiary">{entry.detail}</p>
                )}
              </div>
              <time className="text-[11px] font-mono text-ink-muted shrink-0 tabular-nums">
                {new Date(entry.createdAt).toLocaleString()}
              </time>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
