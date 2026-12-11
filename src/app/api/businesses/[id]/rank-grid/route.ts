import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiSecret } from "@/lib/auth";
import { runGeoGridRankScan } from "@/lib/agents/geo-grid";
import { getBusinessByIdOrSlug, getBusinessWorkspace } from "@/lib/db";

const ScanSchema = z.object({
  keyword: z.string().min(2),
  gridSize: z.number().int().min(3).max(5).default(3),
  radiusKm: z.number().min(1).max(25).default(3),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = requireApiSecret(request);
  if (denied) return denied;

  const { id } = await params;
  const business = getBusinessByIdOrSlug(id);
  if (!business) {
    return NextResponse.json({ error: "Business not found" }, { status: 404 });
  }

  const parsed = ScanSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid scan payload" }, { status: 400 });
  }

  const result = await runGeoGridRankScan(
    business,
    parsed.data.keyword,
    parsed.data.gridSize,
    parsed.data.radiusKm
  );
  if (!result.ok) {
    return NextResponse.json({ error: result.message }, { status: 422 });
  }

  const workspace = getBusinessWorkspace(business.id);
  return NextResponse.json({ ...result, workspace }, { status: 201 });
}
