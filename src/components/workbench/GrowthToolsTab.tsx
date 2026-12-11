"use client";

import { useState } from "react";
import {
  BarChart3,
  ExternalLink,
  Link2,
  MapPinned,
  MessageCircle,
  RefreshCw,
  Share2,
} from "lucide-react";
import type {
  ApprovalTokenInfo,
  BusinessProfile,
  KpiSnapshot,
  RankScanResult,
} from "@/lib/types";
import { CopySnippetButton } from "./ui-primitives";

interface GrowthToolsTabProps {
  business: BusinessProfile;
  kpiSnapshots: KpiSnapshot[];
  rankScans: RankScanResult[];
  approvalTokens: ApprovalTokenInfo[];
  placesConfigured: boolean;
  busyKey: string | null;
  onSyncKpis: () => Promise<void>;
  onLogManualKpi: (payload: {
    periodStart: string;
    periodEnd: string;
    calls: number;
    websiteClicks: number;
    directionRequests: number;
  }) => Promise<void>;
  onRunRankScan: (keyword: string) => Promise<void>;
  onCreateApprovalLink: (label: string) => Promise<string | null>;
}

export function GrowthToolsTab({
  business,
  kpiSnapshots,
  rankScans,
  approvalTokens,
  placesConfigured,
  busyKey,
  onSyncKpis,
  onLogManualKpi,
  onRunRankScan,
  onCreateApprovalLink,
}: GrowthToolsTabProps) {
  const [keyword, setKeyword] = useState(
    business.targetKeywords[0] ||
      `${business.primaryCategory} ${business.city}`.trim()
  );
  const [showManualKpi, setShowManualKpi] = useState(false);
  const [calls, setCalls] = useState(42);
  const [clicks, setClicks] = useState(86);
  const [directions, setDirections] = useState(31);
  const [approvalLabel, setApprovalLabel] = useState("Monthly Review & Fixes");
  const [latestLinkPath, setLatestLinkPath] = useState<string | null>(
    approvalTokens[0] ? `/approve/${approvalTokens[0].token}` : null
  );

  const reviewLink = business.placeId
    ? `https://search.google.com/local/writereview?placeid=${encodeURIComponent(
        business.placeId
      )}`
    : business.mapsUrl || "";

  const smsTemplate = `Hi [First Name], thanks for visiting ${business.name}! Could you take 20 seconds to share your honest feedback on Google? Every review helps neighbors in ${business.city || "our area"} find us: ${reviewLink || "[Add Place ID]"}`;

  const latestKpi = kpiSnapshots[0];
  const latestScan = rankScans[0];

  return (
    <div className="space-y-6 animate-enter">
      {/* Row 1: Performance KPIs + Client Approval Link */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 ledger-card p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[var(--signal)]" />
              <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold text-ink">
                30-Day Performance KPIs
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowManualKpi((p) => !p)}
                className="btn-transition h-8 px-2.5 text-xs font-medium text-ink-secondary bg-paper-recessed border border-[var(--rule)] rounded-[6px] cursor-pointer"
              >
                Log Snapshot
              </button>
              <button
                type="button"
                disabled={busyKey === "sync_kpi"}
                onClick={onSyncKpis}
                className="btn-transition inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium text-white bg-[var(--signal)] hover:bg-[var(--signal-hover)] rounded-[6px] cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${
                    busyKey === "sync_kpi" ? "animate-spin" : ""
                  }`}
                />
                Sync Google KPIs
              </button>
            </div>
          </div>

          {showManualKpi && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const end = new Date().toISOString().slice(0, 10);
                const start = new Date(Date.now() - 30 * 86400000)
                  .toISOString()
                  .slice(0, 10);
                await onLogManualKpi({
                  periodStart: start,
                  periodEnd: end,
                  calls,
                  websiteClicks: clicks,
                  directionRequests: directions,
                });
                setShowManualKpi(false);
              }}
              className="p-3 bg-paper-recessed rounded-[6px] border border-[var(--rule)] grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs"
            >
              <label className="space-y-1">
                <span className="font-mono text-ink-tertiary">Calls</span>
                <input
                  type="number"
                  min={0}
                  value={calls}
                  onChange={(e) => setCalls(Number(e.target.value))}
                  className="w-full h-8 px-2 bg-paper-elevated border border-[var(--rule)] rounded-[4px] font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-mono text-ink-tertiary">Web Clicks</span>
                <input
                  type="number"
                  min={0}
                  value={clicks}
                  onChange={(e) => setClicks(Number(e.target.value))}
                  className="w-full h-8 px-2 bg-paper-elevated border border-[var(--rule)] rounded-[4px] font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-mono text-ink-tertiary">Directions</span>
                <input
                  type="number"
                  min={0}
                  value={directions}
                  onChange={(e) => setDirections(Number(e.target.value))}
                  className="w-full h-8 px-2 bg-paper-elevated border border-[var(--rule)] rounded-[4px] font-mono"
                />
              </label>
              <div className="flex items-end">
                <button
                  type="submit"
                  className="w-full h-8 text-xs font-medium text-white bg-[var(--signal)] rounded-[4px] cursor-pointer"
                >
                  Save KPI
                </button>
              </div>
            </form>
          )}

          {latestKpi ? (
            <div className="space-y-2">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-[6px] bg-paper-recessed border border-[var(--rule)]">
                  <div className="text-[11px] font-mono text-ink-tertiary">
                    Phone Calls
                  </div>
                  <div className="font-[family-name:var(--font-display)] text-2xl font-bold tabular-nums text-ink mt-1">
                    {latestKpi.calls}
                  </div>
                </div>
                <div className="p-3 rounded-[6px] bg-paper-recessed border border-[var(--rule)]">
                  <div className="text-[11px] font-mono text-ink-tertiary">
                    Website Clicks
                  </div>
                  <div className="font-[family-name:var(--font-display)] text-2xl font-bold tabular-nums text-ink mt-1">
                    {latestKpi.websiteClicks}
                  </div>
                </div>
                <div className="p-3 rounded-[6px] bg-paper-recessed border border-[var(--rule)]">
                  <div className="text-[11px] font-mono text-ink-tertiary">
                    Directions
                  </div>
                  <div className="font-[family-name:var(--font-display)] text-2xl font-bold tabular-nums text-ink mt-1">
                    {latestKpi.directionRequests}
                  </div>
                </div>
                <div className="p-3 rounded-[6px] bg-paper-recessed border border-[var(--rule)]">
                  <div className="text-[11px] font-mono text-ink-tertiary">
                    Impressions
                  </div>
                  <div className="font-[family-name:var(--font-display)] text-2xl font-bold tabular-nums text-[var(--signal)] mt-1">
                    {latestKpi.searchImpressions + latestKpi.mapsImpressions}
                  </div>
                </div>
              </div>
              <div className="text-[11px] font-mono text-ink-muted">
                Window: {latestKpi.periodStart} → {latestKpi.periodEnd} ·
                Source:{" "}
                {latestKpi.source === "gbp_performance_api"
                  ? "Google Performance API"
                  : "Manual Snapshot"}
              </div>
            </div>
          ) : (
            <div className="p-5 bg-paper-recessed rounded-[6px] border border-[var(--rule)] text-xs text-ink-secondary leading-relaxed">
              No KPI snapshot synced yet. Connect Google OAuth in{" "}
              <strong>Connectors</strong> and click{" "}
              <strong>Sync Google KPIs</strong> to fetch real calls, website
              clicks, and direction requests from Google&apos;s Performance API.
            </div>
          )}
        </section>

        {/* Client Approval Portal Link Generator */}
        <section className="lg:col-span-5 ledger-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-[var(--signal)]" />
            <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold text-ink">
              Client Approval Portal
            </h2>
          </div>
          <p className="text-xs text-ink-secondary leading-relaxed">
            Generate a scoped 14-day approval link so the business owner can
            approve pending fixes, review replies, and posts in 1 click without
            agency login.
          </p>

          <div className="flex gap-2">
            <input
              type="text"
              value={approvalLabel}
              onChange={(e) => setApprovalLabel(e.target.value)}
              placeholder="Portal label"
              className="flex-1 h-9 px-3 text-xs bg-paper-recessed border border-[var(--rule)] rounded-[6px]"
            />
            <button
              type="button"
              disabled={busyKey === "approval_link"}
              onClick={async () => {
                const path = await onCreateApprovalLink(approvalLabel);
                if (path) setLatestLinkPath(path);
              }}
              className="btn-transition h-9 px-3 text-xs font-medium text-white bg-[var(--signal)] hover:bg-[var(--signal-hover)] rounded-[6px] cursor-pointer disabled:opacity-50 shrink-0"
            >
              Generate Link
            </button>
          </div>

          {latestLinkPath && (
            <div className="p-3 bg-paper-recessed border border-[var(--rule)] rounded-[6px] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <a
                  href={latestLinkPath}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-mono text-[var(--signal)] hover:underline truncate"
                >
                  <Link2 className="w-3.5 h-3.5 shrink-0" />
                  {latestLinkPath}
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
                <CopySnippetButton
                  value={
                    typeof window !== "undefined"
                      ? `${window.location.origin}${latestLinkPath}`
                      : latestLinkPath
                  }
                  label="Copy URL"
                />
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Row 2: Geo-Grid Local Rank Scanner + Policy-Safe Review Engine */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="ledger-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MapPinned className="w-4 h-4 text-[var(--signal)]" />
              <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold text-ink">
                Geo-Grid Local Rank Matrix (3×3)
              </h2>
            </div>
            <span className="text-[11px] font-mono text-ink-muted">
              {placesConfigured ? "Places API Ready" : "Needs Places Key"}
            </span>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Target local keyword..."
              className="flex-1 h-9 px-3 text-xs bg-paper-recessed border border-[var(--rule)] rounded-[6px]"
            />
            <button
              type="button"
              disabled={busyKey === "rank_grid" || !keyword.trim()}
              onClick={() => onRunRankScan(keyword.trim())}
              className="btn-transition h-9 px-3.5 text-xs font-medium text-white bg-[var(--signal)] hover:bg-[var(--signal-hover)] rounded-[6px] cursor-pointer disabled:opacity-50 shrink-0"
            >
              {busyKey === "rank_grid" ? "Scanning..." : "Run 3×3 Scan"}
            </button>
          </div>

          {latestScan ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-ink">
                  Keyword: &ldquo;{latestScan.keyword}&rdquo;
                </span>
                <span className="font-mono text-[var(--signal)] font-semibold">
                  Avg Rank: {latestScan.avgRank ?? "NR (>20)"}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 max-w-xs mx-auto">
                {latestScan.cells.map((cell) => {
                  const tone =
                    cell.rank === null
                      ? "bg-paper-recessed text-ink-muted border-[var(--rule)]"
                      : cell.rank <= 3
                        ? "bg-[var(--signal)] text-white border-[var(--signal)]"
                        : cell.rank <= 10
                          ? "bg-[var(--warn-soft)] text-[var(--warn)] border-[rgba(180,83,9,0.28)]"
                          : "bg-[var(--critical-soft)] text-[var(--critical)] border-[rgba(185,28,28,0.25)]";
                  return (
                    <div
                      key={`${cell.row}-${cell.col}`}
                      title={`Lat ${cell.lat}, Lng ${cell.lng} · Top: ${cell.topCompetitor}`}
                      className={`h-14 rounded-[6px] border flex flex-col items-center justify-center font-mono ${tone}`}
                    >
                      <span className="text-sm font-bold tabular-nums">
                        {cell.rank !== null ? `#${cell.rank}` : "NR"}
                      </span>
                      <span className="text-[9px] opacity-80 truncate max-w-[80px]">
                        {cell.topCompetitor}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="p-4 bg-paper-recessed rounded-[6px] border border-[var(--rule)] text-xs text-ink-secondary">
              Runs 9 real location-biased Google Places queries around the
              business coordinates (no simulated/fake ranks).
            </div>
          )}
        </section>

        {/* Policy-Safe Review Generation Engine */}
        <section className="ledger-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-[var(--signal)]" />
              <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold text-ink">
                Policy-Safe Review Generator
              </h2>
            </div>
            <span className="text-[11px] font-mono text-[var(--signal)]">
              FTC &amp; Google Compliant
            </span>
          </div>

          <p className="text-xs text-ink-secondary leading-relaxed">
            Ask every completed customer equally (no review gating, no
            incentives). Copy the direct Google review URL or ready-to-send
            SMS/WhatsApp message below.
          </p>

          <div className="p-3 bg-paper-recessed border border-[var(--rule)] rounded-[6px] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono uppercase text-ink-tertiary">
                Direct Google Review Link
              </span>
              {reviewLink && (
                <CopySnippetButton value={reviewLink} label="Copy Link" />
              )}
            </div>
            <div className="text-xs font-mono text-ink break-all">
              {reviewLink || "Add a Google Place ID or Maps URL to generate link."}
            </div>
          </div>

          <div className="p-3 bg-paper-recessed border border-[var(--rule)] rounded-[6px] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono uppercase text-ink-tertiary">
                SMS / WhatsApp Request Template
              </span>
              <CopySnippetButton value={smsTemplate} label="Copy Message" />
            </div>
            <p className="text-xs text-ink-secondary leading-relaxed">
              {smsTemplate}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
