"use client";

import { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  Globe,
  MapPin,
  Phone,
  ShieldAlert,
  Sparkles,
  Star,
} from "lucide-react";
import type {
  AgentFix,
  AuditPillarId,
  AuditReport,
  BusinessProfile,
} from "@/lib/types";

interface ScoreLedgerProps {
  business: BusinessProfile;
  audit: AuditReport | null;
  fixes: AgentFix[];
  selectedPillar: AuditPillarId | "all";
  onSelectPillar: (pillar: AuditPillarId | "all") => void;
  onJumpToFixes: () => void;
}

function parseJsonArray(raw: string, fallback: string[]): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : fallback;
  } catch {
    return fallback;
  }
}

export function ScoreLedger({
  business,
  audit,
  fixes,
  selectedPillar,
  onSelectPillar,
  onJumpToFixes,
}: ScoreLedgerProps) {
  const [previewMode, setPreviewMode] = useState<"current" | "optimized">(
    "current"
  );

  const score = audit?.overallScore ?? 0;
  const grade = audit?.grade ?? "—";
  const missingCount = audit?.missingPointsCount ?? 0;
  const pendingFixes = fixes.filter((f) => f.status === "pending");
  const totalLift = pendingFixes.reduce(
    (sum, f) => sum + f.estimatedScoreLift,
    0
  );
  const projectedScore = Math.min(98, score + totalLift);

  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (score / 100) * circumference;

  const scoreStroke =
    score >= 80
      ? "var(--signal)"
      : score >= 60
        ? "var(--warn)"
        : "var(--critical)";

  const scoreTextTone =
    score >= 80
      ? "text-[var(--signal)]"
      : score >= 60
        ? "text-[var(--warn)]"
        : "text-[var(--critical)]";

  // Build simulated "After Fixes" preview values
  const fixDesc = pendingFixes.find((f) => f.fieldName === "description");
  const fixCats = pendingFixes.find(
    (f) => f.fieldName === "secondaryCategories"
  );
  const fixAttrs = pendingFixes.find((f) => f.fieldName === "attributes");
  const fixHours = pendingFixes.find((f) => f.fieldName === "hours");

  const previewDescription =
    previewMode === "optimized" && fixDesc
      ? fixDesc.proposedValue
      : business.description;
  const previewCategories =
    previewMode === "optimized" && fixCats
      ? parseJsonArray(fixCats.proposedValue, business.secondaryCategories)
      : business.secondaryCategories;
  const previewAttributes =
    previewMode === "optimized" && fixAttrs
      ? parseJsonArray(fixAttrs.proposedValue, business.attributes)
      : business.attributes;
  const previewHoursCount =
    previewMode === "optimized" && fixHours
      ? 7
      : Object.keys(business.hours).length;

  return (
    <section className="ledger-card overflow-hidden animate-enter">
      {/* Top Interactive Dossier + Radial Gauge + Live Maps Preview */}
      <div className="survey-grid-bg p-5 sm:p-6 border-b border-[var(--rule)]">
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left 7 cols: Business Identity + Radial Score + Actions */}
          <div className="xl:col-span-7 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-start gap-5">
              {/* Animated SVG Radial Gauge */}
              <div className="relative shrink-0 w-28 h-28 bg-paper-elevated rounded-full shadow-[var(--shadow-card)] flex items-center justify-center">
                <svg
                  className="w-28 h-28 -rotate-90"
                  viewBox="0 0 100 100"
                  aria-hidden="true"
                >
                  <circle
                    cx="50"
                    cy="50"
                    r={radius}
                    fill="none"
                    stroke="var(--paper-inset)"
                    strokeWidth="7"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r={radius}
                    fill="none"
                    stroke={scoreStroke}
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                    className="transition-[stroke-dashoffset,stroke] duration-500 ease-[cubic-bezier(0.2,0,0,1)]"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span
                    className={`font-[family-name:var(--font-display)] text-3xl font-bold tabular-nums leading-none ${scoreTextTone}`}
                  >
                    {score}
                  </span>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-ink-muted mt-1 text-center leading-tight">
                    Completeness
                    <br />
                    Grade {grade}
                  </span>
                </div>
              </div>

              {/* Identity & Executive Diagnosis */}
              <div className="space-y-2 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-mono uppercase tracking-wider bg-paper-elevated border border-[var(--rule-strong)] rounded-[5px] text-ink-secondary">
                    {business.primaryCategory}
                  </span>
                  {business.isVerified ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-[var(--signal)] bg-[var(--signal-soft)] rounded-[5px]">
                      <CheckCircle2 className="w-3 h-3" />
                      Verified
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-[var(--critical)] bg-[var(--critical-soft)] rounded-[5px]">
                      <ShieldAlert className="w-3 h-3" />
                      Unverified
                    </span>
                  )}
                  {pendingFixes.length > 0 && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono font-medium text-[var(--signal)] bg-paper-elevated border border-[rgba(15,107,74,0.25)] rounded-[5px]">
                      Projected: {score} → ~{projectedScore}/100
                    </span>
                  )}
                </div>

                <h1 className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-semibold tracking-tight text-ink text-balance">
                  {business.name}
                </h1>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-secondary">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-ink-muted" />
                    {[
                      business.address,
                      business.city,
                      business.state,
                      business.postalCode,
                    ]
                      .filter(Boolean)
                      .join(", ") ||
                      business.serviceArea ||
                      "No address"}
                  </span>
                  {business.phone && (
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Phone className="w-3.5 h-3.5 text-ink-muted" />
                      {business.phone}
                    </span>
                  )}
                  {business.website && (
                    <a
                      href={business.website}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[var(--signal)] hover:underline font-mono truncate max-w-[230px]"
                    >
                      <Globe className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {business.website.replace(/^https?:\/\//, "")}
                      </span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  )}
                </div>
              </div>
            </div>

            {audit && (
              <div className="bg-paper-elevated/90 border border-[var(--rule)] rounded-[8px] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs sm:text-sm text-ink-secondary leading-relaxed text-pretty">
                    {audit.executiveSummary}
                  </p>
                  <div className="text-[11px] font-mono text-ink-muted">
                    {audit.engineLabel} · {missingCount} ranking{" "}
                    {missingCount === 1 ? "gap" : "gaps"} flagged
                  </div>
                </div>
                {pendingFixes.length > 0 && (
                  <button
                    type="button"
                    onClick={onJumpToFixes}
                    className="btn-transition inline-flex items-center justify-center gap-1.5 h-9 px-4 text-xs font-medium text-white bg-[var(--signal)] hover:bg-[var(--signal-hover)] rounded-[6px] shrink-0 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Fix {pendingFixes.length} Gaps
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Right 5 cols: Interactive Live Google Maps Card Simulator */}
          <div className="xl:col-span-5 bg-paper-elevated rounded-[10px] shadow-[var(--shadow-card)] overflow-hidden">
            <div className="px-3.5 py-2.5 border-b border-[var(--rule)] bg-paper-recessed flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-ink-secondary">
                <Eye className="w-3.5 h-3.5 text-[var(--signal)]" />
                Live Maps SERP Preview
              </span>
              <div className="inline-flex p-0.5 bg-paper-inset rounded-[6px] border border-[var(--rule)]">
                <button
                  type="button"
                  onClick={() => setPreviewMode("current")}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-[4px] transition-colors cursor-pointer ${
                    previewMode === "current"
                      ? "bg-paper-elevated text-ink shadow-xs"
                      : "text-ink-tertiary hover:text-ink"
                  }`}
                >
                  Current
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode("optimized")}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-[4px] transition-colors cursor-pointer ${
                    previewMode === "optimized"
                      ? "bg-[var(--signal)] text-white shadow-xs"
                      : "text-ink-tertiary hover:text-ink"
                  }`}
                >
                  After Fixes
                </button>
              </div>
            </div>

            <div className="p-4 space-y-3">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="font-semibold text-sm text-ink leading-snug">
                    {business.name}
                  </div>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-[4px] bg-paper-recessed text-ink-secondary shrink-0">
                    {previewMode === "optimized" ? "Optimized" : "Live"}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 mt-1 text-xs">
                  <span className="font-semibold tabular-nums text-ink">
                    {business.averageRating.toFixed(1)}
                  </span>
                  <span className="inline-flex items-center text-[var(--warn)]">
                    {Array.from({ length: 5 }).map((_, idx) => (
                      <Star
                        key={idx}
                        className={`w-3 h-3 ${
                          idx < Math.round(business.averageRating)
                            ? "fill-current"
                            : "opacity-25"
                        }`}
                      />
                    ))}
                  </span>
                  <span className="text-ink-muted tabular-nums">
                    ({business.reviewCount})
                  </span>
                  <span className="text-ink-muted">·</span>
                  <span className="text-ink-secondary truncate">
                    {business.primaryCategory}
                  </span>
                </div>
              </div>

              {previewCategories.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {previewCategories.slice(0, 3).map((cat) => (
                    <span
                      key={cat}
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded-[4px] border ${
                        previewMode === "optimized" &&
                        !business.secondaryCategories.includes(cat)
                          ? "bg-[var(--signal-soft)] text-[var(--signal)] border-[rgba(15,107,74,0.28)]"
                          : "bg-paper-recessed text-ink-tertiary border-[var(--rule)]"
                      }`}
                    >
                      + {cat}
                    </span>
                  ))}
                </div>
              )}

              <p className="text-xs text-ink-secondary line-clamp-3 leading-relaxed">
                {previewDescription || (
                  <span className="italic text-ink-muted">
                    No business description visible to searchers yet.
                  </span>
                )}
              </p>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--rule)] text-[11px] text-ink-tertiary">
                <span className="inline-flex items-center gap-1 font-mono">
                  <Clock className="w-3 h-3 text-[var(--signal)]" />
                  {previewHoursCount}/7 days hours
                </span>
                <span className="font-mono">
                  {previewAttributes.length} attributes ·{" "}
                  {business.photosCount} photos
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Signature 6-Pillar Interactive Ledger Strip */}
      {audit && (
        <div className="p-4 sm:px-6 bg-paper-elevated">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-[11px] font-mono uppercase tracking-wider text-ink-tertiary">
              6-Pillar Signal Breakdown — click any pillar to filter checks
            </span>
            {selectedPillar !== "all" && (
              <button
                type="button"
                onClick={() => onSelectPillar("all")}
                className="text-xs font-medium text-[var(--signal)] hover:underline cursor-pointer"
              >
                Reset Filter
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {audit.pillarScores.map((pillar) => {
              const pct = Math.round((pillar.score / pillar.maxScore) * 100);
              const isSelected = selectedPillar === pillar.id;
              const barColor =
                pct >= 80
                  ? "bg-[var(--signal)]"
                  : pct >= 55
                    ? "bg-[var(--warn)]"
                    : "bg-[var(--critical)]";

              return (
                <button
                  key={pillar.id}
                  type="button"
                  onClick={() =>
                    onSelectPillar(isSelected ? "all" : pillar.id)
                  }
                  className={`btn-transition text-left p-3 rounded-[8px] border cursor-pointer ${
                    isSelected
                      ? "bg-[var(--signal-soft)] border-[var(--signal)] shadow-xs"
                      : "bg-paper hover:bg-paper-recessed border-[var(--rule)]"
                  }`}
                >
                  <div className="text-[11px] font-medium text-ink-secondary truncate">
                    {pillar.label}
                  </div>
                  <div className="flex items-baseline justify-between mt-1.5">
                    <span className="font-mono text-base font-semibold tabular-nums text-ink">
                      {pillar.score}
                      <span className="text-xs font-normal text-ink-muted">
                        /{pillar.maxScore}
                      </span>
                    </span>
                    <span className="text-[11px] font-mono text-ink-tertiary tabular-nums">
                      {pillar.passedChecks}/{pillar.totalChecks}
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-paper-inset rounded-full overflow-hidden mt-2">
                    <div
                      className={`h-full ${barColor} transition-[width] duration-300 ease-[cubic-bezier(0.2,0,0,1)]`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
