import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  createBusiness,
  createReview,
  getBusinessWorkspace,
  resetDbForTests,
} from "../db";
import { parseBusinessUpload } from "../parser";
import {
  applyAgentFixToBusiness,
  applyAllPendingFixes,
  runFullAuditAndGenerateFixes,
} from "../workspace-service";
import { generateReviewReplyDraft } from "../agents/review-agent";
import { generateGbpPostDraft, generateSeedQnaItems } from "../agents/content-agent";

beforeEach(() => {
  process.env.GBP_DB_PATH = ":memory:";
  resetDbForTests();
});

afterEach(() => {
  resetDbForTests();
});

describe("Business Upload Parser", () => {
  it("parses GBP JSON export with reviews", () => {
    const raw = JSON.stringify({
      name: "Oak Street Bakery",
      primaryCategory: "Bakery",
      city: "Portland",
      state: "OR",
      phone: "503-555-0199",
      reviews: [
        { authorName: "Sam", rating: 5, comment: "Amazing sourdough!" },
      ],
    });
    const parsed = parseBusinessUpload(raw);
    expect(parsed.sourceFormat).toBe("json");
    expect(parsed.business.name).toBe("Oak Street Bakery");
    expect(parsed.business.primaryCategory).toBe("Bakery");
    expect(parsed.reviews).toHaveLength(1);
  });

  it("parses CSV business intake", () => {
    const csv = `name,category,city,state,phone,website,description\n"Blue Ridge HVAC","HVAC Contractor","Asheville","NC","828-555-0112","https://blueridge.example.com","Heating and cooling service"`;
    const parsed = parseBusinessUpload(csv);
    expect(parsed.sourceFormat).toBe("csv");
    expect(parsed.business.name).toBe("Blue Ridge HVAC");
    expect(parsed.business.city).toBe("Asheville");
  });

  it("parses key-value text intake", () => {
    const text = `Name: Metro Auto Glass\nCategory: Auto Glass Shop\nCity: Phoenix\nPhone: 602-555-0181`;
    const parsed = parseBusinessUpload(text);
    expect(parsed.sourceFormat).toBe("text");
    expect(parsed.business.name).toBe("Metro Auto Glass");
    expect(parsed.business.city).toBe("Phoenix");
  });
});

describe("Multi-Agent GBP Audit & Fix Pipeline", () => {
  it("audits gaps and raises score when agent fixes are applied", async () => {
    const created = createBusiness({
      name: "Bright Dental Care",
      primaryCategory: "Dentist",
      secondaryCategories: [],
      address: "100 Main St",
      city: "Austin",
      state: "TX",
      postalCode: "78701",
      country: "US",
      serviceArea: "",
      phone: "512-555-0100",
      website: "https://brightdental.example.com",
      description: "Family dentist.",
      hours: { Mon: "09:00-17:00" },
      attributes: [],
      services: [],
      targetKeywords: ["dentist Austin"],
      photosCount: 2,
      postsCount: 0,
      qnaCount: 0,
      averageRating: 4.2,
      reviewCount: 10,
      isVerified: true,
      mapsUrl: "",
      placeId: "",
      gbpConnected: false,
    });

    const initialWs = await runFullAuditAndGenerateFixes(created.id);
    expect(initialWs).not.toBeNull();
    const initialScore = initialWs!.latestAudit!.overallScore;
    expect(initialScore).toBeLessThan(65);
    expect(initialWs!.fixes.length).toBeGreaterThanOrEqual(5);

    // Apply description, secondaryCategories, services, attributes, website, and hours fixes
    const targetFields = [
      "description",
      "secondaryCategories",
      "services",
      "attributes",
      "website",
      "hours",
    ];
    for (const field of targetFields) {
      const wsNow = getBusinessWorkspace(created.id)!;
      const fix = wsNow.fixes.find(
        (f) => f.fieldName === field && f.status === "pending"
      );
      if (fix) {
        await applyAgentFixToBusiness(created.id, fix.id);
      }
    }

    const afterWs = getBusinessWorkspace(created.id)!;
    expect(afterWs.latestAudit!.overallScore).toBeGreaterThan(initialScore);
    expect(afterWs.business.secondaryCategories.length).toBeGreaterThanOrEqual(2);
    expect(afterWs.business.website).toContain("utm_source=google");
    expect(Object.keys(afterWs.business.hours)).toHaveLength(7);

    const schema = afterWs.fixes.find(
      (fix) => fix.fieldName === "schema" && fix.status === "pending"
    );
    expect(schema).toBeTruthy();
    await applyAgentFixToBusiness(created.id, schema!.id);
    const afterSchema = getBusinessWorkspace(created.id)!;
    expect(
      afterSchema.fixes.filter((fix) => fix.fieldName === "schema" && fix.status === "pending")
    ).toHaveLength(0);
    expect(afterSchema.fixes.some((fix) => fix.fieldName === "schema" && fix.status === "applied")).toBe(
      true
    );
  });

  it("batch-applies all pending fixes in one pass, logs activity, and avoids fake benchmarks", async () => {
    const biz = createBusiness({
      name: "Peak Comfort HVAC",
      primaryCategory: "HVAC Contractor",
      secondaryCategories: [],
      address: "500 Pine St",
      city: "Denver",
      state: "CO",
      postalCode: "80202",
      country: "US",
      serviceArea: "",
      phone: "303-555-0144",
      website: "https://peakcomfort.example.com",
      description: "HVAC service.",
      hours: {},
      attributes: [],
      services: [],
      targetKeywords: ["ac repair Denver", "hvac contractor Denver"],
      photosCount: 3,
      postsCount: 0,
      qnaCount: 0,
      averageRating: 4.7,
      reviewCount: 35,
      isVerified: false,
      mapsUrl: "",
      placeId: "",
      gbpLocationName: "",
      gbpConnected: false,
    });

    const initialWs = await runFullAuditAndGenerateFixes(biz.id);
    const audit = initialWs!.latestAudit!;
    expect(audit.issues.some((i) => i.id === "ai-answer-readiness")).toBe(true);
    expect(audit.issues.some((i) => i.id === "qna-count")).toBe(false);
    expect(audit.keywordOpportunities.every((k) => k.estimatedMonthlyDemand === "Not connected")).toBe(true);
    expect(audit.competitorBenchmarks.every((c) => c.source === "illustrative")).toBe(true);

    const batch = await applyAllPendingFixes(biz.id);
    expect(batch.appliedCount).toBeGreaterThanOrEqual(5);
    expect(batch.workspace!.latestAudit!.overallScore).toBeGreaterThan(audit.overallScore);
    expect(batch.workspace!.activities.length).toBeGreaterThanOrEqual(batch.appliedCount);
  });

  it("generates tone-matched review replies, GBP posts, and Q&A seeds", async () => {
    const biz = createBusiness({
      name: "Harbor Coffee",
      primaryCategory: "Coffee Shop",
      secondaryCategories: ["Bakery"],
      address: "12 Pier Way",
      city: "Seattle",
      state: "WA",
      postalCode: "98101",
      country: "US",
      serviceArea: "",
      phone: "206-555-0122",
      website: "https://harbor.example.com",
      description: "Specialty coffee in Seattle.",
      hours: {},
      attributes: [],
      services: [{ name: "Espresso" }],
      targetKeywords: ["best coffee shop Seattle"],
      photosCount: 5,
      postsCount: 0,
      qnaCount: 0,
      averageRating: 4.6,
      reviewCount: 40,
      isVerified: true,
      mapsUrl: "",
      placeId: "",
      gbpConnected: false,
    });

    const negReview = createReview({
      id: "rev-1",
      businessId: biz.id,
      authorName: "Alex Mercer",
      rating: 2,
      comment: "Cold latte and slow pickup line.",
      reviewDate: "2026-12-01",
      sentiment: "negative",
      replyText: "",
      draftReplyText: "",
      replyTone: "service_recovery",
      replyStatus: "unanswered",
      keywordsUsed: [],
    });

    const reply = await generateReviewReplyDraft(biz, negReview, "service_recovery");
    expect(reply.draftReplyText).toContain("Alex");
    expect(reply.draftReplyText).toContain("206-555-0122");

    const post = await generateGbpPostDraft(biz, "offer", "Pour-Over Flight");
    expect(post.postType).toBe("offer");
    expect(post.ctaUrl).toContain("utm_campaign=gbp_post");

    const qna = await generateSeedQnaItems(biz);
    expect(qna.length).toBeGreaterThanOrEqual(2);
  });
});
