import { NextResponse } from "next/server";
import { getBusinessWorkspace, getIntegrationConfigStatus } from "@/lib/db";
import { buildKeywordResearchBrief } from "@/lib/keyword-research";
import { ensureSeeded } from "@/lib/seed";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  await ensureSeeded();
  const { id } = await params;
  const workspace = getBusinessWorkspace(id);
  if (!workspace) {
    return NextResponse.json({ error: "Business not found" }, { status: 404 });
  }
  const status = getIntegrationConfigStatus();
  const brief = buildKeywordResearchBrief(workspace.business, {
    placesKey: status.googlePlacesConfigured,
    modelConfigured: status.geminiConfigured || status.openaiConfigured,
  });
  return NextResponse.json({ brief });
}
