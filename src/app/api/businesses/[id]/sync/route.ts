import { NextResponse } from "next/server";
import { requireApiSecret } from "@/lib/auth";
import { syncGbpPerformanceMetrics } from "@/lib/agents/gbp-sync";
import { getBusinessWorkspace } from "@/lib/db";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = requireApiSecret(request);
  if (denied) return denied;

  const { id } = await params;
  const result = await syncGbpPerformanceMetrics(id);
  const workspace = getBusinessWorkspace(id);
  if (!workspace) {
    return NextResponse.json({ error: "Business not found" }, { status: 404 });
  }
  return NextResponse.json({ ...result, workspace });
}
