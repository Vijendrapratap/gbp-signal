import crypto from "node:crypto";

export const SESSION_COOKIE_NAME = "gbp_session";

function sessionSecret(): string {
  return (
    process.env.GBP_ENCRYPTION_KEY ||
    process.env.GBP_API_SECRET ||
    process.env.GBP_ADMIN_PASSWORD ||
    "gbp-signal-session-key"
  );
}

export function createSessionToken(role: "agency" = "agency"): string {
  const payload = Buffer.from(
    JSON.stringify({
      role,
      exp: Date.now() + 7 * 86400000,
    })
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", sessionSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySessionToken(
  token: string | undefined
): { role: string } | null {
  if (!token) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;

  const expected = crypto
    .createHmac("sha256", sessionSecret())
    .update(payload)
    .digest("base64url");
  if (
    Buffer.byteLength(sig) !== Buffer.byteLength(expected) ||
    !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as { role?: string; exp?: number };
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return { role: parsed.role || "agency" };
  } catch {
    return null;
  }
}

export function readSessionCookieFromHeader(cookieHeader: string | null): string | undefined {
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === SESSION_COOKIE_NAME) {
      return decodeURIComponent(rest.join("="));
    }
  }
  return undefined;
}
