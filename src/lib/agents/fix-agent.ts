import crypto from "node:crypto";
import type { AgentFix, AuditReport, BusinessProfile } from "../types";
import { getVerticalKnowledge, interpolateTemplate } from "./gbp-catalog";
import { callLlmJson } from "./llm";

function buildDeterministicDescription(business: BusinessProfile): string {
  const cityState = [business.city, business.state].filter(Boolean).join(", ");
  const knowledge = getVerticalKnowledge(business.primaryCategory);
  const serviceNames = (
    business.services.length > 0
      ? business.services.map((s) => s.name)
      : knowledge.defaultServices.map((s) => s.name)
  )
    .slice(0, 4)
    .join(", ");

  const kwHighlight =
    business.targetKeywords[0] ||
    `${business.primaryCategory.toLowerCase()} in ${business.city || "your area"}`;

  const draft = `${business.name} is a trusted ${business.primaryCategory.toLowerCase()} serving ${cityState || "the local community"}${
    business.serviceArea ? ` and ${business.serviceArea}` : ""
  }. Our experienced team specializes in ${serviceNames}, delivering transparent pricing, modern care, and responsive local support. Whether you are searching for ${kwHighlight} or dependable follow-up service, we combine ${
    business.attributes.length > 0
      ? business.attributes.slice(0, 2).join(" and ").toLowerCase()
      : "convenient scheduling and attentive care"
  } to earn every 5-star visit. Call ${business.phone || "our team"} or book online today to schedule your appointment in ${business.city || "town"}.`;

  return draft.slice(0, 745);
}

function buildLocalBusinessSchema(business: BusinessProfile): string {
  const knowledge = getVerticalKnowledge(business.primaryCategory);
  const schema = {
    "@context": "https://schema.org",
    "@type": knowledge.schemaType,
    name: business.name,
    description:
      business.description.length >= 200
        ? business.description
        : buildDeterministicDescription(business),
    url: business.website || undefined,
    telephone: business.phone || undefined,
    address: {
      "@type": "PostalAddress",
      streetAddress: business.address || undefined,
      addressLocality: business.city || undefined,
      addressRegion: business.state || undefined,
      postalCode: business.postalCode || undefined,
      addressCountry: business.country || "US",
    },
    aggregateRating:
      business.reviewCount > 0
        ? {
            "@type": "AggregateRating",
            ratingValue: business.averageRating.toFixed(1),
            reviewCount: business.reviewCount,
          }
        : undefined,
    sameAs: business.mapsUrl ? [business.mapsUrl] : undefined,
  };

  return `<script type="application/ld+json">\n${JSON.stringify(schema, null, 2)}\n</script>`;
}

function buildUtmWebsite(website: string): string {
  const clean = website.trim();
  if (!clean) return "";
  const normalized = clean.startsWith("http") ? clean : `https://${clean}`;
  try {
    const url = new URL(normalized);
    url.searchParams.set("utm_source", "google");
    url.searchParams.set("utm_medium", "organic");
    url.searchParams.set("utm_campaign", "gbp_profile");
    return url.toString();
  } catch {
    return `${normalized}${normalized.includes("?") ? "&" : "?"}utm_source=google&utm_medium=organic&utm_campaign=gbp_profile`;
  }
}

export async function generateFixProposals(
  business: BusinessProfile,
  audit: AuditReport
): Promise<AgentFix[]> {
  const knowledge = getVerticalKnowledge(business.primaryCategory);
  const now = new Date().toISOString();
  const fixes: AgentFix[] = [];

  const issueStatus = (id: string) =>
    audit.issues.find((i) => i.id === id)?.status ?? "missing";

  // 1. Business Description optimization (only invoke LLM when check actually needs fixing)
  if (issueStatus("desc-len") !== "passed" || issueStatus("desc-geo") !== "passed") {
    let proposedDesc = buildDeterministicDescription(business);
    const llmDesc = await callLlmJson<{ description: string }>(
      "You write policy-compliant Google Business Profile descriptions. Rules: 580-735 characters, natural English, no ALL CAPS, no URLs/emojis, weave primary category, city, and top services organically. Return JSON {\"description\": string}.",
      JSON.stringify({
        name: business.name,
        category: business.primaryCategory,
        city: business.city,
        state: business.state,
        services: business.services.map((s) => s.name),
        targetKeywords: business.targetKeywords,
        currentDescription: business.description,
      })
    );
    if (llmDesc?.data?.description && llmDesc.data.description.length >= 300) {
      proposedDesc = llmDesc.data.description.slice(0, 745);
    }

    fixes.push({
      id: crypto.randomUUID(),
      businessId: business.id,
      auditId: audit.id,
      agentName: "Fix & Copy Agent",
      fieldName: "description",
      title: "Rewrite Keyword-Aligned GBP Business Description",
      priority: "high",
      estimatedScoreLift: 9,
      currentValue: business.description || "(Empty — no business description set)",
      proposedValue: proposedDesc,
      rationale:
        "Utilizes ~90% of Google's 750-character allowance with primary category, city relevance, and top services while staying 100% compliant with GBP editorial guidelines.",
      status: "pending",
      createdAt: now,
    });
  }

  // 2. Secondary Categories
  if (issueStatus("sec-cat") !== "passed") {
    const mergedCats = Array.from(
      new Set([
        ...business.secondaryCategories,
        ...knowledge.secondaryCategories.filter(
          (c) => c.toLowerCase() !== business.primaryCategory.toLowerCase()
        ),
      ])
    ).slice(0, 4);

    fixes.push({
      id: crypto.randomUUID(),
      businessId: business.id,
      auditId: audit.id,
      agentName: "Category Strategist Agent",
      fieldName: "secondaryCategories",
      title: "Add High-Intent Secondary Categories",
      priority: "critical",
      estimatedScoreLift: 7,
      currentValue:
        business.secondaryCategories.length > 0
          ? JSON.stringify(business.secondaryCategories)
          : "[] (Only primary category set)",
      proposedValue: JSON.stringify(mergedCats, null, 2),
      rationale:
        "Google Maps ranking weight is heavily tied to category coverage. Adding these 3–4 secondary categories captures adjacent high-intent local searches without diluting primary category relevance.",
      status: "pending",
      createdAt: now,
    });
  }

  // 3. Services Catalog
  if (issueStatus("services-depth") !== "passed") {
    const existingNames = new Set(
      business.services.map((s) => s.name.toLowerCase())
    );
    const enrichedExisting = business.services.map((s) => ({
      name: s.name,
      description:
        s.description && s.description.length >= 35
          ? s.description
          : `Professional ${s.name.toLowerCase()} in ${business.city || "your area"} performed by experienced specialists at ${business.name} with clear upfront pricing.`,
      price: s.price,
    }));
    const additional = knowledge.defaultServices
      .filter((s) => !existingNames.has(s.name.toLowerCase()))
      .map((s) => ({
        name: s.name,
        description: interpolateTemplate(s.description ?? "", business),
      }));

    const proposedServices = [...enrichedExisting, ...additional].slice(0, 5);

    fixes.push({
      id: crypto.randomUUID(),
      businessId: business.id,
      auditId: audit.id,
      agentName: "Service Catalog Agent",
      fieldName: "services",
      title: "Expand Structured Services with SEO Descriptions",
      priority: "high",
      estimatedScoreLift: 8,
      currentValue:
        business.services.length > 0
          ? JSON.stringify(business.services, null, 2)
          : "[] (No structured services configured)",
      proposedValue: JSON.stringify(proposedServices, null, 2),
      rationale:
        "Populates Google's Services tab so your listing triggers 'Provides: [Service]' justification badges in local search results.",
      status: "pending",
      createdAt: now,
    });
  }

  // 4. Attributes
  if (issueStatus("attributes-coverage") !== "passed") {
    const mergedAttributes = Array.from(
      new Set([...business.attributes, ...knowledge.recommendedAttributes])
    ).slice(0, 6);

    fixes.push({
      id: crypto.randomUUID(),
      businessId: business.id,
      auditId: audit.id,
      agentName: "Profile Completeness Agent",
      fieldName: "attributes",
      title: "Enable High-Converting Profile Attributes",
      priority: "medium",
      estimatedScoreLift: 5,
      currentValue:
        business.attributes.length > 0
          ? JSON.stringify(business.attributes)
          : "[] (No attributes enabled)",
      proposedValue: JSON.stringify(mergedAttributes, null, 2),
      rationale:
        "Attributes unlock Google Maps filter chips and build immediate buyer confidence (accessibility, financing/payments, appointment options).",
      status: "pending",
      createdAt: now,
    });
  }

  // 5. UTM Website Link
  if (business.website && issueStatus("utm-website") !== "passed") {
    fixes.push({
      id: crypto.randomUUID(),
      businessId: business.id,
      auditId: audit.id,
      agentName: "Attribution & Technical Agent",
      fieldName: "website",
      title: "Add UTM Campaign Tracking to GBP Website Link",
      priority: "medium",
      estimatedScoreLift: 4,
      currentValue: business.website,
      proposedValue: buildUtmWebsite(business.website),
      rationale:
        "Isolates Google Business Profile clicks & conversions inside GA4 without affecting canonical SEO.",
      status: "pending",
      createdAt: now,
    });
  }

  // 6. Operating Hours
  if (issueStatus("hours-complete") !== "passed") {
    const standardHours = {
      Mon: business.hours.Mon || "09:00 - 18:00",
      Tue: business.hours.Tue || "09:00 - 18:00",
      Wed: business.hours.Wed || "09:00 - 18:00",
      Thu: business.hours.Thu || "09:00 - 18:00",
      Fri: business.hours.Fri || "09:00 - 17:30",
      Sat: business.hours.Sat || "09:00 - 14:00",
      Sun: business.hours.Sun || "Closed",
    };

    fixes.push({
      id: crypto.randomUUID(),
      businessId: business.id,
      auditId: audit.id,
      agentName: "Profile Completeness Agent",
      fieldName: "hours",
      title: "Standardize 7-Day Operating Hours",
      priority: "high",
      estimatedScoreLift: 5,
      currentValue:
        Object.keys(business.hours).length > 0
          ? JSON.stringify(business.hours, null, 2)
          : "{} (Hours missing)",
      proposedValue: JSON.stringify(standardHours, null, 2),
      rationale:
        "Complete 7-day hours prevent lost impressions when prospects filter Maps by 'Open now'.",
      status: "pending",
      createdAt: now,
    });
  }

  // 7. LocalBusiness JSON-LD Schema (Always helpful technical asset)
  fixes.push({
    id: crypto.randomUUID(),
    businessId: business.id,
    auditId: audit.id,
    agentName: "Technical Schema Agent",
    fieldName: "schema",
    title: "Generate LocalBusiness JSON-LD Website Schema",
    priority: "medium",
    estimatedScoreLift: 4,
    currentValue: "Not deployed on website (manual verification recommended)",
    proposedValue: buildLocalBusinessSchema(business),
    rationale:
      "Reinforces identical Name, Address, Phone, Category, and Rating entities between your website and Google Business Profile.",
    status: "pending",
    createdAt: now,
  });

  return fixes;
}
