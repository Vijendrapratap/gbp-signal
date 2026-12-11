"use client";

import { useState } from "react";
import { CheckCircle2, Compass, Megaphone, MessageSquareText, Wrench } from "lucide-react";
import type {
  AgentFix,
  AuditReport,
  BusinessProfile,
  BusinessReview,
  GbpPost,
} from "@/lib/types";

interface ClientApprovalViewProps {
  token: string;
  label: string;
  expiresAt: string;
  initialBusiness: BusinessProfile;
  initialAudit: AuditReport | null;
  initialFixes: AgentFix[];
  initialReviews: BusinessReview[];
  initialPosts: GbpPost[];
}

export function ClientApprovalView({
  token,
  label,
  expiresAt,
  initialBusiness,
  initialAudit,
  initialFixes,
  initialReviews,
  initialPosts,
}: ClientApprovalViewProps) {
  const [audit, setAudit] = useState(initialAudit);
  const [fixes, setFixes] = useState(
    initialFixes.filter((f) => f.status === "pending")
  );
  const [reviews, setReviews] = useState(
    initialReviews.filter((r) => r.replyStatus !== "published")
  );
  const [posts, setPosts] = useState(
    initialPosts.filter((p) => p.status !== "published")
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  async function approveItem(
    kind: "fix" | "review" | "post",
    itemId: string,
    replyText?: string
  ) {
    setBusyId(itemId);
    try {
      const res = await fetch(`/api/approve/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, itemId, replyText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Approval failed");

      if (data.workspace) {
        setAudit(data.workspace.latestAudit);
        setFixes(
          (data.workspace.fixes as AgentFix[]).filter(
            (f) => f.status === "pending"
          )
        );
        setReviews(
          (data.workspace.reviews as BusinessReview[]).filter(
            (r) => r.replyStatus !== "published"
          )
        );
        setPosts(
          (data.workspace.posts as GbpPost[]).filter(
            (p) => p.status !== "published"
          )
        );
      }
      setBanner(data.message || "Approved.");
    } catch (err) {
      setBanner(err instanceof Error ? err.message : "Could not approve item.");
    } finally {
      setBusyId(null);
    }
  }

  const totalWaiting = fixes.length + reviews.length + posts.length;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <header className="ledger-card p-6 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-[var(--signal)] font-semibold">
            <Compass className="w-4 h-4" />
            Client Approval Queue · {label}
          </span>
          <span className="text-[11px] font-mono text-ink-muted">
            Expires {expiresAt.slice(0, 10)}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold text-ink">
              {initialBusiness.name}
            </h1>
            <p className="text-sm text-ink-secondary">
              {initialBusiness.primaryCategory} · {initialBusiness.city}{" "}
              {initialBusiness.state}
            </p>
          </div>
          {audit && (
            <div className="text-left sm:text-right">
              <div className="text-[11px] font-mono uppercase text-ink-muted">
                Current Readiness Score
              </div>
              <div className="font-[family-name:var(--font-display)] text-3xl font-bold tabular-nums text-[var(--signal)]">
                {audit.overallScore}/100
              </div>
            </div>
          )}
        </div>

        {banner && (
          <div className="p-3 text-xs font-medium bg-[var(--signal-soft)] text-[var(--signal)] border border-[rgba(15,107,74,0.25)] rounded-[6px]">
            {banner}
          </div>
        )}
      </header>

      {totalWaiting === 0 ? (
        <div className="ledger-card p-10 text-center space-y-2">
          <CheckCircle2 className="w-8 h-8 text-[var(--signal)] mx-auto" />
          <div className="font-[family-name:var(--font-display)] text-lg font-semibold text-ink">
            All caught up
          </div>
          <p className="text-sm text-ink-secondary">
            Every proposed profile update, review reply, and Google Post has been
            approved.
          </p>
        </div>
      ) : (
        <>
          {fixes.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-ink-tertiary">
                <Wrench className="w-3.5 h-3.5 text-[var(--signal)]" />
                Profile Optimizations ({fixes.length})
              </div>
              {fixes.map((fix) => (
                <article key={fix.id} className="ledger-card p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-semibold text-ink">
                        {fix.title}
                      </h2>
                      <p className="text-xs text-ink-tertiary mt-0.5">
                        {fix.rationale}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busyId === fix.id}
                      onClick={() => approveItem("fix", fix.id)}
                      className="btn-transition h-8 px-3 text-xs font-medium text-white bg-[var(--signal)] hover:bg-[var(--signal-hover)] rounded-[6px] shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      {busyId === fix.id ? "Applying..." : "Approve & Apply"}
                    </button>
                  </div>
                  <pre className="p-3 text-xs font-mono bg-paper-recessed rounded-[6px] whitespace-pre-wrap text-ink-secondary">
                    {fix.proposedValue}
                  </pre>
                </article>
              ))}
            </section>
          )}

          {reviews.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-ink-tertiary">
                <MessageSquareText className="w-3.5 h-3.5 text-[var(--signal)]" />
                Review Replies Awaiting Approval ({reviews.length})
              </div>
              {reviews.map((rev) => (
                <article key={rev.id} className="ledger-card p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-ink">
                        {rev.authorName} · {rev.rating}★
                      </div>
                      <p className="text-xs text-ink-secondary mt-1">
                        &ldquo;{rev.comment}&rdquo;
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busyId === rev.id || !rev.draftReplyText}
                      onClick={() =>
                        approveItem("review", rev.id, rev.draftReplyText)
                      }
                      className="btn-transition h-8 px-3 text-xs font-medium text-white bg-[var(--signal)] hover:bg-[var(--signal-hover)] rounded-[6px] shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      {busyId === rev.id ? "Approving..." : "Approve Reply"}
                    </button>
                  </div>
                  <div className="p-3 bg-paper-recessed rounded-[6px] text-xs text-ink">
                    {rev.draftReplyText || "Draft pending from agency."}
                  </div>
                </article>
              ))}
            </section>
          )}

          {posts.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-ink-tertiary">
                <Megaphone className="w-3.5 h-3.5 text-[var(--signal)]" />
                Google Posts Awaiting Approval ({posts.length})
              </div>
              {posts.map((post) => (
                <article key={post.id} className="ledger-card p-4 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[10px] font-mono uppercase text-[var(--signal)]">
                        {post.postType}
                      </span>
                      <h3 className="text-sm font-semibold text-ink">
                        {post.title}
                      </h3>
                    </div>
                    <button
                      type="button"
                      disabled={busyId === post.id}
                      onClick={() => approveItem("post", post.id)}
                      className="btn-transition h-8 px-3 text-xs font-medium text-white bg-[var(--signal)] hover:bg-[var(--signal-hover)] rounded-[6px] shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      {busyId === post.id ? "Approving..." : "Approve Post"}
                    </button>
                  </div>
                  <p className="text-xs text-ink-secondary">{post.body}</p>
                </article>
              ))}
            </section>
          )}
        </>
      )}
    </div>
  );
}
