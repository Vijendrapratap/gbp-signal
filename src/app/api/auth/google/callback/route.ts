import { NextResponse } from "next/server";
import { listGbpLocations } from "@/lib/agents/gbp-connector";
import {
  exchangeCodeForTokens,
  verifyOAuthState,
} from "@/lib/agents/gbp-oauth";
import {
  getBusinessByIdOrSlug,
  logActivity,
  saveGbpConnection,
  updateBusiness,
} from "@/lib/db";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");
  const origin = `${url.protocol}//${url.host}`;

  if (oauthError) {
    return NextResponse.redirect(
      `${origin}/?oauth_error=${encodeURIComponent(oauthError)}`
    );
  }

  if (!code || !state) {
    return NextResponse.redirect(`${origin}/?oauth_error=missing_code_or_state`);
  }

  const verified = verifyOAuthState(state);
  if (!verified) {
    return NextResponse.redirect(`${origin}/?oauth_error=invalid_state`);
  }

  const business = getBusinessByIdOrSlug(verified.businessId);
  if (!business) {
    return NextResponse.redirect(`${origin}/?oauth_error=business_not_found`);
  }

  try {
    const redirectUri =
      process.env.GOOGLE_OAUTH_REDIRECT_URI ||
      `${origin}/api/auth/google/callback`;
    const tokens = await exchangeCodeForTokens(code, redirectUri);

    let accountName = "";
    let locationName = business.gbpLocationName || "";
    const locResult = await listGbpLocations(tokens.accessToken);
    if (locResult.ok && locResult.locations.length > 0) {
      const matched =
        locResult.locations.find((l) =>
          l.title.toLowerCase().includes(business.name.toLowerCase().split(" ")[0])
        ) ?? locResult.locations[0];
      accountName = matched.account;
      locationName = matched.name;
    }

    let connectedEmail = "";
    try {
      const userRes = await fetch(
        "https://www.googleapis.com/oauth2/v2/userinfo",
        {
          headers: { Authorization: `Bearer ${tokens.accessToken}` },
          signal: AbortSignal.timeout(8000),
        }
      );
      if (userRes.ok) {
        const u = (await userRes.json()) as { email?: string };
        connectedEmail = u.email || "";
      }
    } catch {
      // Optional userinfo email
    }

    saveGbpConnection({
      businessId: business.id,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresAt: tokens.expiresAt,
      accountName,
      locationName,
      connectedEmail,
    });

    if (locationName) {
      updateBusiness(business.id, { isVerified: true, gbpLocationName: locationName });
    }

    logActivity({
      businessId: business.id,
      actor: "gbp_sync",
      actionType: "oauth_connected",
      summary: `Connected Google OAuth${connectedEmail ? ` (${connectedEmail})` : ""}`,
      detail: locationName
        ? `Bound location ${locationName} with refresh token.`
        : "Authorized OAuth tokens; select location in Connectors.",
    });

    return NextResponse.redirect(
      `${origin}/?oauth_connected=${encodeURIComponent(business.id)}`
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "OAuth exchange failed";
    return NextResponse.redirect(
      `${origin}/?oauth_error=${encodeURIComponent(msg)}`
    );
  }
}
