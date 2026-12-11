"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarCheck2,
  CheckCircle2,
  ChevronDown,
  Search,
  Trophy,
} from "lucide-react";
import type { AuditPillarId, AuditReport, AuditSeverity } from "@/lib/types";
import { SeverityBadge, StatusPill } from "./ui-primitives";

interface AuditFindingsTabProps {
  audit: AuditReport;
  selectedPillar: AuditPillarId | "all";
  onJumpToFixes: () => void;
}

type CompMetric = "reviews" | "photosCount" | "categoriesCount" | "postsLast30d";

const METRIC_LABELS: Record<CompMetric, string> = {
  reviews: "Reviews",
  photosCount: "Photos",
  categoriesCount: "Categories",
  postsLast30d: "Posts (30d)",
};

export function AuditFindingsTab({
  audit,
  selectedPillar,
  onJumpToFixes,
}: AuditFindingsTabProps) {
  const [statusFilter, setStatusFilter] = useState<"all" | "gaps" | "passed">(
    "gaps"
  );
  const [severityFilter, setSeverityFilter] = useState<AuditSeverity | "all">(
    "all"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedIssueIds, setExpandedIssueIds] = useState<Set<string>>(
    () => new Set()
  );
  const [compMetric, setCompMetric] = useState<CompMetric>("reviews");
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>(
    () => {
      const init: Record<string, boolean> = {};
      for (const s of audit.roadmap) {
        init[s.id] = Boolean(s.completed);
      }
      return init;
    }
  );

  const visibleIssues = audit.issues.filter((issue) => {
    if (selectedPillar !== "all" && issue.pillar !== selectedPillar) return false;
    if (statusFilter === "gaps" && issue.status === "passed") return false;
    if (statusFilter === "passed" && issue.status !== "passed") return false;
    if (severityFilter !== "all" && issue.severity !== severityFilter)
      return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        issue.title.toLowerCase().includes(q) ||
        issue.detail.toLowerCase().includes(q) ||
        issue.recommendation.toLowerCase().includes(q)
      );
    }
    return true;
  });

  function toggleExpand(id: string) {
    setExpandedIssueIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const maxCompValue = Math.max(
    1,
    ...audit.competitorBenchmarks.map((c) => Number(c[compMetric]))
  );
  const completedStepsCount = audit.roadmap.filter(
    (s) => checkedSteps[s.id] ?? s.completed
  ).length;

  return (
    <div className="space-y-6 animate-enter">
      {/* Audit Findings Ledger */}
      <div className="ledger-card overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--rule)] bg-paper-recessed space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold text-ink">
                Profile Audit &amp; Missing Ranking Signals
              </h2>
              <p className="text-xs text-ink-tertiary">
                Showing {visibleIssues.length} checks
                {selectedPillar !== "all" ? ` in ${selectedPillar}` : ""} — click
                any row to expand recommendations.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  {
                    id: "gaps",
                    label: `Missing / Gaps (${audit.missingPointsCount})`,
                  },
                  { id: "all", label: `All (${audit.issues.length})` },
                  {
                    id: "passed",
                    label: `Verified (${audit.issues.length - audit.missingPointsCount})`,
                  },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setStatusFilter(opt.id)}
                  className={`btn-transition px-3 py-1.5 text-xs font-medium rounded-[6px] border cursor-pointer ${
                    statusFilter === opt.id
                      ? "bg-ink text-paper border-ink"
                      : "bg-paper-elevated text-ink-secondary border-[var(--rule)] hover:bg-paper-inset"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Search & Severity Filter Strip */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter checks by keyword (e.g. categories, UTM, reviews, schema)..."
                className="w-full h-8 pl-8 pr-3 text-xs bg-paper-elevated border border-[var(--rule)] rounded-[6px] text-ink focus:outline-none focus:border-[var(--signal)]"
              />
            </div>
            <div className="flex items-center gap-1">
              {(["all", "critical", "high", "medium", "low"] as const).map(
                (sev) => (
                  <button
                    key={sev}
                    type="button"
                    onClick={() => setSeverityFilter(sev)}
                    className={`btn-transition px-2.5 h-8 text-[11px] font-mono uppercase rounded-[6px] border cursor-pointer ${
                      severityFilter === sev
                        ? "bg-[var(--signal-soft)] text-[var(--signal)] border-[var(--signal)] font-medium"
                        : "bg-paper-elevated text-ink-tertiary border-[var(--rule)] hover:text-ink"
                    }`}
                  >
                    {sev}
                  </button>
                )
              )}
            </div>
          </div>
        </div>

        <div className="divide-y divide-[var(--rule)]">
          {visibleIssues.length === 0 ? (
            <div className="p-8 text-center text-sm text-ink-tertiary">
              No checks match the active filters.
            </div>
          ) : (
            visibleIssues.map((issue) => {
              const expanded =
                expandedIssueIds.has(issue.id) || issue.severity === "critical";
              return (
                <div
                  key={issue.id}
                  className="p-4 sm:px-5 hover:bg-paper/70 transition-colors"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => toggleExpand(issue.id)}
                      className="text-left flex items-start gap-2.5 flex-1 min-w-0 cursor-pointer"
                    >
                      <ChevronDown
                        className={`w-4 h-4 text-ink-muted shrink-0 mt-0.5 transition-transform duration-200 ${
                          expanded ? "rotate-180" : ""
                        }`}
                      />
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <SeverityBadge severity={issue.severity} />
                          <StatusPill status={issue.status} />
                          <span className="text-sm font-semibold text-ink">
                            {issue.title}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-ink-secondary">
                          {issue.detail}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-3 shrink-0 pl-6 md:pl-0">
                      {issue.pointsLost > 0 ? (
                        <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[var(--critical)] bg-[var(--critical-soft)] px-2.5 py-1 rounded-[5px] tabular-nums">
                          <AlertTriangle className="w-3.5 h-3.5" />-
                          {issue.pointsLost} pts
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-mono text-xs font-medium text-[var(--signal)] bg-[var(--signal-soft)] px-2.5 py-1 rounded-[5px]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Full Score
                        </span>
                      )}

                      {issue.status !== "passed" && (
                        <button
                          type="button"
                          onClick={onJumpToFixes}
                          className="btn-transition inline-flex items-center gap-1 h-8 px-2.5 text-xs font-medium text-[var(--signal)] bg-[var(--signal-soft)] hover:bg-[var(--signal)] hover:text-white rounded-[5px] cursor-pointer"
                        >
                          Fix
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {expanded && (
                    <div className="mt-3 ml-6 p-3 bg-paper-recessed rounded-[6px] border border-[var(--rule)] space-y-1.5 text-xs">
                      <div className="text-ink-secondary">
                        <strong className="font-medium text-ink">
                          Ranking Impact:
                        </strong>{" "}
                        {issue.impact}
                      </div>
                      {issue.status !== "passed" && (
                        <div className="text-[var(--signal)] font-medium">
                          Agent Recommendation: {issue.recommendation}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Interactive Competitor Comparison + Keyword Gap Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Visual Competitor Bar Radar */}
        <div className="ledger-card overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--rule)] bg-paper-recessed flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[var(--signal)]" />
              <h3 className="font-[family-name:var(--font-display)] text-base font-semibold text-ink">
                Category Benchmark (Illustrative)
              </h3>
            </div>
            <div className="inline-flex p-0.5 bg-paper-inset rounded-[6px] border border-[var(--rule)]">
              {(Object.keys(METRIC_LABELS) as CompMetric[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setCompMetric(m)}
                  className={`px-2 py-1 text-[11px] font-medium rounded-[4px] cursor-pointer transition-colors ${
                    compMetric === m
                      ? "bg-paper-elevated text-ink shadow-xs"
                      : "text-ink-tertiary hover:text-ink"
                  }`}
                >
                  {METRIC_LABELS[m]}
                </button>
              ))}
            </div>
          </div>

          <div className="p-5 space-y-4">
            {audit.competitorBenchmarks.map((comp, idx) => {
              const isSelf = idx === audit.competitorBenchmarks.length - 1;
              const val = Number(comp[compMetric]);
              const pct = Math.max(8, Math.round((val / maxCompValue) * 100));

              return (
                <div key={comp.name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-[4px] bg-paper-recessed border border-[var(--rule)] text-ink-secondary">
                        #{comp.estimatedPackRank}
                      </span>
                      <span
                        className={`truncate ${
                          isSelf
                            ? "font-semibold text-[var(--signal)]"
                            : "font-medium text-ink"
                        }`}
                      >
                        {comp.name} {isSelf && "(You)"}
                      </span>
                    </div>
                    <span className="font-mono text-xs font-semibold tabular-nums text-ink">
                      {val} · {comp.rating.toFixed(1)}★
                    </span>
                  </div>
                  <div className="h-2.5 w-full bg-paper-recessed rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-[width] duration-300 ease-[cubic-bezier(0.2,0,0,1)] ${
                        isSelf ? "bg-[var(--signal)]" : "bg-ink/35"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Keyword Opportunity Matrix */}
        <div className="ledger-card overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--rule)] bg-paper-recessed flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Search className="w-4 h-4 text-[var(--signal)]" />
              <h3 className="font-[family-name:var(--font-display)] text-base font-semibold text-ink">
                Local Keyword Gap Matrix
              </h3>
            </div>
            <span className="text-[11px] font-mono text-ink-muted">
              {
                audit.keywordOpportunities.filter((k) => k.presentInProfile)
                  .length
              }
              /{audit.keywordOpportunities.length} Indexed
            </span>
          </div>
          <div className="divide-y divide-[var(--rule)]">
            {audit.keywordOpportunities.map((kw) => (
              <div
                key={kw.keyword}
                className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-paper/70 transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-ink truncate">
                      {kw.keyword}
                    </span>
                    <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 bg-paper-recessed border border-[var(--rule)] rounded-[4px] text-ink-tertiary">
                      {kw.intent.replace("_", " ")}
                    </span>
                    <span className="text-[10px] font-mono text-ink-muted">
                      Vol: {kw.estimatedMonthlyDemand}
                    </span>
                  </div>
                  <p className="text-xs text-ink-tertiary mt-0.5 truncate">
                    {kw.recommendedPlacement}
                  </p>
                </div>
                <span
                  className={`shrink-0 text-[11px] font-mono px-2 py-0.5 rounded-[5px] border ${
                    kw.presentInProfile
                      ? "bg-[var(--signal-soft)] text-[var(--signal)] border-[rgba(15,107,74,0.22)]"
                      : "bg-[var(--warn-soft)] text-[var(--warn)] border-[rgba(180,83,9,0.22)]"
                  }`}
                >
                  {kw.presentInProfile ? "Indexed" : "Missing"}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive 30-Day Local SEO Execution Roadmap */}
      <div className="ledger-card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--rule)] bg-paper-recessed flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarCheck2 className="w-4 h-4 text-[var(--signal)]" />
            <h3 className="font-[family-name:var(--font-display)] text-base font-semibold text-ink">
              30-Day Local SEO Action Checklist
            </h3>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="w-28 h-2 bg-paper-inset rounded-full overflow-hidden">
              <div
                className="h-full bg-[var(--signal)] transition-[width] duration-300"
                style={{
                  width: `${Math.round(
                    (completedStepsCount / Math.max(1, audit.roadmap.length)) *
                      100
                  )}%`,
                }}
              />
            </div>
            <span className="text-[11px] font-mono text-ink-secondary tabular-nums">
              {completedStepsCount}/{audit.roadmap.length} done
            </span>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-[var(--rule)]">
          {audit.roadmap.map((step) => {
            const done = checkedSteps[step.id] ?? Boolean(step.completed);
            return (
              <button
                key={step.id}
                type="button"
                onClick={() =>
                  setCheckedSteps((prev) => ({ ...prev, [step.id]: !done }))
                }
                className="bg-paper-elevated hover:bg-paper text-left p-4 space-y-2 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--signal)] font-semibold">
                    {step.week} · {step.category}
                  </span>
                  <span className="text-[11px] font-mono text-ink-muted">
                    {step.effort} · {step.impact}
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <span
                    className={`w-4 h-4 rounded-[4px] border inline-flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                      done
                        ? "bg-[var(--signal)] border-[var(--signal)] text-white"
                        : "border-[var(--rule-strong)] bg-paper"
                    }`}
                  >
                    {done && <CheckCircle2 className="w-3 h-3" />}
                  </span>
                  <h4
                    className={`text-sm font-semibold leading-snug ${
                      done ? "line-through text-ink-muted" : "text-ink"
                    }`}
                  >
                    {step.title}
                  </h4>
                </div>
                <p className="text-xs text-ink-secondary leading-relaxed pl-6">
                  {step.actionDetail}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
