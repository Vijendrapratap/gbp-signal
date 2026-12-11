"use client";

import { useState } from "react";
import { Calendar, Code2, HelpCircle, Megaphone, Send, Sparkles } from "lucide-react";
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

function buildFaqPageSchema(items: QnaItem[]): string {
  const publishedOrAll = items.filter((i) => i.status === "published");
  const source = publishedOrAll.length > 0 ? publishedOrAll : items;
  const payload = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: source.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
  return `<script type="application/ld+json">\n${JSON.stringify(payload, null, 2)}\n</script>`;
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
  const [showFaqSchema, setShowFaqSchema] = useState(false);

  const faqSchemaSnippet = qna.length > 0 ? buildFaqPageSchema(qna) : "";

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-enter">
      {/* Left: Google Posts Studio */}
      <section className="space-y-4">
        <div className="ledger-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[var(--signal)]" />
              <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold text-ink">
                Google Posts Studio
              </h2>
            </div>
            <span className="text-[11px] font-mono text-ink-muted">
              30-Day Freshness Signal
            </span>
          </div>
          <p className="text-xs sm:text-sm text-ink-secondary">
            Draft weekly Updates, Offers, or Events with UTM-tracked CTA links.
            Marking a post published updates your 30-day freshness count.
          </p>

          {canOperate ? (
            <div className="flex flex-col sm:flex-row gap-2">
              <select
                value={postType}
                onChange={(e) => setPostType(e.target.value as GbpPostType)}
                className="h-9 px-3 text-xs font-medium bg-paper-recessed border border-[var(--rule)] rounded-[6px] text-ink focus:outline-none focus:border-[var(--signal)]"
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
                className="flex-1 h-9 px-3 text-xs bg-paper-recessed border border-[var(--rule)] rounded-[6px] text-ink focus:outline-none focus:border-[var(--signal)]"
              />
              <button
                type="button"
                disabled={busyKey === "gen_post"}
                onClick={async () => {
                  await onGeneratePost(postType, topic);
                  setTopic("");
                }}
                className="btn-transition inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-xs font-medium text-white bg-[var(--signal)] hover:bg-[var(--signal-hover)] rounded-[6px] cursor-pointer disabled:opacity-50 shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {busyKey === "gen_post" ? "Drafting..." : "Draft Post"}
              </button>
            </div>
          ) : (
            <p className="text-xs text-ink-tertiary">
              Agency operator mode is disabled in Client View.
            </p>
          )}
        </div>

        <div className="space-y-3">
          {posts.length === 0 ? (
            <div className="ledger-card p-6 text-center text-xs text-ink-tertiary">
              No Google Posts drafted yet. Draft a weekly Update or Offer above.
            </div>
          ) : (
            [...posts]
              .sort(
                (a, b) =>
                  Number(a.status === "published") -
                  Number(b.status === "published")
              )
              .map((post) => (
                <article key={post.id} className="ledger-card p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono uppercase px-2 py-0.5 bg-paper-recessed border border-[var(--rule)] rounded-[4px] text-ink-secondary">
                        {post.postType}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono text-ink-muted">
                        <Calendar className="w-3 h-3" />
                        {post.scheduledFor}
                      </span>
                    </div>
                    <span
                      className={`text-[11px] font-mono uppercase px-2 py-0.5 rounded-[4px] border ${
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
                    <span className="text-[11px] font-mono text-ink-tertiary truncate max-w-[55%]">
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
                          className="btn-transition inline-flex items-center gap-1 h-8 px-3 text-xs font-medium text-white bg-[var(--signal)] hover:bg-[var(--signal-hover)] rounded-[6px] cursor-pointer disabled:opacity-50"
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

      {/* Right: Website FAQs & FAQPage Schema (AI-Answer Readiness) */}
      <section className="space-y-4">
        <div className="ledger-card p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-[var(--signal)]" />
                <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold text-ink">
                  Website FAQs &amp; AI-Answer Readiness
                </h2>
              </div>
              <p className="text-xs text-ink-secondary leading-relaxed">
                Google retired the legacy GBP Q&amp;A API in favor of Maps&apos;
                AI &ldquo;Ask&rdquo; answers. Publish these FAQs with{" "}
                <code className="font-mono text-[11px]">FAQPage</code> schema on
                your site so Google AI cites accurate facts.
              </p>
            </div>

            {canOperate && (
              <button
                type="button"
                disabled={busyKey === "gen_qna"}
                onClick={onGenerateQna}
                className="btn-transition inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium text-white bg-[var(--signal)] hover:bg-[var(--signal-hover)] rounded-[6px] cursor-pointer disabled:opacity-50 shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {busyKey === "gen_qna" ? "Generating..." : "Generate FAQs"}
              </button>
            )}
          </div>

          {qna.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--rule)]">
              <button
                type="button"
                onClick={() => setShowFaqSchema((prev) => !prev)}
                className="btn-transition inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-mono text-ink-secondary bg-paper-recessed hover:bg-paper-inset border border-[var(--rule)] rounded-[6px] cursor-pointer"
              >
                <Code2 className="w-3.5 h-3.5 text-[var(--signal)]" />
                {showFaqSchema ? "Hide FAQPage Schema" : "View FAQPage JSON-LD"}
              </button>
              <CopySnippetButton
                value={faqSchemaSnippet}
                label="Copy FAQPage Schema"
              />
            </div>
          )}

          {showFaqSchema && faqSchemaSnippet && (
            <pre className="p-3 text-[11px] font-mono bg-paper-recessed border border-[var(--rule)] rounded-[6px] overflow-x-auto max-h-56 text-ink-secondary">
              {faqSchemaSnippet}
            </pre>
          )}
        </div>

        <div className="space-y-3">
          {qna.length === 0 ? (
            <div className="ledger-card p-6 text-center text-xs text-ink-tertiary">
              No Website FAQs generated yet. Click &ldquo;Generate FAQs&rdquo;
              to build AI-answer ready customer FAQs and FAQPage JSON-LD.
            </div>
          ) : (
            qna.map((item) => (
              <article key={item.id} className="ledger-card p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono text-ink-muted">
                    Topic: {item.targetKeyword}
                  </span>
                  <span
                    className={`text-[11px] font-mono uppercase px-2 py-0.5 rounded-[4px] border ${
                      item.status === "published"
                        ? "bg-[var(--signal-soft)] text-[var(--signal)] border-[rgba(15,107,74,0.22)]"
                        : "bg-[var(--warn-soft)] text-[var(--warn)] border-[rgba(180,83,9,0.22)]"
                    }`}
                  >
                    {item.status === "published" ? "On Website" : item.status}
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
                    label="Copy FAQ"
                  />
                  {canOperate && item.status !== "published" && (
                    <button
                      type="button"
                      disabled={busyKey === `pub_qna_${item.id}`}
                      onClick={() => onPublishQna(item.id)}
                      className="btn-transition inline-flex items-center gap-1 h-8 px-3 text-xs font-medium text-white bg-[var(--signal)] hover:bg-[var(--signal-hover)] rounded-[6px] cursor-pointer disabled:opacity-50"
                    >
                      <Send className="w-3 h-3" />
                      Mark Published on Site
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
