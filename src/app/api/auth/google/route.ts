import { NextResponse } from "next/server";
import { buildGoogleOAuthUrl } from "@/lib/agents/gbp-oauth";
import { getBusinessByIdOrSlug } from "@/lib/db";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const businessId = url.searchParams.get("businessId")?.trim();
  if (!businessId) {
    return NextResponse.json({ error: "businessId is required" }, { status: 400 });
  }

  const business = getBusinessByIdOrSlug(businessId);
  if (!business) {
    return NextResponse.json({ error: "Business not found" }, { status: 404 });
  }

  const origin = `${url.protocol}//${url.host}`;
  const redirectUri =
    process.env.GOOGLE_OAUTH_REDIRECT_URI || `${origin}/api/auth/google/callback`;

  const result = buildGoogleOAuthUrl(business.id, redirectUri);
  if (!result.ok) {
    return NextResponse.json({ error: result.message }, { status: 422 });
  }

  if (url.searchParams.get("redirect") === "1") {
    return NextResponse.redirect(result.url);
  }
  return NextResponse.json({ url: result.url, redirectUri });
}
