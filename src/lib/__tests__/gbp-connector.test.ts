import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetDbForTests, saveIntegrationSecrets } from "../db";
import {
  buildGbpUpdate,
  lookupGooglePlace,
  pushUpdateToGbpApi,
} from "../agents/gbp-connector";

beforeEach(() => {
  process.env.GBP_DB_PATH = ":memory:";
  delete process.env.GBP_ACCESS_TOKEN;
  resetDbForTests();
});

afterEach(() => {
  vi.unstubAllGlobals();
  resetDbForTests();
});

describe("buildGbpUpdate", () => {
  it("maps a description and a website onto Business Profile fields", () => {
    expect(buildGbpUpdate("description", "  Family dentist in Austin.  ")).toEqual({
      updateMask: "profile.description",
      body: { profile: { description: "Family dentist in Austin." } },
    });
    expect(buildGbpUpdate("website", "https://example.com/?utm_source=google")).toEqual({
      updateMask: "websiteUri",
      body: { websiteUri: "https://example.com/?utm_source=google" },
    });
  });

  it("turns weekday hours into Google periods and skips closed days", () => {
    const update = buildGbpUpdate(
      "hours",
      JSON.stringify({ Mon: "09:00 - 17:00", Sun: "Closed" })
    );
    expect(update?.updateMask).toBe("regularHours");
    expect(update?.body).toEqual({
      regularHours: {
        periods: [
          {
            openDay: "MONDAY",
            openTime: { hours: 9, minutes: 0 },
            closeDay: "MONDAY",
            closeTime: { hours: 17, minutes: 0 },
          },
        ],
      },
    });
  });

  it("does not invent a Google payload for categories or schema, and maps services", () => {
    expect(buildGbpUpdate("secondaryCategories", "[]")).toBeNull();
    expect(buildGbpUpdate("schema", "<script></script>")).toBeNull();
    const svcUpdate = buildGbpUpdate(
      "services",
      JSON.stringify([{ name: "AC Tune-Up", description: "24-point check" }])
    );
    expect(svcUpdate?.updateMask).toBe("serviceItems");
    expect(svcUpdate?.body).toEqual({
      serviceItems: [
        {
          freeFormServiceItem: {
            label: { displayName: "AC Tune-Up", description: "24-point check" },
          },
        },
      ],
    });
  });

  it("parses Places addressComponents cleanly and defaults isVerified to false", async () => {
    saveIntegrationSecrets({ googlePlacesApiKey: "places-test-key" });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          places: [
            {
              id: "place_123",
              displayName: { text: "Peak HVAC" },
              formattedAddress: "500 Pine St, Denver, CO 80202, USA",
              addressComponents: [
                { longText: "500", types: ["street_number"] },
                { longText: "Pine St", types: ["route"] },
                { longText: "Denver", types: ["locality"] },
                { shortText: "CO", types: ["administrative_area_level_1"] },
                { longText: "80202", types: ["postal_code"] },
                { shortText: "US", types: ["country"] },
              ],
            },
          ],
        }),
      })
    );

    const result = await lookupGooglePlace("Peak HVAC Denver");
    expect(result.found).toBe(true);
    expect(result.business?.address).toBe("500 Pine St");
    expect(result.business?.city).toBe("Denver");
    expect(result.business?.state).toBe("CO");
    expect(result.business?.postalCode).toBe("80202");
    expect(result.business?.isVerified).toBe(false);
  });
});

describe("pushUpdateToGbpApi", () => {
  it("does not call Google when no token or location is linked", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const result = await pushUpdateToGbpApi({
      placeId: "ChIJ_not_a_location",
      locationName: "",
      field: "description",
      value: "A real description.",
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.synced).toBe(false);
    expect(result.mode).toBe("staged_local");
    expect(result.detail).toContain("locations/");
  });

  it("patches the Business Information API when the location is linked", async () => {
    saveIntegrationSecrets({ gbpAccessToken: "ya29-test" });
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      text: async () => "",
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await pushUpdateToGbpApi({
      placeId: "ChIJ_ignored",
      locationName: "accounts/9/locations/42",
      field: "description",
      value: "Family dentist in Austin.",
    });

    expect(result.synced).toBe(true);
    expect(result.mode).toBe("live_gbp_api");
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/v1/locations/42?");
    expect(url).toContain("updateMask=profile.description");
    expect(init.method).toBe("PATCH");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer ya29-test");
    expect(JSON.parse(String(init.body))).toEqual({
      profile: { description: "Family dentist in Austin." },
    });
  });

  it("keeps the desk save and reports Google's refusal", async () => {
    saveIntegrationSecrets({ gbpAccessToken: "ya29-test" });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 403,
        text: async () => JSON.stringify({ error: { message: "The caller does not have permission" } }),
      })
    );

    const result = await pushUpdateToGbpApi({
      placeId: "",
      locationName: "locations/42",
      field: "website",
      value: "https://example.com",
    });

    expect(result.synced).toBe(false);
    expect(result.detail).toContain("Saved on this desk");
    expect(result.detail).toContain("403");
    expect(result.detail).toContain("permission");
  });
});
