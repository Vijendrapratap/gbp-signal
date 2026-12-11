"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Compass,
  Eye,
  FileText,
  Loader2,
  Megaphone,
  MessageSquareText,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import type {
  AuditPillarId,
  BusinessProfile,
  BusinessWorkspace,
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
import { IntakeModal } from "./IntakeModal";
import { SettingsModal } from "./SettingsModal";

interface GbpWorkbenchProps {
  initialBusinesses: BusinessProfile[];
  initialWorkspace: BusinessWorkspace;
  initialIntegrations: IntegrationConfigStatus;
}

type WorkbenchTab = "audit" | "fixes" | "reviews" | "posts";

const AGENT_PIPELINE_STEPS = [
  "Identity & NAP Agent",
  "Category & Keyword Agent",
  "Fix Proposal Agent",
  "30-Day Roadmap Agent",
];

export function GbpWorkbench({
  initialBusinesses,
  initialWorkspace,
  initialIntegrations,
}: GbpWorkbenchProps) {
  const [businesses, setBusinesses] =
    useState<BusinessProfile[]>(initialBusinesses);
  const [workspace, setWorkspace] =
    useState<BusinessWorkspace>(initialWorkspace);
  const [integrations, setIntegrations] =
    useState<IntegrationConfigStatus>(initialIntegrations);
  const [activeTab, setActiveTab] = useState<WorkbenchTab>("audit");
  const [selectedPillar, setSelectedPillar] = useState<AuditPillarId | "all">(
    "all"
  );
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [agentStepIdx, setAgentStepIdx] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [canOperate, setCanOperate] = useState(true);
  const [intakeOpen, setIntakeOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }

  function syncBusinessList(updatedBusiness: BusinessProfile) {
    setBusinesses((prev) => {
      const exists = prev.some((b) => b.id === updatedBusiness.id);
      if (!exists) return [updatedBusiness, ...prev];
      return prev.map((b) => (b.id === updatedBusiness.id ? updatedBusiness : b));
    });
  }

  async function handleSelectBusiness(businessId: string) {
    setBusyKey("switch");
    try {
      const res = await fetch(`/api/businesses/${businessId}`);
      const data = await res.json();
      if (data.workspace) {
        setWorkspace(data.workspace);
        setSelectedPillar("all");
      }
    } finally {
      setBusyKey(null);
    }
  }

  async function handleRunAudit() {
    setBusyKey("audit");
    setAgentStepIdx(0);
    const timer = setInterval(() => {
      setAgentStepIdx((prev) =>
        prev === null ? 0 : Math.min(AGENT_PIPELINE_STEPS.length - 1, prev + 1)
      );
    }, 280);

    try {
      const res = await fetch(`/api/businesses/${workspace.business.id}/audit`, {
        method: "POST",
      });
      const data = await res.json();
      if (data.workspace) {
        setWorkspace(data.workspace);
        syncBusinessList(data.workspace.business);
        notify(
          `Audit complete — Score: ${data.workspace.latestAudit?.overallScore ?? 0}/100`
        );
      }
    } finally {
      clearInterval(timer);
      setAgentStepIdx(null);
      setBusyKey(null);
    }
  }

  async function handleApplyFix(fixId: string, editedValue?: string) {
    setBusyKey(fixId);
    try {
      const res = await fetch(`/api/businesses/${workspace.business.id}/fixes`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fixId,
          action: "apply",
          proposedValue: editedValue,
        }),
      });
      const data = await res.json();
      if (data.workspace) {
        setWorkspace(data.workspace);
        syncBusinessList(data.workspace.business);
        notify(data.syncNote || "Fix applied & audit score updated.");
      }
    } finally {
      setBusyKey(null);
    }
  }

  async function handleApplyAllPending() {
    const pending = workspace.fixes.filter((f) => f.status === "pending");
    if (pending.length === 0) return;
    setBusyKey("apply_all");
    try {
      let latestWorkspace = workspace;
      for (const fix of pending) {
        const res = await fetch(
          `/api/businesses/${workspace.business.id}/fixes`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ fixId: fix.id, action: "apply" }),
          }
        );
        const data = await res.json();
        if (data.workspace) {
          latestWorkspace = data.workspace;
        }
      }
      setWorkspace(latestWorkspace);
      syncBusinessList(latestWorkspace.business);
      notify(
        `Applied ${pending.length} fixes — New Score: ${latestWorkspace.latestAudit?.overallScore ?? 0}/100`
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handleDismissFix(fixId: string) {
    setBusyKey(fixId);
    try {
      const res = await fetch(`/api/businesses/${workspace.business.id}/fixes`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fixId, action: "dismiss" }),
      });
      const data = await res.json();
      if (data.workspace) {
        setWorkspace(data.workspace);
      }
    } finally {
      setBusyKey(null);
    }
  }

  async function handleDraftAllReviews() {
    setBusyKey("draft_all");
    try {
      const res = await fetch(
        `/api/businesses/${workspace.business.id}/reviews`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "draft_all" }),
        }
      );
      const data = await res.json();
      if (data.workspace) {
        setWorkspace(data.workspace);
        notify("Generated agent replies for all pending reviews.");
      }
    } finally {
      setBusyKey(null);
    }
  }

  async function handleDraftOneReview(reviewId: string, tone: ReplyTone) {
    setBusyKey(`draft_${reviewId}`);
    try {
      const res = await fetch(
        `/api/businesses/${workspace.business.id}/reviews`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "draft", reviewId, tone }),
        }
      );
      const data = await res.json();
      if (data.workspace) setWorkspace(data.workspace);
    } finally {
      setBusyKey(null);
    }
  }

  async function handlePublishReply(reviewId: string, replyText: string) {
    setBusyKey(`pub_${reviewId}`);
    try {
      const res = await fetch(
        `/api/businesses/${workspace.business.id}/reviews`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "publish", reviewId, replyText }),
        }
      );
      const data = await res.json();
      if (data.workspace) {
        setWorkspace(data.workspace);
        notify("Review reply published & reputation score updated.");
      }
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
      const res = await fetch(
        `/api/businesses/${workspace.business.id}/reviews`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (data.workspace) {
        setWorkspace(data.workspace);
        notify("Review logged with AI draft reply.");
      }
    } finally {
      setBusyKey(null);
    }
  }

  async function handleGeneratePost(postType: GbpPostType, topic?: string) {
    setBusyKey("gen_post");
    try {
      const res = await fetch(`/api/businesses/${workspace.business.id}/posts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postType, topic }),
      });
      const data = await res.json();
      if (data.workspace) {
        setWorkspace(data.workspace);
        notify("Drafted new Google Business Profile post.");
      }
    } finally {
      setBusyKey(null);
    }
  }

  async function handlePublishPost(postId: string) {
    setBusyKey(`pub_post_${postId}`);
    try {
      const res = await fetch(`/api/businesses/${workspace.business.id}/posts`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postId, status: "published" }),
      });
      const data = await res.json();
      if (data.workspace) {
        setWorkspace(data.workspace);
        notify("Google Post published & engagement score updated.");
      }
    } finally {
      setBusyKey(null);
    }
  }

  async function handleGenerateQna() {
    setBusyKey("gen_qna");
    try {
      const res = await fetch(`/api/businesses/${workspace.business.id}/qna`, {
        method: "POST",
      });
      const data = await res.json();
      if (data.workspace) {
        setWorkspace(data.workspace);
        notify("Generated seed Q&A entries.");
      }
    } finally {
      setBusyKey(null);
    }
  }

  async function handlePublishQna(qnaId: string) {
    setBusyKey(`pub_qna_${qnaId}`);
    try {
      const res = await fetch(`/api/businesses/${workspace.business.id}/qna`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qnaId, status: "published" }),
      });
      const data = await res.json();
      if (data.workspace) {
        setWorkspace(data.workspace);
        notify("Q&A published & profile completeness updated.");
      }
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
                className="h-9 px-3 text-xs sm:text-sm font-medium bg-paper-elevated border border-[var(--rule-strong)] rounded-[6px] text-ink max-w-[200px] sm:max-w-[280px] truncate focus:outline-none focus:border-[var(--signal)]"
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
          <div className="fixed bottom-5 right-5 z-40 px-4 py-2.5 text-xs font-medium bg-ink text-paper rounded-[8px] shadow-[var(--shadow-float)] flex items-center gap-2 animate-enter">
            <CheckCircle2 className="w-4 h-4 text-[var(--signal-bright)]" />
            <span>{toast}</span>
          </div>
        )}

        {/* Live Multi-Agent Pipeline Strip when Audit Runs */}
        {agentStepIdx !== null && (
          <div className="ledger-card px-4 py-3 flex flex-wrap items-center justify-between gap-3 bg-paper-elevated animate-enter">
            <div className="flex items-center gap-2 text-xs font-medium text-ink">
              <Loader2 className="w-4 h-4 text-[var(--signal)] animate-spin" />
              <span>Multi-Agent Pipeline Running:</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {AGENT_PIPELINE_STEPS.map((step, i) => (
                <span
                  key={step}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono rounded-[5px] border transition-colors ${
                    i < agentStepIdx
                      ? "bg-[var(--signal-soft)] text-[var(--signal)] border-[rgba(15,107,74,0.22)]"
                      : i === agentStepIdx
                        ? "bg-ink text-paper border-ink"
                        : "bg-paper-recessed text-ink-muted border-[var(--rule)]"
                  }`}
                >
                  {i < agentStepIdx && <CheckCircle2 className="w-3 h-3" />}
                  {step}
                </span>
              ))}
            </div>
          </div>
        )}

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
              onClick={() => setActiveTab(nextMove.destination as WorkbenchTab)}
              className="btn-transition inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium text-[var(--signal)] bg-paper-elevated hover:bg-paper border border-[rgba(15,107,74,0.25)] rounded-[6px] cursor-pointer shrink-0"
            >
              <span>{nextMove.action}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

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
                label: "Posts & Q&A",
                icon: Megaphone,
                badge:
                  workspace.posts.filter((p) => p.status === "draft").length +
                  workspace.qna.filter((q) => q.status === "draft").length,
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
      </main>

      <IntakeModal
        open={intakeOpen}
        onClose={() => setIntakeOpen(false)}
        onCreated={(newWs) => {
          setWorkspace(newWs);
          syncBusinessList(newWs.business);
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
        onLocationBound={(nextWorkspace) => {
          setWorkspace(nextWorkspace);
          syncBusinessList(nextWorkspace.business);
        }}
      />
    </div>
  );
}
