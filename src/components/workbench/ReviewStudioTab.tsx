"use client";

import { useState } from "react";
import { MessageSquarePlus, Send, Sparkles, Star } from "lucide-react";
import type { BusinessReview, ReplyTone } from "@/lib/types";
import { CopySnippetButton } from "./ui-primitives";

interface ReviewStudioTabProps {
  reviews: BusinessReview[];
  busyKey: string | null;
  onDraftAll: () => Promise<void>;
  onDraftOne: (reviewId: string, tone: ReplyTone) => Promise<void>;
  onPublishReply: (reviewId: string, replyText: string) => Promise<void>;
  onAddReview: (payload: {
    authorName: string;
    rating: number;
    comment: string;
  }) => Promise<void>;
}

const TONE_LABELS: Record<ReplyTone, string> = {
  warm_local: "Warm & Local",
  professional_concise: "Professional",
  service_recovery: "Service Recovery",
};

export function ReviewStudioTab({
  reviews,
  busyKey,
  onDraftAll,
  onDraftOne,
  onPublishReply,
  onAddReview,
}: ReviewStudioTabProps) {
  const [draftEdits, setDraftEdits] = useState<Record<string, string>>({});
  const [toneEdits, setToneEdits] = useState<Record<string, ReplyTone>>({});
  const [filterStatus, setFilterStatus] = useState<
    "all" | "pending" | "published"
  >("all");
  const [showAddForm, setShowAddForm] = useState(false);
  const [newAuthor, setNewAuthor] = useState("");
  const [newRating, setNewRating] = useState(5);
  const [newComment, setNewComment] = useState("");

  const unansweredCount = reviews.filter(
    (r) => r.replyStatus !== "published"
  ).length;

  const visibleReviews = reviews.filter((r) => {
    if (filterStatus === "pending") return r.replyStatus !== "published";
    if (filterStatus === "published") return r.replyStatus === "published";
    return true;
  });

  async function handleCreateReview(e: React.FormEvent) {
    e.preventDefault();
    if (!newAuthor.trim() || !newComment.trim()) return;
    await onAddReview({
      authorName: newAuthor.trim(),
      rating: newRating,
      comment: newComment.trim(),
    });
    setNewAuthor("");
    setNewComment("");
    setNewRating(5);
    setShowAddForm(false);
  }

  return (
    <div className="space-y-4 animate-enter">
      <div className="ledger-card px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold text-ink">
            Review &amp; Reputation Reply Agent
          </h2>
          <p className="text-xs text-ink-secondary">
            {unansweredCount} pending{" "}
            {unansweredCount === 1 ? "review" : "reviews"} — replies weave in
            service + city keywords naturally while matching customer sentiment.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex p-0.5 bg-paper-recessed border border-[var(--rule)] rounded-[6px]">
            {(
              [
                { id: "all", label: `All (${reviews.length})` },
                { id: "pending", label: `Pending (${unansweredCount})` },
                {
                  id: "published",
                  label: `Published (${reviews.length - unansweredCount})`,
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilterStatus(opt.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-[4px] cursor-pointer transition-colors ${
                  filterStatus === opt.id
                    ? "bg-paper-elevated text-ink shadow-xs"
                    : "text-ink-tertiary hover:text-ink"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="btn-transition inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium text-ink-secondary bg-paper-recessed hover:bg-paper-inset border border-[var(--rule)] rounded-[6px] cursor-pointer"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
            Add Review
          </button>
          <button
            type="button"
            disabled={busyKey === "draft_all" || unansweredCount === 0}
            onClick={onDraftAll}
            className="btn-transition inline-flex items-center gap-1.5 h-8 px-3.5 text-xs font-medium text-white bg-[var(--signal)] hover:bg-[var(--signal-hover)] rounded-[6px] cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {busyKey === "draft_all"
              ? "Drafting All..."
              : `Draft All (${unansweredCount})`}
          </button>
        </div>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleCreateReview}
          className="ledger-card p-4 space-y-3 bg-paper-elevated animate-enter"
        >
          <div className="text-xs font-mono uppercase tracking-wider text-ink-tertiary">
            Log Incoming Customer Review (Auto-Drafts Agent Reply)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              placeholder="Reviewer Name (e.g. David Chen)"
              value={newAuthor}
              onChange={(e) => setNewAuthor(e.target.value)}
              required
              className="h-9 px-3 text-sm bg-paper-recessed border border-[var(--rule)] rounded-[6px] text-ink focus:outline-none focus:border-[var(--signal)]"
            />
            <select
              value={newRating}
              onChange={(e) => setNewRating(Number(e.target.value))}
              className="h-9 px-3 text-sm bg-paper-recessed border border-[var(--rule)] rounded-[6px] text-ink focus:outline-none focus:border-[var(--signal)]"
            >
              {[5, 4, 3, 2, 1].map((r) => (
                <option key={r} value={r}>
                  {r} Star{r > 1 ? "s" : ""}
                </option>
              ))}
            </select>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="btn-transition h-9 px-3 text-xs font-medium text-ink-secondary border border-[var(--rule)] rounded-[6px] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyKey === "add_review"}
                className="btn-transition h-9 px-4 text-xs font-medium text-white bg-[var(--signal)] rounded-[6px] cursor-pointer disabled:opacity-50"
              >
                {busyKey === "add_review" ? "Saving..." : "Save & Draft"}
              </button>
            </div>
          </div>
          <textarea
            rows={2}
            placeholder="Paste customer review text..."
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            required
            className="w-full p-2.5 text-sm bg-paper-recessed border border-[var(--rule)] rounded-[6px] text-ink focus:outline-none focus:border-[var(--signal)]"
          />
        </form>
      )}

      <div className="space-y-4">
        {visibleReviews.map((review) => {
          const activeTone = toneEdits[review.id] ?? review.replyTone;
          const activeText =
            draftEdits[review.id] ??
            (review.replyStatus === "published"
              ? review.replyText
              : review.draftReplyText);
          const isPublished = review.replyStatus === "published";

          return (
            <article key={review.id} className="ledger-card p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-sm font-semibold text-ink">
                    {review.authorName}
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-[var(--warn)]">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`w-3.5 h-3.5 ${
                          i < review.rating
                            ? "fill-current"
                            : "text-ink-muted opacity-30"
                        }`}
                      />
                    ))}
                  </span>
                  <span className="text-xs font-mono text-ink-muted">
                    {review.reviewDate}
                  </span>
                  <span
                    className={`text-[11px] font-mono uppercase px-2 py-0.5 rounded-[5px] border ${
                      review.sentiment === "negative"
                        ? "bg-[var(--critical-soft)] text-[var(--critical)] border-[rgba(185,28,28,0.22)]"
                        : "bg-[var(--signal-soft)] text-[var(--signal)] border-[rgba(15,107,74,0.22)]"
                    }`}
                  >
                    {review.sentiment}
                  </span>
                </div>

                <span
                  className={`text-[11px] font-mono uppercase px-2 py-0.5 rounded-[5px] border self-start sm:self-auto ${
                    isPublished
                      ? "bg-[var(--signal-soft)] text-[var(--signal)] border-[rgba(15,107,74,0.22)]"
                      : review.replyStatus === "drafted"
                        ? "bg-[var(--warn-soft)] text-[var(--warn)] border-[rgba(180,83,9,0.22)]"
                        : "bg-paper-recessed text-ink-tertiary border-[var(--rule)]"
                  }`}
                >
                  {isPublished
                    ? "Published Reply"
                    : review.replyStatus === "drafted"
                      ? "Agent Draft Ready"
                      : "Unanswered"}
                </span>
              </div>

              <blockquote className="text-sm text-ink-secondary pl-3.5 border-l-2 border-[var(--rule-strong)] leading-relaxed">
                {review.comment}
              </blockquote>

              <div className="bg-paper-recessed border border-[var(--rule)] rounded-[8px] p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-ink-tertiary">
                      Owner Reply Tone:
                    </span>
                    <select
                      value={activeTone}
                      onChange={(e) =>
                        setToneEdits((prev) => ({
                          ...prev,
                          [review.id]: e.target.value as ReplyTone,
                        }))
                      }
                      className="h-7 px-2 text-xs bg-paper-elevated border border-[var(--rule)] rounded-[5px] text-ink focus:outline-none focus:border-[var(--signal)]"
                    >
                      {(Object.keys(TONE_LABELS) as ReplyTone[]).map((t) => (
                        <option key={t} value={t}>
                          {TONE_LABELS[t]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    {activeText && (
                      <CopySnippetButton value={activeText} label="Copy" />
                    )}
                    <button
                      type="button"
                      disabled={busyKey === `draft_${review.id}`}
                      onClick={() => onDraftOne(review.id, activeTone)}
                      className="btn-transition inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium text-ink bg-paper-elevated hover:bg-paper-inset border border-[var(--rule-strong)] rounded-[6px] cursor-pointer disabled:opacity-50"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[var(--signal)]" />
                      {busyKey === `draft_${review.id}`
                        ? "Generating..."
                        : activeText
                          ? "Regenerate"
                          : "Generate Reply"}
                    </button>
                    <button
                      type="button"
                      disabled={
                        !activeText?.trim() || busyKey === `pub_${review.id}`
                      }
                      onClick={() => onPublishReply(review.id, activeText)}
                      className="btn-transition inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium text-white bg-[var(--signal)] hover:bg-[var(--signal-hover)] rounded-[6px] cursor-pointer disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {isPublished ? "Update Reply" : "Publish Reply"}
                    </button>
                  </div>
                </div>

                <textarea
                  rows={3}
                  value={activeText}
                  placeholder="Click 'Generate Reply' or write a custom owner response..."
                  onChange={(e) =>
                    setDraftEdits((prev) => ({
                      ...prev,
                      [review.id]: e.target.value,
                    }))
                  }
                  className="w-full p-2.5 text-sm bg-paper-elevated border border-[var(--rule)] rounded-[6px] text-ink focus:outline-none focus:border-[var(--signal)]"
                />

                {review.keywordsUsed.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-ink-tertiary">
                    <span className="font-mono uppercase">
                      SEO keywords woven:
                    </span>
                    {review.keywordsUsed.map((kw) => (
                      <span
                        key={kw}
                        className="px-1.5 py-0.5 bg-paper-elevated border border-[var(--rule)] rounded-[4px] font-mono text-ink-secondary"
                      >
                        {kw}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
