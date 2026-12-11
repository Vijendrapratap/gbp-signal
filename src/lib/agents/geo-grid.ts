import crypto from "node:crypto";
import { getRawSecrets, logActivity, saveRankScan } from "../db";
import type { BusinessProfile, GeoGridCell, RankScanResult } from "../types";

async function resolveBusinessCoords(
  business: BusinessProfile,
  apiKey: string
): Promise<{ lat: number; lng: number } | null> {
  const query = [
    business.name,
    business.address,
    business.city,
    business.state,
    business.postalCode,
  ]
    .filter(Boolean)
    .join(", ");
  if (!query) return null;

  try {
    const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": "places.id,places.location",
      },
      body: JSON.stringify({ textQuery: query, maxResultCount: 1 }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      places?: Array<{ location?: { latitude?: number; longitude?: number } }>;
    };
    const loc = json.places?.[0]?.location;
    if (typeof loc?.latitude === "number" && typeof loc?.longitude === "number") {
      return { lat: loc.latitude, lng: loc.longitude };
    }
    return null;
  } catch {
    return null;
  }
}

export async function runGeoGridRankScan(
  business: BusinessProfile,
  keyword: string,
  gridSize = 3,
  radiusKm = 3
): Promise<{
  ok: boolean;
  message: string;
  scan?: RankScanResult;
}> {
  const { googlePlacesApiKey } = getRawSecrets();
  if (!googlePlacesApiKey) {
    return {
      ok: false,
      message:
        "Google Places API key is required for real geo-grid rank scanning. Add GOOGLE_PLACES_API_KEY in Connectors.",
    };
  }

  const center = await resolveBusinessCoords(business, googlePlacesApiKey);
  if (!center) {
    return {
      ok: false,
      message:
        "Could not geocode business address via Google Places API. Verify street/city details.",
    };
  }

  const half = Math.floor(gridSize / 2);
  const kmToLat = 1 / 110.574;
  const kmToLng = 1 / (111.32 * Math.cos((center.lat * Math.PI) / 180));
  const stepKm = gridSize > 1 ? (radiusKm * 2) / (gridSize - 1) : 0;

  const points: Array<{ row: number; col: number; lat: number; lng: number }> =
    [];
  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      const dNorthKm = (half - r) * stepKm;
      const dEastKm = (c - half) * stepKm;
      points.push({
        row: r,
        col: c,
        lat: Number((center.lat + dNorthKm * kmToLat).toFixed(5)),
        lng: Number((center.lng + dEastKm * kmToLng).toFixed(5)),
      });
    }
  }

  const normalizedName = business.name.toLowerCase();
  const cells: GeoGridCell[] = [];

  for (const pt of points) {
    try {
      const res = await fetch(
        "https://places.googleapis.com/v1/places:searchText",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Goog-Api-Key": googlePlacesApiKey,
            "X-Goog-FieldMask": "places.id,places.displayName",
          },
          body: JSON.stringify({
            textQuery: keyword,
            maxResultCount: 20,
            locationBias: {
              circle: {
                center: { latitude: pt.lat, longitude: pt.lng },
                radius: Math.max(500, radiusKm * 500),
              },
            },
          }),
          signal: AbortSignal.timeout(10000),
        }
      );

      if (!res.ok) {
        cells.push({ ...pt, rank: null, topCompetitor: "API error" });
        continue;
      }

      const payload = (await res.json()) as {
        places?: Array<{ id?: string; displayName?: { text?: string } }>;
      };
      const places = payload.places ?? [];
      const foundIdx = places.findIndex((p) => {
        if (business.placeId && p.id === business.placeId) return true;
        const name = (p.displayName?.text || "").toLowerCase();
        return name.includes(normalizedName) || normalizedName.includes(name);
      });

      cells.push({
        ...pt,
        rank: foundIdx >= 0 ? foundIdx + 1 : null,
        topCompetitor: places[0]?.displayName?.text || "None",
      });
    } catch {
      cells.push({ ...pt, rank: null, topCompetitor: "Timeout" });
    }
  }

  const ranked = cells
    .map((c) => c.rank)
    .filter((r): r is number => r !== null);
  const avgRank =
    ranked.length > 0
      ? Number((ranked.reduce((a, b) => a + b, 0) / ranked.length).toFixed(1))
      : null;

  const scan = saveRankScan({
    id: crypto.randomUUID(),
    businessId: business.id,
    keyword,
    gridSize,
    radiusKm,
    avgRank,
    cells,
    source: "places_api",
    createdAt: new Date().toISOString(),
  });

  logActivity({
    businessId: business.id,
    actor: "agent",
    actionType: "rank_grid_scanned",
    summary: `Scanned ${gridSize}×${gridSize} Geo-Grid for "${keyword}"`,
    detail:
      avgRank !== null
        ? `Average rank ${avgRank} across ${ranked.length}/${cells.length} grid points.`
        : `Not ranked in top 20 across ${cells.length} grid points.`,
  });

  return {
    ok: true,
    message: "Geo-grid rank scan completed via Google Places API.",
    scan,
  };
}
