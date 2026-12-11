import { NextResponse } from "next/server";
import {
  createSessionToken,
  readSessionCookieFromHeader,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "@/lib/session";

export async function GET(request: Request) {
  const passwordEnabled = Boolean(process.env.GBP_ADMIN_PASSWORD?.trim());
  const cookieToken = readSessionCookieFromHeader(request.headers.get("cookie"));
  const session = verifySessionToken(cookieToken);
  return NextResponse.json({
    authRequired: passwordEnabled,
    authenticated: !passwordEnabled || Boolean(session),
  });
}

export async function POST(request: Request) {
  const expected = process.env.GBP_ADMIN_PASSWORD?.trim();
  if (!expected) {
    return NextResponse.json({ authenticated: true, authRequired: false });
  }

  const body = (await request.json().catch(() => ({}))) as {
    password?: string;
  };
  if (body.password !== expected) {
    return NextResponse.json({ error: "Invalid workspace password" }, { status: 401 });
  }

  const token = createSessionToken("agency");
  const response = NextResponse.json({ authenticated: true, authRequired: true });
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 86400,
  });
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ authenticated: false });
  response.cookies.delete(SESSION_COOKIE_NAME);
  return response;
}
