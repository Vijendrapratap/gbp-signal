import { getRawSecrets } from "../db";
import type { CreateBusinessInput } from "../db";
import { getValidBusinessAccessToken } from "./gbp-oauth";

export interface PlacesLookupResult {
  found: boolean;
  message: string;
  business?: Partial<CreateBusinessInput>;
  reviews?: Array<{
    authorName: string;
    rating: number;
    comment: string;
    reviewDate: string;
  }>;
}

export async function lookupGooglePlace(query: string): Promise<PlacesLookupResult> {
  const { googlePlacesApiKey } = getRawSecrets();
  if (!googlePlacesApiKey) {
    return {
      found: false,
      message:
        "Google Places API key is not configured. Add GOOGLE_PLACES_API_KEY in Settings or upload JSON/CSV/text details directly.",
    };
  }

  try {
    const response = await fetch(
      "https://places.googleapis.com/v1/places:searchText",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": googlePlacesApiKey,
          "X-Goog-FieldMask":
            "places.id,places.displayName,places.formattedAddress,places.addressComponents,places.nationalPhoneNumber,places.websiteUri,places.primaryTypeDisplayName,places.rating,places.userRatingCount,places.googleMapsUri,places.editorialSummary,places.reviews",
        },
        body: JSON.stringify({ textQuery: query, maxResultCount: 1 }),
        signal: AbortSignal.timeout(12000),
      }
    );

    if (!response.ok) {
      return {
        found: false,
        message: `Google Places API returned HTTP ${response.status}. Verify API key permissions.`,
      };
    }

    const payload = (await response.json()) as {
      places?: Array<{
        id?: string;
        displayName?: { text?: string };
        formattedAddress?: string;
        addressComponents?: Array<{
          longText?: string;
          shortText?: string;
          types?: string[];
        }>;
        nationalPhoneNumber?: string;
        websiteUri?: string;
        primaryTypeDisplayName?: { text?: string };
        rating?: number;
        userRatingCount?: number;
        googleMapsUri?: string;
        editorialSummary?: { text?: string };
        reviews?: Array<{
          authorAttribution?: { displayName?: string };
          rating?: number;
          text?: { text?: string };
          publishTime?: string;
        }>;
      }>;
    };

    const place = payload.places?.[0];
    if (!place) {
      return {
        found: false,
        message: `No Google Business listing matched "${query}".`,
      };
    }

    const components = place.addressComponents ?? [];
    const findComponent = (type: string, short = false) => {
      const found = components.find((c) => c.types?.includes(type));
      return short ? found?.shortText || found?.longText || "" : found?.longText || "";
    };

    const parts = (place.formattedAddress || "").split(",").map((s) => s.trim());
    const streetFromComponents = [
      findComponent("street_number"),
      findComponent("route"),
    ]
      .filter(Boolean)
      .join(" ");

    return {
      found: true,
      message:
        "Fetched live listing details from Google Places API (capped at 5 reviews; connect GBP OAuth for full managed sync).",
      business: {
        name: place.displayName?.text || query,
        primaryCategory: place.primaryTypeDisplayName?.text || "Local Business",
        address: streetFromComponents || parts[0] || place.formattedAddress || "",
        city: findComponent("locality") || findComponent("postal_town") || parts[1] || "",
        state: findComponent("administrative_area_level_1", true) || (parts[2] || "").split(" ")[0] || "",
        postalCode: findComponent("postal_code") || (parts[2] || "").split(" ")[1] || "",
        country: findComponent("country", true) || "US",
        phone: place.nationalPhoneNumber || "",
        website: place.websiteUri || "",
        description: place.editorialSummary?.text || "",
        averageRating: place.rating || 0,
        reviewCount: place.userRatingCount || 0,
        mapsUrl: place.googleMapsUri || "",
        placeId: place.id || "",
        isVerified: false,
      },
      reviews: (place.reviews || [])
        .filter((r) => r.text?.text)
        .map((r) => ({
          authorName: r.authorAttribution?.displayName || "Google Reviewer",
          rating: r.rating || 5,
          comment: r.text?.text || "",
          reviewDate: (r.publishTime || new Date().toISOString()).slice(0, 10),
        })),
    };
  } catch (err) {
    return {
      found: false,
      message: err instanceof Error ? err.message : "Places API lookup failed.",
    };
  }
}

export interface GbpLocationChoice {
  name: string;
  title: string;
  account: string;
}

const DAY_NAMES: Record<string, string> = {
  mon: "MONDAY",
  monday: "MONDAY",
  tue: "TUESDAY",
  tuesday: "TUESDAY",
  wed: "WEDNESDAY",
  wednesday: "WEDNESDAY",
  thu: "THURSDAY",
  thursday: "THURSDAY",
  fri: "FRIDAY",
  friday: "FRIDAY",
  sat: "SATURDAY",
  saturday: "SATURDAY",
  sun: "SUNDAY",
  sunday: "SUNDAY",
};

/** `locations/{id}` from a full resource name. A Places id does not match. */
export function gbpLocationResource(name: string): string | null {
  const match = name.match(/locations\/[A-Za-z0-9_-]+/);
  return match ? match[0] : null;
}

function parseClock(value: string): { hours: number; minutes: number } | null {
  const match = value.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 24 || minutes > 59) return null;
  return { hours, minutes };
}

/** Body for the Business Information API. Null means this desk cannot send the field. */
export function buildGbpUpdate(
  field: string,
  value: string
): { updateMask: string; body: Record<string, unknown> } | null {
  if (field === "description") {
    const description = value.trim().slice(0, 750);
    if (!description) return null;
    return { updateMask: "profile.description", body: { profile: { description } } };
  }

  if (field === "website") {
    const websiteUri = value.trim();
    if (!/^https?:\/\//i.test(websiteUri)) return null;
    return { updateMask: "websiteUri", body: { websiteUri } };
  }

  if (field === "hours") {
    let raw: Record<string, string>;
    try {
      raw = JSON.parse(value) as Record<string, string>;
    } catch {
      return null;
    }
    const periods = Object.entries(raw).flatMap(([day, span]) => {
      const openDay = DAY_NAMES[day.toLowerCase()];
      if (!openDay || /closed/i.test(span)) return [];
      const [openRaw, closeRaw] = span.split(/\s*-\s*/);
      const openTime = openRaw ? parseClock(openRaw) : null;
      const closeTime = closeRaw ? parseClock(closeRaw) : null;
      if (!openTime || !closeTime) return [];
      return [{ openDay, openTime, closeDay: openDay, closeTime }];
    });
    if (periods.length === 0) return null;
    return { updateMask: "regularHours", body: { regularHours: { periods } } };
  }

  if (field === "services") {
    let items: Array<{ name: string; description?: string }>;
    try {
      items = JSON.parse(value) as Array<{ name: string; description?: string }>;
    } catch {
      return null;
    }
    const serviceItems = items
      .filter((s) => s?.name?.trim())
      .map((s) => ({
        freeFormServiceItem: {
          label: {
            displayName: s.name.trim(),
            description: s.description?.trim() || undefined,
          },
        },
      }));
    if (serviceItems.length === 0) return null;
    return { updateMask: "serviceItems", body: { serviceItems } };
  }

  return null;
}

function googleRefusal(status: number, body: string): string {
  let reason = "";
  try {
    const parsed = JSON.parse(body) as { error?: { message?: string } };
    const message = parsed.error?.message?.trim();
    if (message && message.length < 180) reason = ` ${message}`;
  } catch {
    reason = "";
  }
  if (status === 401 || status === 403) {
    return `Google refused the token (${status}).${reason} The Cloud project needs approved Business Profile API access, and the Google account must be an owner or manager with the business.manage scope.`;
  }
  return `Google returned HTTP ${status}.${reason}`;
}

export async function listGbpLocations(
  accessToken: string
): Promise<{ ok: true; locations: GbpLocationChoice[] } | { ok: false; message: string }> {
  try {
    const accountsRes = await fetch(
      "https://mybusinessaccountmanagement.googleapis.com/v1/accounts",
      {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(12000),
      }
    );
    if (!accountsRes.ok) {
      return { ok: false, message: googleRefusal(accountsRes.status, await accountsRes.text()) };
    }
    const accounts = (await accountsRes.json()) as { accounts?: Array<{ name?: string }> };
    const locations: GbpLocationChoice[] = [];

    for (const account of accounts.accounts ?? []) {
      if (!account.name) continue;
      const locRes = await fetch(
        `https://mybusinessbusinessinformation.googleapis.com/v1/${account.name}/locations?readMask=name,title&pageSize=100`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: AbortSignal.timeout(12000),
        }
      );
      if (!locRes.ok) {
        return { ok: false, message: googleRefusal(locRes.status, await locRes.text()) };
      }
      const body = (await locRes.json()) as {
        locations?: Array<{ name?: string; title?: string }>;
      };
      for (const location of body.locations ?? []) {
        const name = gbpLocationResource(location.name || "");
        if (!name) continue;
        locations.push({
          name,
          title: location.title || name,
          account: account.name,
        });
      }
    }

    return { ok: true, locations };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Could not reach Google.",
    };
  }
}

export async function pushUpdateToGbpApi(payload: {
  businessId?: string;
  placeId: string;
  locationName: string;
  field: string;
  value: string;
}): Promise<{ synced: boolean; mode: "live_gbp_api" | "staged_local"; detail: string }> {
  const localOnly =
    payload.field === "schema"
      ? "Saved on this desk. JSON-LD goes on the website. Google Business Profile does not accept it."
      : payload.field === "secondaryCategories"
        ? "Saved on this desk. Google prohibits updating categories via the API updateMask — update secondary categories in the GBP dashboard."
        : "Saved on this desk. Google accepts description, website, hours, and services from this queue.";

  const update = buildGbpUpdate(payload.field, payload.value);
  if (!update) {
    return { synced: false, mode: "staged_local", detail: localOnly };
  }

  const auth = await getValidBusinessAccessToken(payload.businessId);
  const resource = gbpLocationResource(
    payload.locationName || auth.locationName
  );
  if (!auth.token || !resource) {
    return {
      synced: false,
      mode: "staged_local",
      detail:
        "Saved on this desk. Google was not changed. Connect an owner or manager in Connectors and choose the locations/… id. A Places id cannot edit the listing.",
    };
  }

  try {
    const response = await fetch(
      `https://mybusinessbusinessinformation.googleapis.com/v1/${resource}?updateMask=${encodeURIComponent(update.updateMask)}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${auth.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(update.body),
        signal: AbortSignal.timeout(12000),
      }
    );
    if (!response.ok) {
      return {
        synced: false,
        mode: "staged_local",
        detail: `Saved on this desk. ${googleRefusal(response.status, await response.text())}`,
      };
    }
    return {
      synced: true,
      mode: "live_gbp_api",
      detail: `Google accepted the ${payload.field} edit for ${resource}. It can still take time to show on Maps.`,
    };
  } catch (err) {
    return {
      synced: false,
      mode: "staged_local",
      detail: `Saved on this desk. Google could not be reached${err instanceof Error ? `: ${err.message}` : "."}`,
    };
  }
}
