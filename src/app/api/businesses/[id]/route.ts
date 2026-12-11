import { NextResponse } from "next/server";
import { deleteBusiness, getBusinessWorkspace, updateBusiness } from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";
import { runFullAuditAndGenerateFixes } from "@/lib/workspace-service";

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
  return NextResponse.json({ workspace });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = (await request.json()) as Record<string, unknown>;
  const updated = updateBusiness(id, body);
  if (!updated) {
    return NextResponse.json({ error: "Business not found" }, { status: 404 });
  }
  const workspace = await runFullAuditAndGenerateFixes(updated.id);
  return NextResponse.json({ workspace });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const deleted = deleteBusiness(id);
  if (!deleted) {
    return NextResponse.json({ error: "Business not found" }, { status: 404 });
  }
  return NextResponse.json({ deleted: true });
}
