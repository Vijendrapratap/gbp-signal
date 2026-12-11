"use client";

import { useState } from "react";
import { Calendar, HelpCircle, Megaphone, Send, Sparkles } from "lucide-react";
import type { GbpPost, GbpPostType, QnaItem } from "@/lib/types";
import { CopySnippetButton } from "./ui-primitives";

interface PostsQnaTabProps {
  posts: GbpPost[];
  qna: QnaItem[];
  busyKey: string | null;
  onGeneratePost: (postType: GbpPostType, topic?: string) => Promise<void>;
  onPublishPost: (postId: string) => Promise<void>;
  onGenerateQna: () => Promise<void>;
  onPublishQna: (qnaId: string) => Promise<void>;
  canOperate: boolean;
}

export function PostsQnaTab({
  posts,
  qna,
  busyKey,
  onGeneratePost,
  onPublishPost,
  onGenerateQna,
  onPublishQna,
  canOperate,
}: PostsQnaTabProps) {
  const [postType, setPostType] = useState<GbpPostType>("update");
  const [topic, setTopic] = useState("");

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Left: Google Posts Studio */}
      <section className="space-y-4">
        <div className="ledger-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[var(--signal)]" />
              <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold text-ink">
                Posts
              </h2>
            </div>
          </div>
          <p className="text-sm text-ink-secondary">
            An update, offer, or event. It counts toward the score after you publish it.
          </p>

          {canOperate ? <div className="flex flex-col sm:flex-row gap-2">
            <select
              value={postType}
              onChange={(e) => setPostType(e.target.value as GbpPostType)}
              className="h-9 px-3 text-xs font-medium bg-paper-recessed border border-[var(--rule)] rounded-[4px] text-ink focus:outline-none focus:border-[var(--signal)]"
            >
              <option value="update">What&apos;s New / Update</option>
              <option value="offer">Promotional Offer</option>
              <option value="event">Local Event</option>
            </select>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Optional focus (e.g. Same-day tooth repair)"
              className="flex-1 h-9 px-3 text-xs bg-paper-recessed border border-[var(--rule)] rounded-[4px] text-ink focus:outline-none focus:border-[var(--signal)]"
            />
            <button
              type="button"
              disabled={busyKey === "gen_post"}
              onClick={async () => {
                await onGeneratePost(postType, topic);
                setTopic("");
              }}
              className="btn-transition inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-xs font-medium text-white bg-[var(--signal)] hover:bg-[var(--signal-hover)] rounded-[4px] cursor-pointer disabled:opacity-50 shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {busyKey === "gen_post" ? "Drafting..." : "Draft Post"}
            </button>
          </div> : (
            <p className="text-xs text-ink-tertiary">The agency drafts the posts.</p>
          )}
        </div>

        <div className="space-y-3">
          {posts.length === 0 ? (
            <div className="ledger-card p-6 text-center text-xs text-ink-tertiary">
              No Google Posts drafted yet. Click &ldquo;Draft Post&rdquo; above to
              generate your first weekly GBP update.
            </div>
          ) : (
            [...posts]
              .sort((a, b) => Number(a.status === "published") - Number(b.status === "published"))
              .map((post) => (
              <article key={post.id} className="ledger-card p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 bg-paper-recessed border border-[var(--rule)] rounded-[3px] text-ink-secondary">
                      {post.postType}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono text-ink-muted">
                      <Calendar className="w-3 h-3" />
                      {post.scheduledFor}
                    </span>
                  </div>
                  <span
                    className={`text-[11px] font-mono uppercase px-2 py-0.5 rounded-[3px] border ${
                      post.status === "published"
                        ? "bg-[var(--signal-soft)] text-[var(--signal)] border-[rgba(15,107,74,0.22)]"
                        : "bg-[var(--warn-soft)] text-[var(--warn)] border-[rgba(180,83,9,0.22)]"
                    }`}
                  >
                    {post.status}
                  </span>
                </div>

                <h3 className="text-sm font-semibold text-ink">{post.title}</h3>
                <p className="text-xs text-ink-secondary leading-relaxed">
                  {post.body}
                </p>

                <div className="flex items-center justify-between pt-2 border-t border-[var(--rule)]">
                  <span className="text-[11px] font-mono text-ink-tertiary">
                    CTA: {post.ctaType} · KW: {post.targetKeyword}
                  </span>
                  <div className="flex items-center gap-2">
                    <CopySnippetButton
                      value={`${post.title}\n\n${post.body}`}
                      label="Copy"
                    />
                    {canOperate && post.status !== "published" && (
                      <button
                        type="button"
                        disabled={busyKey === `pub_post_${post.id}`}
                        onClick={() => onPublishPost(post.id)}
                        className="btn-transition inline-flex items-center gap-1 h-8 px-3 text-xs font-medium text-white bg-[var(--signal)] hover:bg-[var(--signal-hover)] rounded-[4px] cursor-pointer disabled:opacity-50"
                      >
                        <Send className="w-3 h-3" />
                        Mark Published
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))
          )}
        </div>
      </section>

      {/* Right: Q&A Seeder */}
      <section className="space-y-4">
        <div className="ledger-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-[var(--signal)]" />
              <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold text-ink">
                Questions
              </h2>
            </div>
            <p className="text-sm text-ink-secondary">
              Answer the questions customers will ask before someone else does.
            </p>
          </div>

          {canOperate && <button
            type="button"
            disabled={busyKey === "gen_qna"}
            onClick={onGenerateQna}
            className="btn-transition inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium text-white bg-[var(--signal)] hover:bg-[var(--signal-hover)] rounded-[4px] cursor-pointer disabled:opacity-50 shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {busyKey === "gen_qna" ? "Generating..." : "Generate FAQs"}
          </button>}
        </div>

        <div className="space-y-3">
          {qna.length === 0 ? (
            <div className="ledger-card p-6 text-center text-xs text-ink-tertiary">
              No Q&amp;A entries queued yet. Click &ldquo;Generate FAQs&rdquo; to
              build high-intent customer questions and owner answers.
            </div>
          ) : (
            [...qna]
              .sort((a, b) => Number(a.status === "published") - Number(b.status === "published"))
              .map((item) => (
              <article key={item.id} className="ledger-card p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono text-ink-muted">
                    KW: {item.targetKeyword}
                  </span>
                  <span
                    className={`text-[11px] font-mono uppercase px-2 py-0.5 rounded-[3px] border ${
                      item.status === "published"
                        ? "bg-[var(--signal-soft)] text-[var(--signal)] border-[rgba(15,107,74,0.22)]"
                        : "bg-[var(--warn-soft)] text-[var(--warn)] border-[rgba(180,83,9,0.22)]"
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
                <div className="text-sm font-semibold text-ink">
                  Q: {item.question}
                </div>
                <div className="text-xs text-ink-secondary leading-relaxed">
                  A: {item.answer}
                </div>
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--rule)]">
                  <CopySnippetButton
                    value={`Q: ${item.question}\nA: ${item.answer}`}
                    label="Copy Q&A"
                  />
                  {canOperate && item.status !== "published" && (
                    <button
                      type="button"
                      disabled={busyKey === `pub_qna_${item.id}`}
                      onClick={() => onPublishQna(item.id)}
                      className="btn-transition inline-flex items-center gap-1 h-8 px-3 text-xs font-medium text-white bg-[var(--signal)] hover:bg-[var(--signal-hover)] rounded-[4px] cursor-pointer disabled:opacity-50"
                    >
                      <Send className="w-3 h-3" />
                      Mark Published
                    </button>
                  )}
                </div>
              </article>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
