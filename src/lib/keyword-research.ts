import type { BusinessProfile } from "@/lib/types";

export interface ResearchNeed {
  id:
    | "place"
    | "services"
    | "phrases"
    | "places_key"
    | "volume"
    | "search_console"
    | "model";
  label: string;
  ready: boolean;
  detail: string;
}

export interface CoveragePhrase {
  phrase: string;
  covered: boolean;
  placement: string;
}

export interface KeywordResearchBrief {
  phrases: CoveragePhrase[];
  needs: ResearchNeed[];
  /** Monthly search volume is not fetched. */
  volume: "not_connected";
  summary: string;
}

export interface ResearchFlags {
  placesKey: boolean;
  modelConfigured: boolean;
}

function corpus(business: BusinessProfile): string {
  return [
    business.name,
    business.primaryCategory,
    ...business.secondaryCategories,
    business.description,
    business.serviceArea,
    ...business.services.map((service) => `${service.name} ${service.description ?? ""}`),
  ]
    .join(" ")
    .toLowerCase();
}

function isCovered(phrase: string, text: string): boolean {
  const tokens = phrase
    .toLowerCase()
    .split(/\s+/)
    .filter((token) => token.length > 2 && !["near", "the", "and", "for"].includes(token));
  if (tokens.length === 0) return false;
  const hits = tokens.filter((token) => text.includes(token));
  return hits.length >= Math.max(1, tokens.length - 1);
}

export function buildKeywordResearchBrief(
  business: BusinessProfile,
  flags: ResearchFlags
): KeywordResearchBrief {
  const city = business.city.trim();
  const category = business.primaryCategory.trim();
  const areas = business.serviceArea
    .split(/[,/|]/)
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, 3);
  const services = business.services
    .map((service) => service.name.trim())
    .filter(Boolean)
    .slice(0, 4);
  const tracked = business.targetKeywords.map((keyword) => keyword.trim()).filter(Boolean);

  const suggested = [
    ...tracked,
    city && category ? `${category} ${city}` : "",
    category ? `${category} near me` : "",
    ...services.map((name) => (city ? `${name} ${city}` : name)),
    ...areas.map((area) => (category ? `${category} ${area}` : area)),
  ].filter(Boolean);

  const seen = new Set<string>();
  const phrases: CoveragePhrase[] = [];
  const text = corpus(business);
  for (const phrase of suggested) {
    const key = phrase.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const covered = isCovered(phrase, text);
    phrases.push({
      phrase,
      covered,
      placement: covered
        ? "Already in the profile. Use it in posts and review replies."
        : "Missing from the description and services.",
    });
    if (phrases.length >= 8) break;
  }

  const needs: ResearchNeed[] = [
    {
      id: "place",
      label: "Category and city",
      ready: Boolean(category && city),
      detail: "Local phrases are the category plus the city, a neighborhood, or “near me”.",
    },
    {
      id: "services",
      label: "Named services",
      ready: services.length > 0,
      detail: "Each service is a phrase someone books. A category alone is too broad.",
    },
    {
      id: "phrases",
      label: "Tracked phrases",
      ready: tracked.length >= 3,
      detail:
        tracked.length >= 3
          ? `${tracked.length} phrases are saved on this business.`
          : "Save 4–6 phrases this listing should earn. The rubric treats three as the minimum.",
    },
    {
      id: "places_key",
      label: "Places API key",
      ready: flags.placesKey,
      detail: "Confirms the public category and address. It does not return search volume.",
    },
    {
      id: "volume",
      label: "Search volume",
      ready: false,
      detail:
        "Not connected. Monthly searches need DataForSEO (API login and password) or Google Ads Keyword Planner: a manager account, an approved developer token, OAuth scope https://www.googleapis.com/auth/adwords, and the client customer id. Until one of those is wired, this desk shows coverage only.",
    },
    {
      id: "search_console",
      label: "Search Console",
      ready: false,
      detail:
        "Optional. Shows queries the website already earns. The client site must be verified, then OAuth scope https://www.googleapis.com/auth/webmasters.readonly.",
    },
    {
      id: "model",
      label: "Writing model",
      ready: flags.modelConfigured,
      detail:
        "A Gemini or OpenAI key lets the agents rewrite posts and replies from these phrases. The score still runs without a model.",
    },
  ];

  const missing = phrases.filter((phrase) => !phrase.covered).length;
  const summary =
    phrases.length === 0
      ? "Add a category and a city before research can name phrases."
      : `${phrases.length} local phrases. ${missing} ${missing === 1 ? "is" : "are"} not in the profile yet. Search volume is not connected.`;

  return { phrases, needs, volume: "not_connected", summary };
}
