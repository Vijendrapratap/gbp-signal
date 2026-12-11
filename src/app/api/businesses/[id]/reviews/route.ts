import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiSecret } from "@/lib/auth";
import {
  createReview,
  getBusinessByIdOrSlug,
  getBusinessWorkspace,
  listReviews,
  logActivity,
  updateReview,
} from "@/lib/db";
import { generateReviewReplyDraft } from "@/lib/agents/review-agent";
import { runFullAuditAndGenerateFixes } from "@/lib/workspace-service";

const CreateReviewSchema = z.object({
  authorName: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  comment: z.string().min(2),
});

const PatchReviewSchema = z.object({
  action: z.enum(["draft", "draft_all", "publish"]),
  reviewId: z.string().optional(),
  tone: z
    .enum(["warm_local", "professional_concise", "service_recovery"])
    .optional(),
  replyText: z.string().optional(),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = requireApiSecret(request);
  if (denied) return denied;
  const { id } = await params;
  const business = getBusinessByIdOrSlug(id);
  if (!business) {
    return NextResponse.json({ error: "Business not found" }, { status: 404 });
  }

  const parsed = CreateReviewSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid review" }, { status: 400 });
  }

  const { authorName, rating, comment } = parsed.data;
  const created = createReview({
    id: crypto.randomUUID(),
    businessId: business.id,
    authorName,
    rating,
    comment,
    reviewDate: new Date().toISOString().slice(0, 10),
    sentiment: rating >= 4 ? "positive" : rating === 3 ? "neutral" : "negative",
    replyText: "",
    draftReplyText: "",
    replyTone: rating <= 3 ? "service_recovery" : "warm_local",
    replyStatus: "unanswered",
    keywordsUsed: [],
  });

  const draft = await generateReviewReplyDraft(business, created, created.replyTone);
  updateReview(created.id, {
    draftReplyText: draft.draftReplyText,
    keywordsUsed: draft.keywordsUsed,
    replyTone: draft.replyTone,
    replyStatus: "drafted",
  });

  const workspace = await runFullAuditAndGenerateFixes(business.id);
  return NextResponse.json({ workspace }, { status: 201 });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = requireApiSecret(request);
  if (denied) return denied;
  const { id } = await params;
  const business = getBusinessByIdOrSlug(id);
  if (!business) {
    return NextResponse.json({ error: "Business not found" }, { status: 404 });
  }

  const parsed = PatchReviewSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid review action" }, { status: 400 });
  }

  const { action, reviewId, tone, replyText } = parsed.data;
  const reviews = listReviews(business.id);

  if (action === "draft_all") {
    const pending = reviews.filter((r) => r.replyStatus !== "published");
    const CHUNK_SIZE = 4;
    for (let i = 0; i < pending.length; i += CHUNK_SIZE) {
      const batch = pending.slice(i, i + CHUNK_SIZE);
      await Promise.all(
        batch.map(async (review) => {
          const selectedTone =
            tone ?? (review.rating <= 3 ? "service_recovery" : "warm_local");
          const draft = await generateReviewReplyDraft(business, review, selectedTone);
          updateReview(review.id, {
            draftReplyText: draft.draftReplyText,
            keywordsUsed: draft.keywordsUsed,
            replyTone: draft.replyTone,
            replyStatus: "drafted",
          });
        })
      );
    }
    logActivity({
      businessId: business.id,
      actor: "agent",
      actionType: "reviews_drafted",
      summary: `Drafted replies for ${pending.length} pending reviews`,
    });
    const workspace = getBusinessWorkspace(business.id);
    return NextResponse.json({ workspace });
  }

  const target = reviews.find((r) => r.id === reviewId);
  if (!target) {
    return NextResponse.json({ error: "Review not found" }, { status: 404 });
  }

  if (action === "draft") {
    const selectedTone =
      tone ?? (target.rating <= 3 ? "service_recovery" : "warm_local");
    const draft = await generateReviewReplyDraft(business, target, selectedTone);
    updateReview(target.id, {
      draftReplyText: draft.draftReplyText,
      keywordsUsed: draft.keywordsUsed,
      replyTone: draft.replyTone,
      replyStatus: "drafted",
    });
    const workspace = getBusinessWorkspace(business.id);
    return NextResponse.json({ workspace });
  }

  const finalReply = replyText?.trim() || target.draftReplyText || target.replyText;
  if (!finalReply) {
    return NextResponse.json({ error: "Reply text cannot be empty" }, { status: 400 });
  }

  updateReview(target.id, {
    replyText: finalReply,
    draftReplyText: finalReply,
    replyStatus: "published",
  });

  logActivity({
    businessId: business.id,
    actor: "operator",
    actionType: "review_replied",
    summary: `Published reply to ${target.authorName}'s ${target.rating}★ review`,
  });

  const workspace = await runFullAuditAndGenerateFixes(business.id);
  return NextResponse.json({ workspace });
}
