import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiSecret } from "@/lib/auth";
import { getIntegrationConfigStatus, saveIntegrationSecrets } from "@/lib/db";

const SettingsSchema = z.object({
  geminiApiKey: z.string().optional(),
  openaiApiKey: z.string().optional(),
  googlePlacesApiKey: z.string().optional(),
  gbpAccessToken: z.string().optional(),
  googleClientId: z.string().optional(),
  googleClientSecret: z.string().optional(),
});

export async function GET() {
  return NextResponse.json({ status: getIntegrationConfigStatus() });
}

export async function POST(request: Request) {
  const denied = requireApiSecret(request);
  if (denied) return denied;
  const parsed = SettingsSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid integration settings" }, { status: 400 });
  }
  const status = saveIntegrationSecrets(parsed.data);
  return NextResponse.json({ status });
}
