import crypto from "node:crypto";
import type {
  BusinessProfile,
  GbpPost,
  GbpPostType,
  QnaItem,
} from "../types";
import { getVerticalKnowledge, interpolateTemplate } from "./gbp-catalog";
import { callLlmJson } from "./llm";

export async function generateGbpPostDraft(
  business: BusinessProfile,
  postType: GbpPostType = "update",
  customTopic?: string
): Promise<GbpPost> {
  const knowledge = getVerticalKnowledge(business.primaryCategory);
  const targetKeyword =
    business.targetKeywords[0] ||
    `${business.primaryCategory.toLowerCase()} in ${business.city || "your area"}`;
  const serviceName =
    customTopic?.trim() ||
    business.services[0]?.name ||
    knowledge.defaultServices[0]?.name ||
    business.primaryCategory;

  const ctaUrl = business.website
    ? business.website.includes("utm_source=")
      ? business.website
      : `${business.website}${business.website.includes("?") ? "&" : "?"}utm_source=google&utm_medium=organic&utm_campaign=gbp_post`
    : "";

  const scheduledDate = new Date(Date.now() + 2 * 86400000)
    .toISOString()
    .slice(0, 10);

  let title =
    postType === "offer"
      ? `Seasonal ${serviceName} Special in ${business.city || "Town"}`
      : postType === "event"
        ? `${business.name} Community Open House`
        : `Looking for ${serviceName} in ${business.city || "the Area"}?`;

  let body =
    postType === "offer"
      ? `Book your ${serviceName.toLowerCase()} consultation with ${business.name} in ${business.city || "our studio"} this month and receive priority scheduling. Our team delivers transparent pricing and attentive care for every ${targetKeyword} visit. Call ${business.phone || "us"} or tap below to reserve your spot.`
      : `At ${business.name}, we help customers across ${business.city || "our community"} with trusted ${serviceName.toLowerCase()} and responsive local service. Whether it is your first visit or ongoing care for ${targetKeyword}, our specialists are here ${Object.keys(business.hours).length >= 5 ? "all week" : "to help"}. Book online or call ${business.phone || "our team"} today.`;

  const llmResult = await callLlmJson<{ title: string; body: string }>(
    "You write high-converting Google Business Profile posts (150-300 words max, no hashtags, clear CTA, natural local keyword inclusion). Return JSON {\"title\": string, \"body\": string}.",
    JSON.stringify({
      businessName: business.name,
      city: business.city,
      category: business.primaryCategory,
      postType,
      topic: serviceName,
      targetKeyword,
      phone: business.phone,
    })
  );

  if (llmResult?.data?.title && llmResult.data.body) {
    title = llmResult.data.title;
    body = llmResult.data.body;
  }

  return {
    id: crypto.randomUUID(),
    businessId: business.id,
    postType,
    title,
    body,
    ctaType: postType === "offer" ? "BOOK" : "LEARN_MORE",
    ctaUrl,
    targetKeyword,
    status: "draft",
    scheduledFor: scheduledDate,
    createdAt: new Date().toISOString(),
  };
}

export async function generateSeedQnaItems(
  business: BusinessProfile
): Promise<QnaItem[]> {
  const knowledge = getVerticalKnowledge(business.primaryCategory);
  const now = new Date().toISOString();

  const llmResult = await callLlmJson<{
    items: Array<{ question: string; answer: string; targetKeyword: string }>;
  }>(
    "Generate 3 helpful Google Business Profile Q&A pairs that answer real customer objections (pricing, emergency/booking, parking/availability) with natural local SEO phrasing. Return JSON {\"items\": [{\"question\": string, \"answer\": string, \"targetKeyword\": string}]}.",
    JSON.stringify({
      name: business.name,
      category: business.primaryCategory,
      city: business.city,
      phone: business.phone,
      services: business.services.map((s) => s.name),
      targetKeywords: business.targetKeywords,
    })
  );

  if (llmResult?.data?.items && llmResult.data.items.length > 0) {
    return llmResult.data.items.slice(0, 4).map((item) => ({
      id: crypto.randomUUID(),
      businessId: business.id,
      question: item.question,
      answer: item.answer,
      targetKeyword: item.targetKeyword || business.primaryCategory,
      status: "draft",
      createdAt: now,
    }));
  }

  return knowledge.qnaTemplates.map((tpl) => ({
    id: crypto.randomUUID(),
    businessId: business.id,
    question: interpolateTemplate(tpl.q, business),
    answer: interpolateTemplate(tpl.a, business),
    targetKeyword: interpolateTemplate(tpl.kw, business),
    status: "draft",
    createdAt: now,
  }));
}
