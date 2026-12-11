import crypto from "node:crypto";
import {
  getBusinessByIdOrSlug,
  logActivity,
  saveKpiSnapshot,
} from "../db";
import type { GbpPost, KpiSnapshot } from "../types";
import { gbpLocationResource } from "./gbp-connector";
import { getValidBusinessAccessToken } from "./gbp-oauth";

function sumTimeSeries(
  seriesList: Array<{
    dailyMetric?: string;
    timeSeries?: { datedValues?: Array<{ value?: string }> };
  }>,
  metric: string
): number {
  const entry = seriesList.find((s) => s.dailyMetric === metric);
  const values = entry?.timeSeries?.datedValues ?? [];
  return values.reduce((acc, item) => acc + Number(item.value ?? 0), 0);
}

export async function syncGbpPerformanceMetrics(businessId: string): Promise<{
  synced: boolean;
  snapshot?: KpiSnapshot;
  message: string;
}> {
  const business = getBusinessByIdOrSlug(businessId);
  if (!business) {
    return { synced: false, message: "Business not found." };
  }

  const auth = await getValidBusinessAccessToken(business.id);
  const resource = gbpLocationResource(
    auth.locationName || business.gbpLocationName
  );
  if (!auth.token || !resource) {
    return {
      synced: false,
      message:
        "Connect Google OAuth and link a locations/{id} resource to pull live Performance API metrics (calls, clicks, directions).",
    };
  }

  const end = new Date();
  const start = new Date(end.getTime() - 30 * 86400000);

  const params = new URLSearchParams();
  for (const metric of [
    "CALL_CLICKS",
    "WEBSITE_CLICKS",
    "BUSINESS_DIRECTION_REQUESTS",
    "BUSINESS_IMPRESSIONS_DESKTOP_SEARCH",
    "BUSINESS_IMPRESSIONS_MOBILE_SEARCH",
    "BUSINESS_IMPRESSIONS_DESKTOP_MAPS",
    "BUSINESS_IMPRESSIONS_MOBILE_MAPS",
  ]) {
    params.append("dailyMetrics", metric);
  }
  params.set("dailyRange.startDate.year", String(start.getUTCFullYear()));
  params.set("dailyRange.startDate.month", String(start.getUTCMonth() + 1));
  params.set("dailyRange.startDate.day", String(start.getUTCDate()));
  params.set("dailyRange.endDate.year", String(end.getUTCFullYear()));
  params.set("dailyRange.endDate.month", String(end.getUTCMonth() + 1));
  params.set("dailyRange.endDate.day", String(end.getUTCDate()));

  try {
    const res = await fetch(
      `https://businessprofileperformance.googleapis.com/v1/${resource}:fetchMultiDailyMetricsTimeSeries?${params.toString()}`,
      {
        headers: { Authorization: `Bearer ${auth.token}` },
        signal: AbortSignal.timeout(15000),
      }
    );

    if (!res.ok) {
      const txt = await res.text();
      return {
        synced: false,
        message: `Google Performance API returned HTTP ${res.status}: ${txt.slice(0, 160)}`,
      };
    }

    const payload = (await res.json()) as {
      multiDailyMetricTimeSeries?: Array<{
        dailyMetricTimeSeries?: Array<{
          dailyMetric?: string;
          timeSeries?: { datedValues?: Array<{ value?: string }> };
        }>;
      }>;
    };

    const series =
      payload.multiDailyMetricTimeSeries?.flatMap(
        (m) => m.dailyMetricTimeSeries ?? []
      ) ?? [];

    const snapshot = saveKpiSnapshot({
      id: crypto.randomUUID(),
      businessId: business.id,
      periodStart: start.toISOString().slice(0, 10),
      periodEnd: end.toISOString().slice(0, 10),
      calls: sumTimeSeries(series, "CALL_CLICKS"),
      websiteClicks: sumTimeSeries(series, "WEBSITE_CLICKS"),
      directionRequests: sumTimeSeries(series, "BUSINESS_DIRECTION_REQUESTS"),
      searchImpressions:
        sumTimeSeries(series, "BUSINESS_IMPRESSIONS_DESKTOP_SEARCH") +
        sumTimeSeries(series, "BUSINESS_IMPRESSIONS_MOBILE_SEARCH"),
      mapsImpressions:
        sumTimeSeries(series, "BUSINESS_IMPRESSIONS_DESKTOP_MAPS") +
        sumTimeSeries(series, "BUSINESS_IMPRESSIONS_MOBILE_MAPS"),
      source: "gbp_performance_api",
      createdAt: new Date().toISOString(),
    });

    logActivity({
      businessId: business.id,
      actor: "gbp_sync",
      actionType: "kpi_synced",
      summary: `Synced 30-day Google Performance KPIs (${snapshot.calls} calls, ${snapshot.websiteClicks} clicks)`,
      detail: `Directions: ${snapshot.directionRequests} · Search: ${snapshot.searchImpressions} · Maps: ${snapshot.mapsImpressions}`,
    });

    return {
      synced: true,
      snapshot,
      message: "Synced 30-day metrics from Google Business Profile Performance API.",
    };
  } catch (err) {
    return {
      synced: false,
      message:
        err instanceof Error ? err.message : "Performance API request failed.",
    };
  }
}

export async function publishGbpPostToApi(
  businessId: string,
  post: GbpPost
): Promise<{ synced: boolean; detail: string }> {
  const auth = await getValidBusinessAccessToken(businessId);
  const resource = gbpLocationResource(auth.locationName);
  if (!auth.token || !auth.accountName || !resource) {
    return {
      synced: false,
      detail:
        "Marked published locally. Connect Google OAuth with an account + locations/{id} to publish live to Google Posts.",
    };
  }

  try {
    const res = await fetch(
      `https://mybusiness.googleapis.com/v4/${auth.accountName}/${resource}/localPosts`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${auth.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          languageCode: "en-US",
          summary: `${post.title}\n\n${post.body}`.slice(0, 1500),
          topicType:
            post.postType === "offer"
              ? "OFFER"
              : post.postType === "event"
                ? "EVENT"
                : "STANDARD",
          callToAction: post.ctaUrl
            ? {
                actionType: post.ctaType,
                url: post.ctaUrl,
              }
            : undefined,
        }),
        signal: AbortSignal.timeout(12000),
      }
    );

    if (!res.ok) {
      const txt = await res.text();
      return {
        synced: false,
        detail: `Saved locally. Google Posts API returned HTTP ${res.status}: ${txt.slice(0, 140)}`,
      };
    }

    return {
      synced: true,
      detail: `Published live to Google Posts on ${resource}.`,
    };
  } catch (err) {
    return {
      synced: false,
      detail: `Saved locally. Could not reach Google Posts API${err instanceof Error ? `: ${err.message}` : "."}`,
    };
  }
}
