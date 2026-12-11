import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiSecret } from "@/lib/auth";
import {
  getBusinessByIdOrSlug,
  getBusinessWorkspace,
  logActivity,
  saveKpiSnapshot,
} from "@/lib/db";

const ManualKpiSchema = z.object({
  periodStart: z.string().min(8),
  periodEnd: z.string().min(8),
  calls: z.number().int().min(0),
  websiteClicks: z.number().int().min(0),
  directionRequests: z.number().int().min(0),
  searchImpressions: z.number().int().min(0).default(0),
  mapsImpressions: z.number().int().min(0).default(0),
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

  const parsed = ManualKpiSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid KPI metrics" }, { status: 400 });
  }

  const snapshot = saveKpiSnapshot({
    id: crypto.randomUUID(),
    businessId: business.id,
    ...parsed.data,
    source: "manual",
    createdAt: new Date().toISOString(),
  });

  logActivity({
    businessId: business.id,
    actor: "operator",
    actionType: "kpi_logged",
    summary: `Recorded monthly KPI snapshot (${snapshot.calls} calls, ${snapshot.websiteClicks} clicks)`,
    detail: `${snapshot.periodStart} to ${snapshot.periodEnd}`,
  });

  const workspace = getBusinessWorkspace(business.id);
  return NextResponse.json({ snapshot, workspace }, { status: 201 });
}
