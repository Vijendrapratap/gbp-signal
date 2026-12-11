import crypto from "node:crypto";
import type {
  AuditIssue,
  AuditPillarId,
  AuditReport,
  BusinessProfile,
  BusinessReview,
  CompetitorBenchmark,
  GbpPost,
  KeywordOpportunity,
  PillarScore,
  QnaItem,
  RoadmapStep,
} from "../types";
import { getVerticalKnowledge, interpolateTemplate } from "./gbp-catalog";
import { callLlmJson } from "./llm";

interface AuditInput {
  business: BusinessProfile;
  reviews: BusinessReview[];
  posts?: GbpPost[];
  qna?: QnaItem[];
}

function buildPillarCheck(
  issues: AuditIssue[],
  pillar: AuditPillarId,
  label: string,
  maxScore: number
): PillarScore {
  const pillarIssues = issues.filter((i) => i.pillar === pillar);
  const lost = pillarIssues.reduce((acc, item) => acc + item.pointsLost, 0);
  const score = Math.max(0, maxScore - lost);
  const totalChecks = pillarIssues.length;
  const passedChecks = pillarIssues.filter((i) => i.status === "passed").length;
  const missingCount = totalChecks - passedChecks;
  const summary =
    missingCount === 0
      ? `All ${totalChecks} checks verified.`
      : `${missingCount} optimization ${missingCount === 1 ? "gap" : "gaps"} reducing visibility.`;

  return { id: pillar, label, score, maxScore, passedChecks, totalChecks, summary };
}

function computeGrade(score: number): AuditReport["grade"] {
  if (score >= 90) return "A";
  if (score >= 78) return "B";
  if (score >= 62) return "C";
  if (score >= 45) return "D";
  return "F";
}

function buildKeywordMatrix(business: BusinessProfile): KeywordOpportunity[] {
  const knowledge = getVerticalKnowledge(business.primaryCategory);
  const rawKeywords =
    business.targetKeywords.length > 0
      ? business.targetKeywords
      : knowledge.keywordTemplates.map((t) => interpolateTemplate(t, business));

  const profileCorpus = [
    business.name,
    business.primaryCategory,
    ...business.secondaryCategories,
    business.description,
    ...business.services.map((s) => `${s.name} ${s.description ?? ""}`),
  ]
    .join(" ")
    .toLowerCase();

  return rawKeywords.slice(0, 6).map((keyword, idx) => {
    const normalized = keyword.toLowerCase();
    const tokens = normalized.split(/\s+/).filter((t) => t.length > 2);
    const matchedTokens = tokens.filter((t) => profileCorpus.includes(t));
    const presentInProfile =
      tokens.length > 0 && matchedTokens.length >= Math.max(1, tokens.length - 1);

    const intent: KeywordOpportunity["intent"] = normalized.includes("near me")
      ? "near_me"
      : normalized.includes("best") || normalized.includes("top")
        ? "local_pack"
        : idx % 2 === 0
          ? "service"
          : "transactional";

    return {
      keyword,
      intent,
      presentInProfile,
      estimatedMonthlyDemand: "Not connected",
      recommendedPlacement: presentInProfile
        ? "Reinforce in weekly GBP Posts & Review Replies"
        : "Add to Business Description, Services & Website FAQ Schema",
    };
  });
}

function buildCompetitors(
  business: BusinessProfile,
  postsLast30d: number
): CompetitorBenchmark[] {
  const cat = business.primaryCategory;
  return [
    {
      name: `Top-3 Pack Target (${cat}) — Illustrative`,
      rating: 4.8,
      reviews: Math.max(85, business.reviewCount + 45),
      categoriesCount: 4,
      photosCount: 30,
      postsLast30d: 4,
      estimatedPackRank: 1,
      source: "illustrative",
    },
    {
      name: `Category Median (${cat}) — Illustrative`,
      rating: 4.5,
      reviews: Math.max(40, business.reviewCount + 15),
      categoriesCount: 3,
      photosCount: 18,
      postsLast30d: 2,
      estimatedPackRank: 2,
      source: "illustrative",
    },
    {
      name: business.name,
      rating: business.averageRating || 0,
      reviews: business.reviewCount,
      categoriesCount: 1 + business.secondaryCategories.length,
      photosCount: business.photosCount,
      postsLast30d,
      estimatedPackRank: business.reviewCount >= 60 ? 3 : 6,
      source: "illustrative",
    },
  ];
}

function buildRoadmap(
  business: BusinessProfile,
  issues: AuditIssue[]
): RoadmapStep[] {
  const hasCritical = (id: string) =>
    issues.some((i) => i.id === id && i.status !== "passed");

  return [
    {
      id: "rm-1",
      week: "Week 1",
      title: "Apply Primary/Secondary Categories & Optimized 750-char Description",
      category: "Profile Fix",
      effort: "15m",
      impact: "High",
      actionDetail: `Lock in ${business.primaryCategory} plus 3–4 niche secondary categories and publish the keyword-aligned description from the Fix Workbench.`,
      completed: !hasCritical("sec-cat") && !hasCritical("desc-len"),
    },
    {
      id: "rm-2",
      week: "Week 1",
      title: "Clear Unanswered Reviews & Deploy Local Review Reply Templates",
      category: "Reviews",
      effort: "30m",
      impact: "High",
      actionDetail:
        "Respond to all pending customer reviews within 24 hours using natural service + city phrasing.",
      completed: !hasCritical("review-reply-rate"),
    },
    {
      id: "rm-3",
      week: "Week 2",
      title: "Embed LocalBusiness JSON-LD Schema & UTM Website Link",
      category: "On-Site SEO",
      effort: "30m",
      impact: "High",
      actionDetail:
        "Add the generated JSON-LD script to your homepage <head> and update your GBP website URL with UTM campaign parameters.",
      completed: !hasCritical("utm-website"),
    },
    {
      id: "rm-4",
      week: "Week 2",
      title: "Publish Website FAQPage Schema & Service Catalog for AI Answers",
      category: "Profile Fix",
      effort: "30m",
      impact: "Medium",
      actionDetail:
        "Deploy FAQPage JSON-LD on your site and complete service descriptions so Google's AI 'Ask' button pulls accurate answers.",
      completed: !hasCritical("ai-answer-readiness") && !hasCritical("services-depth"),
    },
    {
      id: "rm-5",
      week: "Week 3",
      title: "Upload 10 Authentic Team, Interior & Proof-of-Work Photos",
      category: "Content & Media",
      effort: "1h",
      impact: "High",
      actionDetail: `Close the visual trust gap vs. top ${business.city || "local"} 3-Pack competitors with exterior signage, team portraits, and completed work shots.`,
      completed: !hasCritical("photo-count"),
    },
    {
      id: "rm-6",
      week: "Week 4",
      title: "Launch Weekly GBP Post Cadence + Core Citation Audit",
      category: "Citations",
      effort: "Ongoing",
      impact: "Medium",
      actionDetail:
        "Verify exact NAP match across Apple Business Connect, Bing Places, Yelp, and industry directories; publish 1 Google Post per week.",
      completed: !hasCritical("post-cadence"),
    },
  ];
}

export async function runAuditAgent({
  business,
  reviews,
  posts = [],
  qna = [],
}: AuditInput): Promise<AuditReport> {
  const knowledge = getVerticalKnowledge(business.primaryCategory);
  const issues: AuditIssue[] = [];

  const daysOpen = Object.keys(business.hours).length;
  const descLen = business.description.trim().length;
  const cityLower = business.city.trim().toLowerCase();
  const hasCityInDesc = cityLower
    ? business.description.toLowerCase().includes(cityLower)
    : true;
  const detailedServices = business.services.filter(
    (s) => (s.description?.trim().length ?? 0) >= 35
  ).length;
  const hasUtm = business.website.includes("utm_source=");
  const unansweredCount = reviews.filter((r) => r.replyStatus !== "published").length;
  const replyRate =
    reviews.length === 0
      ? 1
      : (reviews.length - unansweredCount) / reviews.length;
  const isVerifiedListing = Boolean(business.isVerified || business.gbpLocationName);

  const thirtyDaysAgo = Date.now() - 30 * 86400000;
  const recentPublishedPosts = posts.filter(
    (p) =>
      p.status === "published" &&
      new Date(p.createdAt).getTime() >= thirtyDaysAgo
  ).length;
  const postsLast30d =
    posts.length > 0 ? recentPublishedPosts : business.postsCount;
  const publishedFaqsCount =
    qna.length > 0
      ? qna.filter((item) => item.status === "published").length
      : business.qnaCount;

  // Pillar 1: Identity & Categories (20 pts)
  issues.push({
    id: "verified-status",
    pillar: "identity",
    severity: "critical",
    title: "Google Business Profile Verification",
    detail: isVerifiedListing
      ? "Listing is verified or linked to an active GBP location."
      : "Verification is unconfirmed — link your GBP location in Connectors or mark verified after confirming in Google Business Profile.",
    impact: "Required foundation for all Local Pack visibility and review replies.",
    recommendation: "Complete verification in GBP Manager and bind locations/{id} in Connectors.",
    pointsLost: isVerifiedListing ? 0 : 8,
    status: isVerifiedListing ? "passed" : "missing",
  });

  issues.push({
    id: "sec-cat",
    pillar: "identity",
    severity: "critical",
    title: "Secondary Business Categories",
    detail:
      business.secondaryCategories.length >= 2
        ? `${business.secondaryCategories.length} secondary categories configured (${business.secondaryCategories.join(", ")}).`
        : `Only ${business.secondaryCategories.length} secondary categories set. Top 3-Pack competitors average 3–4 niche categories.`,
    impact: "Secondary categories unlock visibility for high-intent non-brand searches.",
    recommendation: `Add ${knowledge.secondaryCategories.slice(0, 3).join(", ")}.`,
    pointsLost:
      business.secondaryCategories.length >= 2
        ? 0
        : business.secondaryCategories.length === 1
          ? 4
          : 7,
    status:
      business.secondaryCategories.length >= 2
        ? "passed"
        : business.secondaryCategories.length === 1
          ? "partial"
          : "missing",
  });

  issues.push({
    id: "hours-complete",
    pillar: "identity",
    severity: "high",
    title: "7-Day Operating Hours Completeness",
    detail:
      daysOpen >= 7
        ? "All 7 days of weekly hours are specified."
        : `Only ${daysOpen}/7 days of hours configured.`,
    impact: "Incomplete hours suppress 'Open now' map filter eligibility.",
    recommendation: "Populate all 7 days (including 'Closed' where applicable) plus holiday hours.",
    pointsLost: daysOpen >= 7 ? 0 : daysOpen >= 5 ? 2 : 5,
    status: daysOpen >= 7 ? "passed" : daysOpen >= 5 ? "partial" : "missing",
  });

  // Pillar 2: Keywords & Relevance (20 pts)
  issues.push({
    id: "desc-len",
    pillar: "relevance",
    severity: "high",
    title: "Business Description Depth (450–750 chars)",
    detail:
      descLen >= 450 && descLen <= 750
        ? `Description is well-paced at ${descLen}/750 characters.`
        : `Description is ${descLen}/750 characters — leaving high-value keyword real estate unused.`,
    impact: "Helps Google match semantic entity context and improves user click-through.",
    recommendation:
      "Expand description to 600–740 characters with core services, differentiators, and city/neighborhood signals.",
    pointsLost: descLen >= 450 && descLen <= 750 ? 0 : descLen >= 200 ? 4 : 7,
    status: descLen >= 450 && descLen <= 750 ? "passed" : descLen >= 200 ? "partial" : "missing",
  });

  issues.push({
    id: "desc-geo",
    pillar: "relevance",
    severity: "medium",
    title: "Geo-Relevance Signal in Profile Copy",
    detail: hasCityInDesc
      ? `City/service-area term (${business.city}) appears naturally in profile description.`
      : `City name (${business.city || "target city"}) is missing from business description.`,
    impact: "Reinforces local entity association for geo-modified queries.",
    recommendation: `Naturally reference ${business.city || "your city"} and nearby neighborhoods in the opening 250 characters.`,
    pointsLost: hasCityInDesc ? 0 : 4,
    status: hasCityInDesc ? "passed" : "missing",
  });

  issues.push({
    id: "services-depth",
    pillar: "relevance",
    severity: "high",
    title: "Structured Services Catalog & Descriptions",
    detail:
      detailedServices >= 3
        ? `${detailedServices} services have full keyword-aligned descriptions.`
        : `Only ${detailedServices} services have full descriptions (${business.services.length} listed).`,
    impact: "GBP Services feed 'Provides: ...' justification snippets in Local Pack results.",
    recommendation: "Add descriptions (150–250 chars) for at least 4 core services.",
    pointsLost: detailedServices >= 3 ? 0 : business.services.length >= 2 ? 5 : 9,
    status:
      detailedServices >= 3
        ? "passed"
        : business.services.length >= 2
          ? "partial"
          : "missing",
  });

  // Pillar 3: NAP & Local Schema (15 pts)
  const hasCompleteAddress = Boolean(
    (business.address && business.city && business.postalCode) || business.serviceArea
  );
  issues.push({
    id: "nap-address",
    pillar: "nap_schema",
    severity: "critical",
    title: "NAP Address & Phone Consistency",
    detail:
      hasCompleteAddress && business.phone
        ? `Complete street/service-area NAP and primary phone (${business.phone}) present.`
        : "Address, postal code, or primary phone is incomplete.",
    impact: "Inconsistent NAP fragments citation authority across directories.",
    recommendation: "Standardize exact street, suite, ZIP, and local phone across GBP and website footer.",
    pointsLost: hasCompleteAddress && business.phone ? 0 : 6,
    status: hasCompleteAddress && business.phone ? "passed" : "missing",
  });

  issues.push({
    id: "utm-website",
    pillar: "nap_schema",
    severity: "medium",
    title: "Website Link & GBP UTM Attribution",
    detail: !business.website
      ? "No website URL configured."
      : hasUtm
        ? "Website URL includes GBP UTM tracking parameters."
        : "Website URL lacks UTM tracking (Google Maps clicks blend into generic organic traffic).",
    impact: "Prevents measuring actual leads and calls driven by GBP optimization.",
    recommendation:
      "Append ?utm_source=google&utm_medium=organic&utm_campaign=gbp_profile and deploy LocalBusiness JSON-LD.",
    pointsLost: !business.website ? 9 : hasUtm ? 0 : 5,
    status: !business.website ? "missing" : hasUtm ? "passed" : "partial",
  });

  issues.push({
    id: "maps-place-id",
    pillar: "nap_schema",
    severity: "low",
    title: "Google Maps URI / Place ID Binding",
    detail:
      business.mapsUrl || business.placeId
        ? "Google Maps reference or Place ID linked for rank & review tracking."
        : "No Google Maps URL or Place ID stored.",
    impact: "Needed for automated review link generation and live Places API enrichment.",
    recommendation: "Attach your Google Maps share link or Place ID.",
    pointsLost: business.mapsUrl || business.placeId ? 0 : 4,
    status: business.mapsUrl || business.placeId ? "passed" : "missing",
  });

  // Pillar 4: Reputation & Review Velocity (20 pts)
  issues.push({
    id: "review-volume-rating",
    pillar: "reputation",
    severity: "high",
    title: "Star Rating & Review Volume Benchmark",
    detail:
      business.averageRating >= 4.5 && business.reviewCount >= 25
        ? `Strong reputation signal: ${business.averageRating.toFixed(1)}★ across ${business.reviewCount} reviews.`
        : `Currently ${business.averageRating.toFixed(1)}★ across ${business.reviewCount} reviews (target: 4.5★+ & 25+ reviews).`,
    impact: "Review count, recency, and sentiment are top-3 Local Pack ranking & CTR drivers.",
    recommendation: "Run automated SMS/QR review requests after every completed customer visit.",
    pointsLost:
      business.averageRating >= 4.5 && business.reviewCount >= 25
        ? 0
        : business.reviewCount >= 15
          ? 5
          : 10,
    status:
      business.averageRating >= 4.5 && business.reviewCount >= 25
        ? "passed"
        : business.reviewCount >= 15
          ? "partial"
          : "missing",
  });

  issues.push({
    id: "review-reply-rate",
    pillar: "reputation",
    severity: "critical",
    title: "Owner Review Response SLA",
    detail:
      unansweredCount === 0
        ? "100% of tracked reviews have published owner replies."
        : `${unansweredCount} of ${reviews.length} recent reviews are awaiting an owner reply (${Math.round(replyRate * 100)}% replied).`,
    impact: "Google rewards active owner engagement, and prospects read negative review responses first.",
    recommendation: "Use the Review Studio Agent to draft & publish keyword-aware replies for every pending review.",
    pointsLost: unansweredCount === 0 ? 0 : replyRate >= 0.5 ? 5 : 10,
    status: unansweredCount === 0 ? "passed" : replyRate >= 0.5 ? "partial" : "missing",
  });

  // Pillar 5: Engagement, Media & Q&A (15 pts)
  issues.push({
    id: "photo-count",
    pillar: "engagement",
    severity: "high",
    title: "Visual Media Coverage (15+ Photos)",
    detail:
      business.photosCount >= 15
        ? `${business.photosCount} photos uploaded — strong visual trust signal.`
        : `Only ${business.photosCount} photos on profile (recommended minimum: 15+ covering exterior, interior, team, work).`,
    impact: "Profiles with 15+ authentic photos earn significantly more direction requests and website clicks.",
    recommendation: "Upload 2–3 authentic geo-relevant photos weekly (storefront, team, service delivery).",
    pointsLost: business.photosCount >= 15 ? 0 : business.photosCount >= 8 ? 3 : 6,
    status: business.photosCount >= 15 ? "passed" : business.photosCount >= 8 ? "partial" : "missing",
  });

  issues.push({
    id: "post-cadence",
    pillar: "engagement",
    severity: "medium",
    title: "Google Posts Freshness (Last 30 Days)",
    detail:
      postsLast30d >= 2
        ? `${postsLast30d} Google Posts published in the last 30 days.`
        : `Only ${postsLast30d} Google Posts published in the last 30 days.`,
    impact: "Weekly Offers & Updates signal active business operations and highlight promotions on the SERP.",
    recommendation: "Publish at least 1 Update or Offer post per week using the Posts Studio.",
    pointsLost: postsLast30d >= 2 ? 0 : postsLast30d === 1 ? 2 : 5,
    status: postsLast30d >= 2 ? "passed" : postsLast30d === 1 ? "partial" : "missing",
  });

  const aiReady =
    publishedFaqsCount >= 2 && descLen >= 300 && detailedServices >= 2;
  const aiPartial = publishedFaqsCount >= 1 || detailedServices >= 2;

  issues.push({
    id: "ai-answer-readiness",
    pillar: "engagement",
    severity: "medium",
    title: "AI-Answer & Website FAQ Readiness",
    detail: aiReady
      ? `${publishedFaqsCount} structured FAQs + detailed services ready for Google's AI 'Ask' answers & FAQPage schema.`
      : `Google retired the legacy GBP Q&A API in favor of AI-generated answers. Currently ${publishedFaqsCount} website FAQs published (${detailedServices} detailed services).`,
    impact: "Google's AI 'Ask' button pulls directly from website FAQPage schema, services, and reviews.",
    recommendation: "Generate Website FAQs in the Posts & FAQs tab and embed the FAQPage JSON-LD on your site.",
    pointsLost: aiReady ? 0 : aiPartial ? 2 : 4,
    status: aiReady ? "passed" : aiPartial ? "partial" : "missing",
  });

  // Pillar 6: Conversion & Attributes (10 pts)
  issues.push({
    id: "attributes-coverage",
    pillar: "local_pack",
    severity: "medium",
    title: "GBP Attributes & Amenities Coverage",
    detail:
      business.attributes.length >= 4
        ? `${business.attributes.length} attributes active (${business.attributes.slice(0, 4).join(", ")}).`
        : `Only ${business.attributes.length} attributes configured.`,
    impact: "Attributes power Google Maps filter pills (e.g., wheelchair accessible, online estimates, Wi-Fi).",
    recommendation: `Enable recommended vertical attributes: ${knowledge.recommendedAttributes.slice(0, 4).join(", ")}.`,
    pointsLost: business.attributes.length >= 4 ? 0 : business.attributes.length >= 2 ? 3 : 6,
    status:
      business.attributes.length >= 4
        ? "passed"
        : business.attributes.length >= 2
          ? "partial"
          : "missing",
  });

  issues.push({
    id: "target-keywords",
    pillar: "local_pack",
    severity: "low",
    title: "Tracked Local SEO Keyword Strategy",
    detail:
      business.targetKeywords.length >= 3
        ? `Tracking ${business.targetKeywords.length} priority local search keywords.`
        : "Fewer than 3 target local keywords configured.",
    impact: "Guides description, service copy, post topics, and review reply phrasing.",
    recommendation: "Lock in 4–6 transactional + city-modified target keywords.",
    pointsLost: business.targetKeywords.length >= 3 ? 0 : 4,
    status: business.targetKeywords.length >= 3 ? "passed" : "missing",
  });

  const pillarScores: PillarScore[] = [
    buildPillarCheck(issues, "identity", "Identity & Categories", 20),
    buildPillarCheck(issues, "relevance", "Keywords & Relevance", 20),
    buildPillarCheck(issues, "nap_schema", "NAP & Local Schema", 15),
    buildPillarCheck(issues, "reputation", "Reputation & Reviews", 20),
    buildPillarCheck(issues, "engagement", "Media, Posts & AI FAQs", 15),
    buildPillarCheck(issues, "local_pack", "3-Pack & Attributes", 10),
  ];

  const overallScore = pillarScores.reduce((sum, p) => sum + p.score, 0);
  const missingPointsCount = issues.filter((i) => i.status !== "passed").length;
  const keywordOpportunities = buildKeywordMatrix(business);
  const competitorBenchmarks = buildCompetitors(business, postsLast30d);
  const roadmap = buildRoadmap(business, issues);

  let engineMode: AuditReport["engineMode"] = "expert_rubric";
  let engineLabel = "32-Point GBP Completeness Rubric";
  let executiveSummary = `${business.name} scores ${overallScore}/100 (Grade ${computeGrade(overallScore)}) for GBP completeness & AI-answer readiness, with ${missingPointsCount} open signal gaps. Addressing secondary categories, description depth, service copy, and unanswered reviews improves eligibility alongside proximity and review velocity.`;

  // Optional Live LLM executive synthesis when API key is configured
  const llmInsight = await callLlmJson<{
    executiveSummary: string;
  }>(
    "You are a Senior Local SEO & Google Business Profile Strategist. Return concise JSON: {\"executiveSummary\": string}. Keep it under 60 words, specific to the business and top gaps.",
    JSON.stringify({
      businessName: business.name,
      category: business.primaryCategory,
      city: business.city,
      overallScore,
      missingIssues: issues
        .filter((i) => i.status !== "passed")
        .map((i) => ({ title: i.title, severity: i.severity, detail: i.detail })),
    })
  );

  if (llmInsight?.data?.executiveSummary) {
    executiveSummary = llmInsight.data.executiveSummary;
    engineMode = "live_llm";
    engineLabel = `${llmInsight.provider === "gemini" ? "Gemini" : "OpenAI"} (${llmInsight.model}) + GBP Rubric`;
  }

  return {
    id: crypto.randomUUID(),
    businessId: business.id,
    overallScore,
    grade: computeGrade(overallScore),
    engineMode,
    engineLabel,
    executiveSummary,
    pillarScores,
    issues: issues.sort((a, b) => b.pointsLost - a.pointsLost),
    missingPointsCount,
    keywordOpportunities,
    competitorBenchmarks,
    roadmap,
    createdAt: new Date().toISOString(),
  };
}
