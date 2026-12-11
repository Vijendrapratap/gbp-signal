"use client";

import { ArrowUpRight, Building2, CheckCircle2, ShieldAlert } from "lucide-react";
import type { FleetClientSummary } from "@/lib/db";

interface FleetOverviewTabProps {
  fleet: FleetClientSummary[];
  activeBusinessId: string;
  onSelectBusiness: (id: string) => Promise<void>;
  onOpenIntake: () => void;
}

export function FleetOverviewTab({
  fleet,
  activeBusinessId,
  onSelectBusiness,
  onOpenIntake,
}: FleetOverviewTabProps) {
  const avgScore =
    fleet.length > 0
      ? Math.round(
          fleet.reduce((sum, item) => sum + (item.score ?? 0), 0) / fleet.length
        )
      : 0;
  const totalPendingFixes = fleet.reduce(
    (sum, item) => sum + item.pendingFixesCount,
    0
  );
  const totalUnanswered = fleet.reduce(
    (sum, item) => sum + item.unansweredReviewsCount,
    0
  );

  return (
    <div className="space-y-4 animate-enter">
      {/* Fleet Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="ledger-card p-4">
          <div className="text-[11px] font-mono uppercase text-ink-tertiary">
            Managed Locations
          </div>
          <div className="font-[family-name:var(--font-display)] text-2xl font-bold tabular-nums text-ink mt-1">
            {fleet.length}
          </div>
        </div>
        <div className="ledger-card p-4">
          <div className="text-[11px] font-mono uppercase text-ink-tertiary">
            Avg Completeness
          </div>
          <div className="font-[family-name:var(--font-display)] text-2xl font-bold tabular-nums text-[var(--signal)] mt-1">
            {avgScore}/100
          </div>
        </div>
        <div className="ledger-card p-4">
          <div className="text-[11px] font-mono uppercase text-ink-tertiary">
            Pending Fixes Across Fleet
          </div>
          <div className="font-[family-name:var(--font-display)] text-2xl font-bold tabular-nums text-[var(--warn)] mt-1">
            {totalPendingFixes}
          </div>
        </div>
        <div className="ledger-card p-4">
          <div className="text-[11px] font-mono uppercase text-ink-tertiary">
            Reviews Awaiting Reply
          </div>
          <div className="font-[family-name:var(--font-display)] text-2xl font-bold tabular-nums text-[var(--critical)] mt-1">
            {totalUnanswered}
          </div>
        </div>
      </div>

      {/* Fleet Table */}
      <div className="ledger-card overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--rule)] bg-paper-recessed flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[var(--signal)]" />
            <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold text-ink">
              Client Fleet Queue
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenIntake}
            className="btn-transition h-8 px-3 text-xs font-medium text-white bg-[var(--signal)] hover:bg-[var(--signal-hover)] rounded-[6px] cursor-pointer self-start sm:self-auto"
          >
            + Onboard Client
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--rule)] text-[11px] font-mono uppercase text-ink-tertiary bg-paper">
                <th className="py-3 px-4">Business</th>
                <th className="py-3 px-3">Verification</th>
                <th className="py-3 px-3 text-right">Score</th>
                <th className="py-3 px-3 text-right">Pending Fixes</th>
                <th className="py-3 px-3 text-right">Open Reviews</th>
                <th className="py-3 px-3 text-right">Posts (30d)</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--rule)]">
              {fleet.map((row) => {
                const isActive = row.business.id === activeBusinessId;
                const verified = Boolean(
                  row.business.isVerified || row.business.gbpLocationName
                );

                return (
                  <tr
                    key={row.business.id}
                    className={
                      isActive ? "bg-[var(--signal-soft)]" : "hover:bg-paper"
                    }
                  >
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-sm text-ink">
                        {row.business.name}
                      </div>
                      <div className="text-[11px] text-ink-tertiary">
                        {row.business.primaryCategory} ·{" "}
                        {[row.business.city, row.business.state]
                          .filter(Boolean)
                          .join(", ") || "No city"}
                      </div>
                    </td>
                    <td className="py-3.5 px-3">
                      {verified ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--signal)]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Verified
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--warn)]">
                          <ShieldAlert className="w-3.5 h-3.5" />
                          Unconfirmed
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono font-semibold tabular-nums text-ink">
                      {row.score ?? "—"}/100 ({row.grade})
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums">
                      {row.pendingFixesCount}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums">
                      {row.unansweredReviewsCount}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums">
                      {row.publishedPosts30d}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onSelectBusiness(row.business.id)}
                        className="btn-transition inline-flex items-center gap-1 h-8 px-3 text-xs font-medium bg-paper-elevated hover:bg-paper-recessed border border-[var(--rule-strong)] rounded-[6px] text-ink cursor-pointer"
                      >
                        <span>{isActive ? "Active" : "Open Desk"}</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
