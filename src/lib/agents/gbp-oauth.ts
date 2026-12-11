import crypto from "node:crypto";
import {
  getRawGbpConnection,
  getRawSecrets,
  saveGbpConnection,
} from "../db";

const GBP_SCOPES = [
  "https://www.googleapis.com/auth/business.manage",
  "https://www.googleapis.com/auth/userinfo.email",
].join(" ");

function signState(payload: string): string {
  const secret =
    process.env.GBP_ENCRYPTION_KEY ||
    process.env.GBP_API_SECRET ||
    "gbp-signal-oauth-state-key";
  return crypto.createHmac("sha256", secret).update(payload).digest("base64url");
}

export function createOAuthState(businessId: string): string {
  const nonce = crypto.randomBytes(8).toString("hex");
  const raw = `${businessId}.${nonce}`;
  return `${raw}.${signState(raw)}`;
}

export function verifyOAuthState(state: string): { businessId: string } | null {
  const parts = state.split(".");
  if (parts.length !== 3) return null;
  const [businessId, nonce, sig] = parts;
  if (!businessId || !nonce || !sig) return null;
  const expected = signState(`${businessId}.${nonce}`);
  if (
    Buffer.byteLength(sig) !== Buffer.byteLength(expected) ||
    !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))
  ) {
    return null;
  }
  return { businessId };
}

export function buildGoogleOAuthUrl(
  businessId: string,
  redirectUri: string
): { ok: true; url: string } | { ok: false; message: string } {
  const { googleClientId, googleClientSecret } = getRawSecrets();
  if (!googleClientId || !googleClientSecret) {
    return {
      ok: false,
      message:
        "Google OAuth Client ID and Secret are not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in Connectors or .env.local.",
    };
  }

  const params = new URLSearchParams({
    client_id: googleClientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: GBP_SCOPES,
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state: createOAuthState(businessId),
  });

  return {
    ok: true,
    url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
  };
}

export async function exchangeCodeForTokens(
  code: string,
  redirectUri: string
): Promise<{
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
}> {
  const { googleClientId, googleClientSecret } = getRawSecrets();
  if (!googleClientId || !googleClientSecret) {
    throw new Error("Google OAuth Client credentials are missing.");
  }

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: googleClientId,
      client_secret: googleClientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
    signal: AbortSignal.timeout(12000),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Google token exchange failed (${res.status}): ${body.slice(0, 180)}`);
  }

  const data = (await res.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in?: number;
  };
  const expiresAt = new Date(
    Date.now() + Math.max(60, (data.expires_in ?? 3600) - 60) * 1000
  ).toISOString();

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token || "",
    expiresAt,
  };
}

export async function refreshBusinessAccessToken(
  businessId: string,
  refreshToken: string
): Promise<string | null> {
  const { googleClientId, googleClientSecret } = getRawSecrets();
  if (!googleClientId || !googleClientSecret || !refreshToken) return null;

  try {
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: googleClientId,
        client_secret: googleClientSecret,
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      }),
      signal: AbortSignal.timeout(12000),
    });

    if (!res.ok) return null;
    const data = (await res.json()) as {
      access_token?: string;
      expires_in?: number;
    };
    if (!data.access_token) return null;

    const expiresAt = new Date(
      Date.now() + Math.max(60, (data.expires_in ?? 3600) - 60) * 1000
    ).toISOString();
    saveGbpConnection({
      businessId,
      accessToken: data.access_token,
      expiresAt,
    });
    return data.access_token;
  } catch {
    return null;
  }
}

export async function getValidBusinessAccessToken(businessId?: string): Promise<{
  token: string;
  source: "client_oauth" | "global_token" | "none";
  locationName: string;
  accountName: string;
}> {
  if (businessId) {
    const conn = getRawGbpConnection(businessId);
    if (conn) {
      const isExpired =
        conn.expiresAt && new Date(conn.expiresAt).getTime() <= Date.now();
      if (!isExpired && conn.accessToken) {
        return {
          token: conn.accessToken,
          source: "client_oauth",
          locationName: conn.locationName,
          accountName: conn.accountName,
        };
      }
      if (conn.refreshToken) {
        const refreshed = await refreshBusinessAccessToken(
          businessId,
          conn.refreshToken
        );
        if (refreshed) {
          return {
            token: refreshed,
            source: "client_oauth",
            locationName: conn.locationName,
            accountName: conn.accountName,
          };
        }
      }
    }
  }

  const { gbpAccessToken } = getRawSecrets();
  if (gbpAccessToken) {
    return {
      token: gbpAccessToken,
      source: "global_token",
      locationName: "",
      accountName: "",
    };
  }

  return { token: "", source: "none", locationName: "", accountName: "" };
}
