"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Building2,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Compass,
  Eye,
  FileText,
  History,
  Loader2,
  Megaphone,
  MessageSquareText,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import type { FleetClientSummary } from "@/lib/db";
import type {
  AuditPillarId,
  BusinessProfile,
  BusinessWorkspace,
  DailyTask,
  GbpPostType,
  IntegrationConfigStatus,
  ReplyTone,
} from "@/lib/types";
import { decideNextMove } from "@/lib/next-move";
import { ScoreLedger } from "./ScoreLedger";
import { AuditFindingsTab } from "./AuditFindingsTab";
import { FixWorkbenchTab } from "./FixWorkbenchTab";
import { ReviewStudioTab } from "./ReviewStudioTab";
import { PostsQnaTab } from "./PostsQnaTab";
import { KeywordResearchPanel } from "./KeywordResearchPanel";
import { FleetOverviewTab } from "./FleetOverviewTab";
import { ActivityLedgerTab } from "./ActivityLedgerTab";
import { DailyOpsTab } from "./DailyOpsTab";
import { GrowthToolsTab } from "./GrowthToolsTab";
import { IntakeModal } from "./IntakeModal";
import { SettingsModal } from "./SettingsModal";

interface GbpWorkbenchProps {
  initialBusinesses: BusinessProfile[];
  initialFleet: FleetClientSummary[];
  initialDailyTasks: DailyTask[];
  initialWorkspace: BusinessWorkspace;
  initialIntegrations: IntegrationConfigStatus;
}

type WorkbenchTab =
  | "audit"
  | "fixes"
  | "reviews"
  | "posts"
  | "growth"
  | "ops"
  | "activity"
  | "fleet";

export function GbpWorkbench({
  initialBusinesses,
  initialFleet,
  initialDailyTasks,
  initialWorkspace,
  initialIntegrations,
}: GbpWorkbenchProps) {
  const [businesses, setBusinesses] =
    useState<BusinessProfile[]>(initialBusinesses);
  const [fleet, setFleet] = useState<FleetClientSummary[]>(initialFleet);
  const [dailyTasks, setDailyTasks] = useState<DailyTask[]>(initialDailyTasks);
  const [workspace, setWorkspace] =
    useState<BusinessWorkspace>(initialWorkspace);
  const [integrations, setIntegrations] =
    useState<IntegrationConfigStatus>(initialIntegrations);
  const [activeTab, setActiveTab] = useState<WorkbenchTab>("audit");
  const [selectedPillar, setSelectedPillar] = useState<AuditPillarId | "all">(
    "all"
  );
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    tone: "ok" | "error";
  } | null>(null);
  const [canOperate, setCanOperate] = useState(true);
  const [intakeOpen, setIntakeOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  function notify(message: string, tone: "ok" | "error" = "ok") {
    setToast({ message, tone });
    setTimeout(() => setToast(null), 4000);
  }

  async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
    const res = await fetch(url, init);
    const data = (await res.json().catch(() => ({}))) as T & {
      error?: string;
    };
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  }

  async function refreshFleet() {
    try {
      const data = await requestJson<{
        businesses: BusinessProfile[];
        fleet: FleetClientSummary[];
      }>("/api/businesses");
      if (data.businesses) setBusinesses(data.businesses);
      if (data.fleet) setFleet(data.fleet);
    } catch {
      // Keep existing fleet snapshot if refresh fails
    }
  }

  function syncWorkspaceState(nextWorkspace: BusinessWorkspace) {
    setWorkspace(nextWorkspace);
    setBusinesses((prev) => {
      const exists = prev.some((b) => b.id === nextWorkspace.business.id);
      if (!exists) return [nextWorkspace.business, ...prev];
      return prev.map((b) =>
        b.id === nextWorkspace.business.id ? nextWorkspace.business : b
      );
    });
    void refreshFleet();
  }

  async function handleSelectBusiness(businessId: string) {
    setBusyKey("switch");
    try {
      const data = await requestJson<{ workspace: BusinessWorkspace }>(
        `/api/businesses/${businessId}`
      );
      setWorkspace(data.workspace);
      setSelectedPillar("all");
      if (activeTab === "fleet") setActiveTab("audit");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not load business", "error");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleRunAudit() {
    setBusyKey("audit");
    try {
      const data = await requestJson<{ workspace: BusinessWorkspace }>(
        `/api/businesses/${workspace.business.id}/audit`,
        { method: "POST" }
      );
      syncWorkspaceState(data.workspace);
      notify(
        `Audit complete — Score: ${data.workspace.latestAudit?.overallScore ?? 0}/100`
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : "Audit failed", "error");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleApplyFix(fixId: string, editedValue?: string) {
    setBusyKey(fixId);
    try {
      const data = await requestJson<{
        workspace: BusinessWorkspace;
        syncNote?: string;
      }>(`/api/businesses/${workspace.business.id}/fixes`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fixId,
          action: "apply",
          proposedValue: editedValue,
        }),
      });
      syncWorkspaceState(data.workspace);
      notify(data.syncNote || "Fix applied & audit score updated.");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not apply fix", "error");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleApplyAllPending() {
    setBusyKey("apply_all");
    try {
      const data = await requestJson<{
        workspace: BusinessWorkspace;
        syncNote: string;
      }>(`/api/businesses/${workspace.business.id}/fixes`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "apply_all" }),
      });
      syncWorkspaceState(data.workspace);
      notify(data.syncNote);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Batch apply failed",
        "error"
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handleDismissFix(fixId: string) {
    setBusyKey(fixId);
    try {
      const data = await requestJson<{ workspace: BusinessWorkspace }>(
        `/api/businesses/${workspace.business.id}/fixes`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fixId, action: "dismiss" }),
        }
      );
      syncWorkspaceState(data.workspace);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Could not dismiss fix",
        "error"
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handleDraftAllReviews() {
    setBusyKey("draft_all");
    try {
      const data = await requestJson<{ workspace: BusinessWorkspace }>(
        `/api/businesses/${workspace.business.id}/reviews`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "draft_all" }),
        }
      );
      syncWorkspaceState(data.workspace);
      notify("Generated agent replies for all pending reviews.");
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Failed to draft replies",
        "error"
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handleDraftOneReview(reviewId: string, tone: ReplyTone) {
    setBusyKey(`draft_${reviewId}`);
    try {
      const data = await requestJson<{ workspace: BusinessWorkspace }>(
        `/api/businesses/${workspace.business.id}/reviews`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "draft", reviewId, tone }),
        }
      );
      syncWorkspaceState(data.workspace);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Could not draft reply",
        "error"
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handlePublishReply(reviewId: string, replyText: string) {
    setBusyKey(`pub_${reviewId}`);
    try {
      const data = await requestJson<{ workspace: BusinessWorkspace }>(
        `/api/businesses/${workspace.business.id}/reviews`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "publish", reviewId, replyText }),
        }
      );
      syncWorkspaceState(data.workspace);
      notify("Review reply published & reputation score updated.");
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Could not publish reply",
        "error"
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handleAddReview(payload: {
    authorName: string;
    rating: number;
    comment: string;
  }) {
    setBusyKey("add_review");
    try {
      const data = await requestJson<{ workspace: BusinessWorkspace }>(
        `/api/businesses/${workspace.business.id}/reviews`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      syncWorkspaceState(data.workspace);
      notify("Review logged with AI draft reply.");
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Could not save review",
        "error"
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handleGeneratePost(postType: GbpPostType, topic?: string) {
    setBusyKey("gen_post");
    try {
      const data = await requestJson<{ workspace: BusinessWorkspace }>(
        `/api/businesses/${workspace.business.id}/posts`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ postType, topic }),
        }
      );
      syncWorkspaceState(data.workspace);
      notify("Drafted new Google Business Profile post.");
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Could not draft post",
        "error"
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handlePublishPost(postId: string) {
    setBusyKey(`pub_post_${postId}`);
    try {
      const data = await requestJson<{ workspace: BusinessWorkspace }>(
        `/api/businesses/${workspace.business.id}/posts`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ postId, status: "published" }),
        }
      );
      syncWorkspaceState(data.workspace);
      notify("Google Post published & 30-day freshness updated.");
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Could not publish post",
        "error"
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handleGenerateQna() {
    setBusyKey("gen_qna");
    try {
      const data = await requestJson<{ workspace: BusinessWorkspace }>(
        `/api/businesses/${workspace.business.id}/qna`,
        { method: "POST" }
      );
      syncWorkspaceState(data.workspace);
      notify("Generated Website FAQs for AI-answer readiness.");
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Could not generate FAQs",
        "error"
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handlePublishQna(qnaId: string) {
    setBusyKey(`pub_qna_${qnaId}`);
    try {
      const data = await requestJson<{ workspace: BusinessWorkspace }>(
        `/api/businesses/${workspace.business.id}/qna`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ qnaId, status: "published" }),
        }
      );
      syncWorkspaceState(data.workspace);
      notify("FAQ marked published & AI-answer readiness updated.");
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Could not publish FAQ",
        "error"
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handleRunOpsScan() {
    setBusyKey("ops_scan");
    try {
      const data = await requestJson<{ tasks: DailyTask[] }>("/api/ops", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      setDailyTasks(data.tasks);
      notify(`Daily Ops scan complete — ${data.tasks.filter((t) => t.status === "open").length} open tasks.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Daily Ops scan failed", "error");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleOpsTaskAction(
    taskId: string,
    action: "execute" | "complete" | "dismiss"
  ) {
    setBusyKey(`ops_${taskId}`);
    try {
      const data = await requestJson<{
        tasks: DailyTask[];
        message?: string;
        businessId?: string;
      }>("/api/ops", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId, action }),
      });
      setDailyTasks(data.tasks);
      if (data.businessId === workspace.business.id) {
        const wsData = await requestJson<{ workspace: BusinessWorkspace }>(
          `/api/businesses/${workspace.business.id}`
        );
        syncWorkspaceState(wsData.workspace);
      }
      if (data.message) notify(data.message);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Task action failed", "error");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleSyncKpis() {
    setBusyKey("sync_kpi");
    try {
      const data = await requestJson<{
        synced: boolean;
        message: string;
        workspace: BusinessWorkspace;
      }>(`/api/businesses/${workspace.business.id}/sync`, { method: "POST" });
      syncWorkspaceState(data.workspace);
      notify(data.message, data.synced ? "ok" : "error");
    } catch (err) {
      notify(err instanceof Error ? err.message : "KPI sync failed", "error");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleLogManualKpi(payload: {
    periodStart: string;
    periodEnd: string;
    calls: number;
    websiteClicks: number;
    directionRequests: number;
  }) {
    setBusyKey("manual_kpi");
    try {
      const data = await requestJson<{ workspace: BusinessWorkspace }>(
        `/api/businesses/${workspace.business.id}/kpis`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      syncWorkspaceState(data.workspace);
      notify("Saved KPI snapshot.");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not save KPI", "error");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleRunRankScan(keyword: string) {
    setBusyKey("rank_grid");
    try {
      const data = await requestJson<{
        message: string;
        workspace: BusinessWorkspace;
      }>(`/api/businesses/${workspace.business.id}/rank-grid`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keyword, gridSize: 3, radiusKm: 3 }),
      });
      syncWorkspaceState(data.workspace);
      notify(data.message);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Geo-grid scan failed", "error");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleCreateApprovalLink(label: string): Promise<string | null> {
    setBusyKey("approval_link");
    try {
      const data = await requestJson<{ path: string }>(
        `/api/businesses/${workspace.business.id}/approval-links`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ label }),
        }
      );
      notify("Created 14-day Client Approval Portal link.");
      return data.path;
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not create link", "error");
      return null;
    } finally {
      setBusyKey(null);
    }
  }

  const pendingFixes = workspace.fixes.filter((f) => f.status === "pending");
  const pendingFixesCount = pendingFixes.length;
  const pendingReviewsCount = workspace.reviews.filter(
    (r) => r.replyStatus !== "published"
  ).length;
  const unpublishedContentCount =
    workspace.posts.filter((p) => p.status !== "published").length +
    workspace.qna.filter((q) => q.status !== "published").length;

  const topGap =
    workspace.latestAudit?.issues.find((i) => i.status !== "passed") ?? null;

  const nextMove = decideNextMove({
    hasAudit: Boolean(workspace.latestAudit),
    pendingFixes,
    unansweredReviews: pendingReviewsCount,
    unpublishedContent: unpublishedContentCount,
    topGap: topGap
      ? {
          title: topGap.title,
          pointsLost: topGap.pointsLost,
          pillar: topGap.pillar,
        }
      : null,
  });

  const modelConfigured =
    integrations.geminiConfigured || integrations.openaiConfigured;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Editorial Ledger Header */}
      <header className="sticky top-0 z-30 bg-paper/95 backdrop-blur-sm border-b border-[var(--rule)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-4 min-w-0">
            <div className="flex items-center gap-2.5 shrink-0">
              <span className="w-8 h-8 rounded-[7px] bg-[var(--signal)] text-white inline-flex items-center justify-center shadow-xs">
                <Compass className="w-4 h-4" />
              </span>
              <div className="leading-none">
                <span className="font-[family-name:var(--font-display)] font-bold text-base tracking-tight text-ink">
                  GBP Signal
                </span>
                <span className="hidden md:inline-block ml-2 text-[11px] font-mono uppercase tracking-wider text-ink-muted">
                  Agent Studio
                </span>
              </div>
            </div>

            <div className="h-5 w-px bg-[var(--rule)] hidden sm:block" />

            {/* Multi-Client Switcher */}
            <div className="flex items-center gap-2 min-w-0">
              <select
                aria-label="Select business profile"
                value={workspace.business.id}
                onChange={(e) => handleSelectBusiness(e.target.value)}
                disabled={busyKey === "switch"}
                className="h-9 px-3 text-xs sm:text-sm font-medium bg-paper-elevated border border-[var(--rule-strong)] rounded-[6px] text-ink max-w-[200px] sm:max-w-[270px] truncate focus:outline-none focus:border-[var(--signal)]"
              >
                {businesses.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} — {b.city || b.primaryCategory}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setIntakeOpen(true)}
                className="btn-transition inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium text-ink bg-paper-elevated hover:bg-paper-recessed border border-[var(--rule-strong)] rounded-[6px] cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5 text-[var(--signal)]" />
                <span className="hidden sm:inline">Upload / Add Business</span>
                <span className="sm:hidden">Add</span>
              </button>
            </div>
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden lg:inline-flex p-0.5 bg-paper-recessed border border-[var(--rule)] rounded-[6px]">
              <button
                type="button"
                onClick={() => setCanOperate(true)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-[4px] cursor-pointer transition-colors ${
                  canOperate
                    ? "bg-paper-elevated text-ink shadow-xs"
                    : "text-ink-tertiary hover:text-ink"
                }`}
              >
                <ShieldCheck className="w-3 h-3 text-[var(--signal)]" />
                Agency
              </button>
              <button
                type="button"
                onClick={() => setCanOperate(false)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-[4px] cursor-pointer transition-colors ${
                  !canOperate
                    ? "bg-paper-elevated text-ink shadow-xs"
                    : "text-ink-tertiary hover:text-ink"
                }`}
              >
                <Eye className="w-3 h-3" />
                Client View
              </button>
            </div>

            <Link
              href={`/report/${workspace.business.slug}`}
              target="_blank"
              className="btn-transition hidden md:inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium text-ink-secondary bg-paper-elevated hover:bg-paper-recessed border border-[var(--rule)] rounded-[6px]"
            >
              <FileText className="w-3.5 h-3.5" />
              Client Report
            </Link>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="AI & Google Connector Settings"
              className="btn-transition inline-flex items-center gap-1.5 h-9 px-2.5 text-xs font-medium text-ink-secondary bg-paper-elevated hover:bg-paper-recessed border border-[var(--rule)] rounded-[6px] cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">
                {modelConfigured ? "Live AI" : "Connectors"}
              </span>
            </button>

            <button
              type="button"
              disabled={busyKey === "audit"}
              onClick={handleRunAudit}
              className="btn-transition inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium text-white bg-[var(--signal)] hover:bg-[var(--signal-hover)] rounded-[6px] cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${busyKey === "audit" ? "animate-spin" : ""}`}
              />
              <span>{busyKey === "audit" ? "Auditing..." : "Run Audit"}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {toast && (
          <div
            role="status"
            className={`fixed bottom-5 right-5 z-40 px-4 py-2.5 text-xs font-medium rounded-[8px] shadow-[var(--shadow-float)] flex items-center gap-2 animate-enter ${
              toast.tone === "error"
                ? "bg-[var(--critical)] text-white"
                : "bg-ink text-paper"
            }`}
          >
            {toast.tone === "error" ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[var(--signal-bright)] shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
        )}

        {/* Honest Server Status Indicator */}
        {(busyKey === "audit" || busyKey === "apply_all") && (
          <div className="ledger-card px-4 py-3 flex items-center gap-2.5 text-xs font-medium text-ink animate-enter">
            <Loader2 className="w-4 h-4 text-[var(--signal)] animate-spin" />
            <span>
              {busyKey === "audit"
                ? "Running GBP completeness audit and generating updated fix proposals..."
                : "Applying all pending fixes and recalculating profile score..."}
            </span>
          </div>
        )}

        {activeTab !== "fleet" && (
          <>
            <ScoreLedger
              business={workspace.business}
              audit={workspace.latestAudit}
              fixes={workspace.fixes}
              selectedPillar={selectedPillar}
              onSelectPillar={(pillar) => {
                setSelectedPillar(pillar);
                setActiveTab("audit");
              }}
              onJumpToFixes={() => setActiveTab("fixes")}
            />

            {/* Recommended Next Move Bar */}
            <div className="ledger-recessed px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-3 min-w-0">
                <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 bg-[var(--signal-soft)] text-[var(--signal)] border border-[rgba(15,107,74,0.22)] rounded-[4px] shrink-0">
                  {nextMove.eyebrow}
                </span>
                <div className="min-w-0">
                  <span className="text-sm font-semibold text-ink">
                    {nextMove.title}
                  </span>
                  <span className="hidden md:inline text-xs text-ink-secondary ml-2">
                    — {nextMove.detail}
                  </span>
                </div>
              </div>

              {nextMove.destination === "report" ? (
                <Link
                  href={`/report/${workspace.business.slug}`}
                  target="_blank"
                  className="btn-transition inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium text-[var(--signal)] bg-paper-elevated hover:bg-paper border border-[rgba(15,107,74,0.25)] rounded-[6px] shrink-0"
                >
                  <span>{nextMove.action}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    setActiveTab(nextMove.destination as WorkbenchTab)
                  }
                  className="btn-transition inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium text-[var(--signal)] bg-paper-elevated hover:bg-paper border border-[rgba(15,107,74,0.25)] rounded-[6px] cursor-pointer shrink-0"
                >
                  <span>{nextMove.action}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </>
        )}

        {/* Segmented Pill Workspace Navigation */}
        <nav
          aria-label="Agent workbenches"
          className="flex flex-wrap items-center justify-between gap-3"
        >
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-paper-recessed border border-[var(--rule)] rounded-[9px]">
            {[
              {
                id: "audit" as const,
                label: "Audit & Local SEO",
                icon: ClipboardList,
                badge: workspace.latestAudit?.missingPointsCount ?? 0,
              },
              {
                id: "fixes" as const,
                label: "Fix Workbench",
                icon: Wrench,
                badge: pendingFixesCount,
              },
              {
                id: "reviews" as const,
                label: "Review Replies",
                icon: MessageSquareText,
                badge: pendingReviewsCount,
              },
              {
                id: "posts" as const,
                label: "Posts & FAQs",
                icon: Megaphone,
                badge: unpublishedContentCount,
              },
              {
                id: "growth" as const,
                label: "KPIs & Growth",
                icon: BarChart3,
                badge: workspace.kpiSnapshots?.length ?? 0,
              },
              {
                id: "ops" as const,
                label: "Daily Ops",
                icon: CalendarClock,
                badge: dailyTasks.filter((t) => t.status === "open").length,
              },
              {
                id: "activity" as const,
                label: "Activity Log",
                icon: History,
                badge: workspace.activities?.length ?? 0,
              },
              {
                id: "fleet" as const,
                label: "All Clients",
                icon: Building2,
                badge: fleet.length,
              },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`btn-transition inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-[6px] cursor-pointer ${
                    active
                      ? "bg-paper-elevated text-ink shadow-[var(--shadow-card)]"
                      : "text-ink-tertiary hover:text-ink"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 ${active ? "text-[var(--signal)]" : ""}`}
                  />
                  <span>{tab.label}</span>
                  {tab.badge > 0 && (
                    <span
                      className={`font-mono text-[11px] px-1.5 py-0.2 rounded-[4px] tabular-nums ${
                        active
                          ? "bg-[var(--signal-soft)] text-[var(--signal)] font-semibold"
                          : "bg-paper-inset text-ink-secondary"
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <Link
            href={`/report/${workspace.business.slug}`}
            target="_blank"
            className="md:hidden inline-flex items-center gap-1 text-xs font-medium text-[var(--signal)]"
          >
            <FileText className="w-3.5 h-3.5" />
            Open Client Report
          </Link>
        </nav>

        {/* Active Tab View */}
        {activeTab === "audit" && workspace.latestAudit && (
          <div className="space-y-6">
            <AuditFindingsTab
              audit={workspace.latestAudit}
              selectedPillar={selectedPillar}
              onJumpToFixes={() => setActiveTab("fixes")}
            />
            <KeywordResearchPanel
              business={workspace.business}
              placesKey={integrations.googlePlacesConfigured}
              modelConfigured={modelConfigured}
            />
          </div>
        )}

        {activeTab === "fixes" && (
          <FixWorkbenchTab
            fixes={workspace.fixes}
            busyId={busyKey}
            onApplyFix={handleApplyFix}
            onApplyAllPending={handleApplyAllPending}
            onDismissFix={handleDismissFix}
          />
        )}

        {activeTab === "reviews" && (
          <ReviewStudioTab
            reviews={workspace.reviews}
            busyKey={busyKey}
            onDraftAll={handleDraftAllReviews}
            onDraftOne={handleDraftOneReview}
            onPublishReply={handlePublishReply}
            onAddReview={handleAddReview}
          />
        )}

        {activeTab === "posts" && (
          <PostsQnaTab
            posts={workspace.posts}
            qna={workspace.qna}
            busyKey={busyKey}
            canOperate={canOperate}
            onGeneratePost={handleGeneratePost}
            onPublishPost={handlePublishPost}
            onGenerateQna={handleGenerateQna}
            onPublishQna={handlePublishQna}
          />
        )}

        {activeTab === "growth" && (
          <GrowthToolsTab
            business={workspace.business}
            kpiSnapshots={workspace.kpiSnapshots ?? []}
            rankScans={workspace.rankScans ?? []}
            approvalTokens={workspace.approvalTokens ?? []}
            placesConfigured={integrations.googlePlacesConfigured}
            busyKey={busyKey}
            onSyncKpis={handleSyncKpis}
            onLogManualKpi={handleLogManualKpi}
            onRunRankScan={handleRunRankScan}
            onCreateApprovalLink={handleCreateApprovalLink}
          />
        )}

        {activeTab === "ops" && (
          <DailyOpsTab
            tasks={dailyTasks}
            busyKey={busyKey}
            onRunScan={handleRunOpsScan}
            onExecuteTask={(id) => handleOpsTaskAction(id, "execute")}
            onCompleteTask={(id) => handleOpsTaskAction(id, "complete")}
            onDismissTask={(id) => handleOpsTaskAction(id, "dismiss")}
            onSelectBusiness={handleSelectBusiness}
          />
        )}

        {activeTab === "activity" && (
          <ActivityLedgerTab activities={workspace.activities ?? []} />
        )}

        {activeTab === "fleet" && (
          <FleetOverviewTab
            fleet={fleet}
            activeBusinessId={workspace.business.id}
            onSelectBusiness={handleSelectBusiness}
            onOpenIntake={() => setIntakeOpen(true)}
          />
        )}
      </main>

      <IntakeModal
        open={intakeOpen}
        onClose={() => setIntakeOpen(false)}
        onCreated={(newWs) => {
          syncWorkspaceState(newWs);
          setSelectedPillar("all");
          setActiveTab("audit");
          notify(`Imported & audited ${newWs.business.name}`);
        }}
      />

      <SettingsModal
        open={settingsOpen}
        businessId={workspace.business.id}
        businessName={workspace.business.name}
        locationName={workspace.business.gbpLocationName ?? ""}
        business={workspace.business}
        placesKey={integrations.googlePlacesConfigured}
        modelConfigured={modelConfigured}
        onClose={() => setSettingsOpen(false)}
        onUpdated={(nextStatus) => setIntegrations(nextStatus)}
        onLocationBound={(nextWorkspace) => syncWorkspaceState(nextWorkspace)}
      />
    </div>
  );
}
