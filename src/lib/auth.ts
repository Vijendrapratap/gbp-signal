import { NextResponse } from "next/server";

/**
 * Optional API bearer/header guard when GBP_API_SECRET is configured.
 * Leaves local single-desk usage frictionless when unset, while allowing
 * deployments to protect mutating endpoints and connector secrets.
 */
export function requireApiSecret(request: Request): NextResponse | null {
  const expected = process.env.GBP_API_SECRET?.trim();
  if (!expected) return null;

  const authHeader = request.headers.get("authorization") || "";
  const bearer = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const headerToken = request.headers.get("x-gbp-secret")?.trim() || "";

  if (bearer !== expected && headerToken !== expected) {
    return NextResponse.json(
      { error: "Unauthorized: valid GBP_API_SECRET required." },
      { status: 401 }
    );
  }
  return null;
}
