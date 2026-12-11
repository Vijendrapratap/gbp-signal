import type { CreateBusinessInput } from "./db";
import type { BusinessServiceItem } from "./types";

export interface ParsedBusinessUpload {
  business: CreateBusinessInput;
  reviews: Array<{
    authorName: string;
    rating: number;
    comment: string;
    reviewDate?: string;
  }>;
  sourceFormat: "json" | "csv" | "text";
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function asStringArray(val: unknown): string[] {
  if (Array.isArray(val)) {
    return val
      .map((v) => {
        if (typeof v === "string") return v.trim();
        if (v && typeof v === "object" && "displayName" in v) {
          return String((v as { displayName: unknown }).displayName).trim();
        }
        return "";
      })
      .filter(Boolean);
  }
  if (typeof val === "string") {
    return val
      .split(/[;|,]/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function asServices(val: unknown): BusinessServiceItem[] {
  if (!Array.isArray(val)) {
    if (typeof val === "string") {
      return val
        .split(/[;|,]/)
        .map((s) => s.trim())
        .filter(Boolean)
        .map((name) => ({ name }));
    }
    return [];
  }
  return val
    .map((item) => {
      if (typeof item === "string") return { name: item.trim() };
      if (item && typeof item === "object" && "name" in item) {
        const obj = item as { name: unknown; description?: unknown; price?: unknown };
        return {
          name: String(obj.name).trim(),
          description: obj.description ? String(obj.description).trim() : undefined,
          price: obj.price ? String(obj.price).trim() : undefined,
        };
      }
      return null;
    })
    .filter((item): item is BusinessServiceItem => Boolean(item && item.name));
}

function normalizeJsonObject(raw: Record<string, unknown>): ParsedBusinessUpload {
  const storefront = (raw.storefrontAddress ?? {}) as Record<string, unknown>;
  const addressLines = asStringArray(storefront.addressLines);
  const categoriesObj = (raw.categories ?? {}) as Record<string, unknown>;
  const primaryCatObj = (categoriesObj.primaryCategory ?? raw.primaryCategory) as
    | Record<string, unknown>
    | string
    | undefined;

  const primaryCategory =
    typeof primaryCatObj === "string"
      ? primaryCatObj
      : String(
          primaryCatObj?.displayName ??
            raw.category ??
            raw.primary_category ??
            "Local Business"
        );

  const secondaryCategories = asStringArray(
    raw.secondaryCategories ??
      raw.secondary_categories ??
      categoriesObj.additionalCategories
  );

  const phoneNumbers = (raw.phoneNumbers ?? {}) as Record<string, unknown>;
  const profileObj = (raw.profile ?? {}) as Record<string, unknown>;
  const metadataObj = (raw.metadata ?? {}) as Record<string, unknown>;

  const name = String(
    raw.name ?? raw.title ?? raw.locationName ?? raw.businessName ?? "Untitled Business"
  ).trim();

  const reviewsRaw = Array.isArray(raw.reviews) ? raw.reviews : [];
  const reviews = reviewsRaw
    .map((r) => {
      if (!r || typeof r !== "object") return null;
      const obj = r as Record<string, unknown>;
      const comment = String(obj.comment ?? obj.text ?? obj.reviewText ?? "").trim();
      if (!comment) return null;
      return {
        authorName: String(obj.authorName ?? obj.author ?? "Customer").trim(),
        rating: Math.min(5, Math.max(1, Number(obj.rating ?? obj.starRating ?? 5))),
        comment,
        reviewDate: obj.reviewDate ? String(obj.reviewDate) : undefined,
      };
    })
    .filter((r): r is NonNullable<typeof r> => Boolean(r));

  return {
    sourceFormat: "json",
    business: {
      name,
      primaryCategory,
      secondaryCategories,
      address: String(
        raw.address ?? addressLines.join(", ") ?? ""
      ).trim(),
      city: String(raw.city ?? storefront.locality ?? "").trim(),
      state: String(raw.state ?? storefront.administrativeArea ?? "").trim(),
      postalCode: String(raw.postalCode ?? raw.zip ?? storefront.postalCode ?? "").trim(),
      country: String(raw.country ?? storefront.regionCode ?? "US").trim(),
      serviceArea: String(raw.serviceArea ?? "").trim(),
      phone: String(raw.phone ?? phoneNumbers.primaryPhone ?? "").trim(),
      website: String(raw.website ?? raw.websiteUri ?? "").trim(),
      description: String(raw.description ?? profileObj.description ?? "").trim(),
      hours:
        raw.hours && typeof raw.hours === "object" && !Array.isArray(raw.hours)
          ? (raw.hours as Record<string, string>)
          : {},
      attributes: asStringArray(raw.attributes),
      services: asServices(raw.services),
      targetKeywords: asStringArray(raw.targetKeywords ?? raw.keywords),
      photosCount: Number(raw.photosCount ?? raw.photos ?? 0),
      postsCount: Number(raw.postsCount ?? raw.posts ?? 0),
      qnaCount: Number(raw.qnaCount ?? raw.qna ?? 0),
      averageRating: Number(raw.averageRating ?? raw.rating ?? 0),
      reviewCount: Number(raw.reviewCount ?? reviews.length ?? 0),
      isVerified: Boolean(raw.isVerified ?? metadataObj.hasGoogleUpdated ?? false),
      mapsUrl: String(raw.mapsUrl ?? metadataObj.mapsUri ?? "").trim(),
      placeId: String(raw.placeId ?? metadataObj.placeId ?? "").trim(),
      gbpLocationName: String(raw.gbpLocationName ?? "").trim(),
      gbpConnected: Boolean(raw.gbpConnected ?? false),
    },
    reviews,
  };
}

export function parseBusinessUpload(rawText: string): ParsedBusinessUpload {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error("Uploaded content is empty.");
  }

  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    const parsed = JSON.parse(trimmed) as unknown;
    const target = Array.isArray(parsed) ? parsed[0] : parsed;
    if (!target || typeof target !== "object") {
      throw new Error("JSON must contain a business object.");
    }
    return normalizeJsonObject(target as Record<string, unknown>);
  }

  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // Detect CSV if first line has multiple commas and at least 2 lines
  if (lines.length >= 2 && lines[0].split(",").length >= 3 && !lines[0].includes(":")) {
    const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/\s+/g, ""));
    const values = splitCsvLine(lines[1]);
    const record: Record<string, string> = {};
    headers.forEach((h, idx) => {
      record[h] = values[idx] ?? "";
    });

    return {
      sourceFormat: "csv",
      business: {
        name: record.name || record.businessname || record.title || "Imported Business",
        primaryCategory:
          record.primarycategory || record.category || "Local Business",
        secondaryCategories: asStringArray(record.secondarycategories || record.subcategories),
        address: record.address || record.street || "",
        city: record.city || "",
        state: record.state || "",
        postalCode: record.postalcode || record.zip || "",
        country: record.country || "US",
        serviceArea: record.servicearea || "",
        phone: record.phone || record.telephone || "",
        website: record.website || record.url || "",
        description: record.description || record.about || "",
        hours: {},
        attributes: asStringArray(record.attributes),
        services: asServices(record.services),
        targetKeywords: asStringArray(record.targetkeywords || record.keywords),
        photosCount: Number(record.photoscount || record.photos || 0),
        postsCount: Number(record.postscount || record.posts || 0),
        qnaCount: Number(record.qnacount || record.qna || 0),
        averageRating: Number(record.averagerating || record.rating || 0),
        reviewCount: Number(record.reviewcount || record.reviews || 0),
        isVerified: record.isverified === "true",
        mapsUrl: record.mapsurl || "",
        placeId: record.placeid || "",
        gbpLocationName: record.gbplocationname || "",
        gbpConnected: false,
      },
      reviews: [],
    };
  }

  // Key-Value text parser ("Name: ...", "Category: ...")
  const kv: Record<string, string> = {};
  for (const line of lines) {
    const match = line.match(/^([A-Za-z0-9 _-]+):\s*(.+)$/);
    if (match) {
      const key = match[1].toLowerCase().replace(/[\s_-]+/g, "");
      kv[key] = match[2].trim();
    }
  }

  return {
    sourceFormat: "text",
    business: {
      name: kv.name || kv.businessname || lines[0].slice(0, 80),
      primaryCategory: kv.primarycategory || kv.category || "Local Business",
      secondaryCategories: asStringArray(kv.secondarycategories || kv.subcategories),
      address: kv.address || "",
      city: kv.city || "",
      state: kv.state || "",
      postalCode: kv.postalcode || kv.zip || "",
      country: kv.country || "US",
      serviceArea: kv.servicearea || "",
      phone: kv.phone || "",
      website: kv.website || kv.url || "",
      description: kv.description || kv.about || (Object.keys(kv).length === 0 ? trimmed : ""),
      hours: {},
      attributes: asStringArray(kv.attributes),
      services: asServices(kv.services),
      targetKeywords: asStringArray(kv.keywords || kv.targetkeywords),
      photosCount: Number(kv.photos || kv.photoscount || 0),
      postsCount: Number(kv.posts || kv.postscount || 0),
      qnaCount: Number(kv.qna || kv.qnacount || 0),
      averageRating: Number(kv.rating || kv.averagerating || 0),
      reviewCount: Number(kv.reviews || kv.reviewcount || 0),
      isVerified: kv.verified === "true" || kv.isverified === "true",
      mapsUrl: kv.mapsurl || kv.googlemaps || "",
      placeId: kv.placeid || "",
      gbpLocationName: kv.gbplocationname || "",
      gbpConnected: false,
    },
    reviews: [],
  };
}
