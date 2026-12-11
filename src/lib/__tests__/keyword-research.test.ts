import { describe, expect, it } from "vitest";
import { buildKeywordResearchBrief } from "@/lib/keyword-research";
import type { BusinessProfile } from "@/lib/types";

function business(patch: Partial<BusinessProfile> = {}): BusinessProfile {
  return {
    id: "b1",
    slug: "harbor",
    name: "Harbor Roasters",
    primaryCategory: "Coffee Shop",
    secondaryCategories: ["Bakery"],
    address: "118 Western Ave",
    city: "Seattle",
    state: "WA",
    postalCode: "98101",
    country: "US",
    serviceArea: "Pike Place, Belltown",
    phone: "206",
    website: "https://example.com",
    description: "Coffee shop in Seattle baking sourdough.",
    hours: {},
    attributes: [],
    services: [{ name: "Pour Over" }],
    targetKeywords: ["best coffee shop Seattle", "sourdough Seattle", "coffee near Pike Place"],
    photosCount: 0,
    postsCount: 0,
    qnaCount: 0,
    averageRating: 4.8,
    reviewCount: 10,
    isVerified: true,
    mapsUrl: "",
    placeId: "",
    gbpLocationName: "",
    gbpConnected: false,
    createdAt: "",
    updatedAt: "",
    ...patch,
  };
}

describe("buildKeywordResearchBrief", () => {
  it("marks tracked city phrases covered and keeps volume disconnected", () => {
    const brief = buildKeywordResearchBrief(business(), {
      placesKey: false,
      modelConfigured: false,
    });

    expect(brief.volume).toBe("not_connected");
    expect(brief.phrases.some((phrase) => phrase.phrase === "best coffee shop Seattle" && phrase.covered)).toBe(true);
    expect(brief.phrases.some((phrase) => phrase.phrase === "Pour Over Seattle")).toBe(true);
    expect(brief.needs.find((need) => need.id === "volume")?.ready).toBe(false);
    expect(brief.needs.find((need) => need.id === "phrases")?.ready).toBe(true);
    expect(brief.needs.find((need) => need.id === "model")?.ready).toBe(false);
  });

  it("asks for a city and a writing model when those are missing", () => {
    const brief = buildKeywordResearchBrief(business({ city: "", targetKeywords: [], services: [] }), {
      placesKey: true,
      modelConfigured: true,
    });

    expect(brief.needs.find((need) => need.id === "place")?.ready).toBe(false);
    expect(brief.needs.find((need) => need.id === "services")?.ready).toBe(false);
    expect(brief.needs.find((need) => need.id === "phrases")?.ready).toBe(false);
    expect(brief.needs.find((need) => need.id === "places_key")?.ready).toBe(true);
    expect(brief.needs.find((need) => need.id === "model")?.ready).toBe(true);
    expect(brief.needs.find((need) => need.id === "search_console")?.ready).toBe(false);
  });

  it("does not mark a tracked phrase covered just because it was saved", () => {
    const brief = buildKeywordResearchBrief(
      business({
        description: "Family dentistry on South Lamar.",
        primaryCategory: "Dentist",
        city: "Austin",
        serviceArea: "",
        services: [],
        targetKeywords: ["invisalign zilker", "night guard Austin", "emergency dentist Austin"],
      }),
      { placesKey: false, modelConfigured: false }
    );
    const invisalign = brief.phrases.find((phrase) => phrase.phrase === "invisalign zilker");
    expect(invisalign?.covered).toBe(false);
  });
});
