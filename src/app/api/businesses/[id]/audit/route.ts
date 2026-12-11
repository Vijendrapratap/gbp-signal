import { NextResponse } from "next/server";
import { runFullAuditAndGenerateFixes } from "@/lib/workspace-service";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const workspace = await runFullAuditAndGenerateFixes(id);
  if (!workspace) {
    return NextResponse.json({ error: "Business not found" }, { status: 404 });
  }
  return NextResponse.json({ workspace });
}
