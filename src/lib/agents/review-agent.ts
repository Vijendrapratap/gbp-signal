import type { BusinessProfile, BusinessReview, ReplyTone } from "../types";
import { callLlmJson } from "./llm";

function pickMentionedKeyword(business: BusinessProfile, comment: string): string {
  const lower = comment.toLowerCase();
  const matchingService = business.services.find((s) =>
    lower.includes(s.name.toLowerCase().split(" ")[0])
  );
  if (matchingService) {
    return `${matchingService.name.toLowerCase()} in ${business.city || "our area"}`;
  }
  if (business.targetKeywords.length > 0) {
    return business.targetKeywords[0];
  }
  return `${business.primaryCategory.toLowerCase()} in ${business.city || "town"}`;
}

function buildDeterministicReply(
  business: BusinessProfile,
  review: BusinessReview,
  tone: ReplyTone
): { draftReplyText: string; keywordsUsed: string[] } {
  const firstName = review.authorName.split(" ")[0] || "there";
  const kw = pickMentionedKeyword(business, review.comment);
  const city = business.city || "the local community";

  if (review.rating <= 3 || tone === "service_recovery") {
    return {
      draftReplyText: `Hi ${firstName}, thank you for sharing your candid feedback about your recent visit to ${business.name}. We hold ourselves to a high standard for ${kw}, and we are sorry we fell short on this occasion. Please reach out directly at ${business.phone || "our office"} so our manager can make this right for you.`,
      keywordsUsed: [kw],
    };
  }

  if (tone === "professional_concise") {
    return {
      draftReplyText: `Thank you for the ${review.rating}-star review, ${firstName}. We appreciate your trust in ${business.name} for ${kw} and look forward to serving you again in ${city}.`,
      keywordsUsed: [kw],
    };
  }

  return {
    draftReplyText: `Thank you so much for taking the time to share your experience, ${firstName}! Our entire team at ${business.name} loves helping neighbors across ${city} with ${kw}. We truly appreciate your support and look forward to welcoming you back soon.`,
    keywordsUsed: [kw],
  };
}

export async function generateReviewReplyDraft(
  business: BusinessProfile,
  review: BusinessReview,
  tone: ReplyTone = review.rating <= 3 ? "service_recovery" : "warm_local"
): Promise<{ draftReplyText: string; keywordsUsed: string[]; replyTone: ReplyTone }> {
  const fallback = buildDeterministicReply(business, review, tone);

  const llmResult = await callLlmJson<{
    reply: string;
    keywordsUsed: string[];
  }>(
    "You are a Reputation & Local SEO Agent drafting an authentic owner reply to a Google Business Profile review. Keep it under 75 words, sound human, reference specifics from the review without leaking private info, weave 1 local keyword naturally, and offer a direct contact line if rating <= 3. Return JSON: {\"reply\": string, \"keywordsUsed\": string[]}.",
    JSON.stringify({
      businessName: business.name,
      category: business.primaryCategory,
      city: business.city,
      phone: business.phone,
      targetKeywords: business.targetKeywords,
      tone,
      review: {
        author: review.authorName,
        rating: review.rating,
        comment: review.comment,
      },
    })
  );

  if (llmResult?.data?.reply) {
    return {
      draftReplyText: llmResult.data.reply,
      keywordsUsed: llmResult.data.keywordsUsed ?? fallback.keywordsUsed,
      replyTone: tone,
    };
  }

  return {
    draftReplyText: fallback.draftReplyText,
    keywordsUsed: fallback.keywordsUsed,
    replyTone: tone,
  };
}
