import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { decryptSecret, encryptSecret } from "../crypto";
import {
  createApprovalToken,
  createBusiness,
  createReview,
  getApprovalToken,
  getBusinessWorkspace,
  listKpiSnapshots,
  resetDbForTests,
  saveGbpConnection,
  saveIntegrationSecrets,
} from "../db";
import {
  createOAuthState,
  getValidBusinessAccessToken,
  verifyOAuthState,
} from "../agents/gbp-oauth";
import { runGeoGridRankScan } from "../agents/geo-grid";
import { syncGbpPerformanceMetrics } from "../agents/gbp-sync";
import { executeOpsTask, runDailyOpsScan } from "../ops-engine";
import { createSessionToken, verifySessionToken } from "../session";
import { runFullAuditAndGenerateFixes } from "../workspace-service";

beforeEach(() => {
  process.env.GBP_DB_PATH = ":memory:";
  delete process.env.GOOGLE_CLIENT_ID;
  delete process.env.GOOGLE_CLIENT_SECRET;
  delete process.env.GOOGLE_PLACES_API_KEY;
  resetDbForTests();
});

afterEach(() => {
  vi.unstubAllGlobals();
  resetDbForTests();
});

describe("Encryption & Session Tokens", () => {
  it("encrypts and decrypts secrets with AES-256-GCM", () => {
    const cipher = encryptSecret("ya29.super-secret-token");
    expect(cipher.startsWith("enc:v1:")).toBe(true);
    expect(cipher).not.toContain("ya29.super-secret-token");
    expect(decryptSecret(cipher)).toBe("ya29.super-secret-token");
  });

  it("signs and verifies workspace session tokens", () => {
    const token = createSessionToken("agency");
    expect(verifySessionToken(token)).toEqual({ role: "agency" });
    expect(verifySessionToken(`${token}tampered`)).toBeNull();
  });
});

describe("Per-Client Google OAuth & Refresh", () => {
  it("signs and verifies OAuth state", () => {
    const state = createOAuthState("biz-123");
    expect(verifyOAuthState(state)).toEqual({ businessId: "biz-123" });
    expect(verifyOAuthState(`${state}x`)).toBeNull();
  });

  it("auto-refreshes an expired per-client access token", async () => {
    saveIntegrationSecrets({
      googleClientId: "client-id",
      googleClientSecret: "client-secret",
    });

    const biz = createBusiness({
      name: "OAuth Dental",
      primaryCategory: "Dentist",
      secondaryCategories: [],
      address: "10 Main St",
      city: "Austin",
      state: "TX",
      postalCode: "78701",
      country: "US",
      serviceArea: "",
      phone: "512-555-0100",
      website: "https://example.com",
      description: "",
      hours: {},
      attributes: [],
      services: [],
      targetKeywords: [],
      photosCount: 0,
      postsCount: 0,
      qnaCount: 0,
      averageRating: 4.5,
      reviewCount: 10,
      isVerified: false,
      mapsUrl: "",
      placeId: "",
      gbpLocationName: "locations/777",
      gbpConnected: false,
    });

    saveGbpConnection({
      businessId: biz.id,
      accessToken: "expired-token",
      refreshToken: "refresh-abc",
      expiresAt: new Date(Date.now() - 60000).toISOString(),
      accountName: "accounts/1",
      locationName: "locations/777",
      connectedEmail: "owner@example.com",
    });

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ access_token: "fresh-token-999", expires_in: 3600 }),
      })
    );

    const auth = await getValidBusinessAccessToken(biz.id);
    expect(auth.token).toBe("fresh-token-999");
    expect(auth.source).toBe("client_oauth");
    expect(auth.locationName).toBe("locations/777");
  });
});

describe("Daily Ops Loop, Approval Links, Geo-Grid & Performance KPIs", () => {
  it("detects fleet tasks and executes agent actions", async () => {
    const biz = createBusiness({
      name: "Austin MedSpa",
      primaryCategory: "Med Spa",
      secondaryCategories: [],
      address: "200 Congress Ave",
      city: "Austin",
      state: "TX",
      postalCode: "78701",
      country: "US",
      serviceArea: "",
      phone: "512-555-0199",
      website: "https://austinmedspa.example.com",
      description: "Med spa.",
      hours: {},
      attributes: [],
      services: [],
      targetKeywords: ["med spa Austin"],
      photosCount: 2,
      postsCount: 0,
      qnaCount: 0,
      averageRating: 4.9,
      reviewCount: 20,
      isVerified: false,
      mapsUrl: "",
      placeId: "ChIJ_medspa",
      gbpLocationName: "",
      gbpConnected: false,
    });

    createReview({
      id: "rev-ops-1",
      businessId: biz.id,
      authorName: "Maya",
      rating: 5,
      comment: "Great facial treatment!",
      reviewDate: "2026-12-10",
      sentiment: "positive",
      replyText: "",
      draftReplyText: "",
      replyTone: "warm_local",
      replyStatus: "unanswered",
      keywordsUsed: [],
    });

    await runFullAuditAndGenerateFixes(biz.id);
    const tasks = runDailyOpsScan(biz.id);
    const reviewTask = tasks.find((t) => t.taskType === "unanswered_reviews");
    expect(reviewTask).toBeTruthy();

    const executed = await executeOpsTask(reviewTask!.id);
    expect(executed.ok).toBe(true);
    const ws = getBusinessWorkspace(biz.id)!;
    expect(ws.reviews[0].replyStatus).toBe("drafted");
  });

  it("creates scoped client approval links and runs 3x3 Places geo-grid scan", async () => {
    const biz = createBusiness({
      name: "Summit HVAC",
      primaryCategory: "HVAC Contractor",
      secondaryCategories: [],
      address: "500 Pine St",
      city: "Denver",
      state: "CO",
      postalCode: "80202",
      country: "US",
      serviceArea: "",
      phone: "303-555-0144",
      website: "https://summit.example.com",
      description: "HVAC",
      hours: {},
      attributes: [],
      services: [],
      targetKeywords: ["ac repair Denver"],
      photosCount: 1,
      postsCount: 0,
      qnaCount: 0,
      averageRating: 4.6,
      reviewCount: 22,
      isVerified: false,
      mapsUrl: "",
      placeId: "place_summit_1",
      gbpLocationName: "locations/888",
      gbpConnected: true,
    });

    const link = createApprovalToken({ businessId: biz.id, label: "Dec Sprint" });
    expect(getApprovalToken(link.token)?.businessId).toBe(biz.id);

    // Without Places key, honestly refuses to fabricate ranks
    const missingKey = await runGeoGridRankScan(biz, "ac repair Denver");
    expect(missingKey.ok).toBe(false);

    // With Places key, scans 3x3 = 9 cells
    saveIntegrationSecrets({ googlePlacesApiKey: "places-key" });
    let callNum = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async () => {
        callNum += 1;
        if (callNum === 1) {
          return {
            ok: true,
            json: async () => ({
              places: [{ id: "place_summit_1", location: { latitude: 39.75, longitude: -104.99 } }],
            }),
          };
        }
        return {
          ok: true,
          json: async () => ({
            places: [
              { id: "other_1", displayName: { text: "Competitor A" } },
              { id: "place_summit_1", displayName: { text: "Summit HVAC" } },
            ],
          }),
        };
      })
    );

    const scanRes = await runGeoGridRankScan(biz, "ac repair Denver", 3, 3);
    expect(scanRes.ok).toBe(true);
    expect(scanRes.scan?.cells).toHaveLength(9);
    expect(scanRes.scan?.avgRank).toBe(2);

    // Performance API KPI sync
    saveGbpConnection({
      businessId: biz.id,
      accessToken: "valid-token",
      expiresAt: new Date(Date.now() + 3600000).toISOString(),
      locationName: "locations/888",
    });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          multiDailyMetricTimeSeries: [
            {
              dailyMetricTimeSeries: [
                {
                  dailyMetric: "CALL_CLICKS",
                  timeSeries: { datedValues: [{ value: "12" }, { value: "8" }] },
                },
                {
                  dailyMetric: "WEBSITE_CLICKS",
                  timeSeries: { datedValues: [{ value: "25" }] },
                },
                {
                  dailyMetric: "BUSINESS_DIRECTION_REQUESTS",
                  timeSeries: { datedValues: [{ value: "14" }] },
                },
              ],
            },
          ],
        }),
      })
    );
    const kpiRes = await syncGbpPerformanceMetrics(biz.id);
    expect(kpiRes.synced).toBe(true);
    expect(listKpiSnapshots(biz.id)[0]?.calls).toBe(20);
  });
});
