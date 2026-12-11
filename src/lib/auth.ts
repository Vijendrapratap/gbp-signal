import { NextResponse } from "next/server";
import {
  readSessionCookieFromHeader,
  verifySessionToken,
} from "./session";

/**
 * Protects mutating APIs and connector secrets when GBP_API_SECRET or
 * GBP_ADMIN_PASSWORD is configured. Accepts either a bearer/header API secret
 * (for MCP/cron/automation) or a signed browser session cookie.
 */
export function requireApiSecret(request: Request): NextResponse | null {
  const apiSecret = process.env.GBP_API_SECRET?.trim();
  const adminPassword = process.env.GBP_ADMIN_PASSWORD?.trim();
  if (!apiSecret && !adminPassword) return null;

  if (apiSecret) {
    const authHeader = request.headers.get("authorization") || "";
    const bearer = authHeader.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : "";
    const headerToken = request.headers.get("x-gbp-secret")?.trim() || "";
    if (bearer === apiSecret || headerToken === apiSecret) {
      return null;
    }
  }

  const cookieToken = readSessionCookieFromHeader(request.headers.get("cookie"));
  if (verifySessionToken(cookieToken)) {
    return null;
  }

  return NextResponse.json(
    { error: "Unauthorized: sign in or provide GBP_API_SECRET." },
    { status: 401 }
  );
}
