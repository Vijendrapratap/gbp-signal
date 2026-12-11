import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiSecret } from "@/lib/auth";
import { createBusiness, listBusinesses, listFleetSummaries } from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";
import { runFullAuditAndGenerateFixes } from "@/lib/workspace-service";

const CreateBusinessSchema = z.object({
  name: z.string().min(2).max(120),
  primaryCategory: z.string().min(2).max(80),
  secondaryCategories: z.array(z.string()).default([]),
  address: z.string().default(""),
  city: z.string().default(""),
  state: z.string().default(""),
  postalCode: z.string().default(""),
  country: z.string().default("US"),
  serviceArea: z.string().default(""),
  phone: z.string().default(""),
  website: z.string().default(""),
  description: z.string().default(""),
  hours: z.record(z.string(), z.string()).default({}),
  attributes: z.array(z.string()).default([]),
  services: z
    .array(
      z.object({
        name: z.string(),
        description: z.string().optional(),
        price: z.string().optional(),
      })
    )
    .default([]),
  targetKeywords: z.array(z.string()).default([]),
  photosCount: z.number().int().min(0).default(0),
  postsCount: z.number().int().min(0).default(0),
  qnaCount: z.number().int().min(0).default(0),
  averageRating: z.number().min(0).max(5).default(0),
  reviewCount: z.number().int().min(0).default(0),
  isVerified: z.boolean().default(false),
  mapsUrl: z.string().default(""),
  placeId: z.string().default(""),
  gbpLocationName: z.string().default(""),
  gbpConnected: z.boolean().default(false),
});

export async function GET() {
  await ensureSeeded();
  const businesses = listBusinesses();
  const fleet = listFleetSummaries();
  return NextResponse.json({ businesses, fleet });
}

export async function POST(request: Request) {
  const denied = requireApiSecret(request);
  if (denied) return denied;
  try {
    const body = await request.json();
    const parsed = CreateBusinessSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid business payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const created = createBusiness(parsed.data);
    const workspace = await runFullAuditAndGenerateFixes(created.id);
    return NextResponse.json({ workspace }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create business" },
      { status: 500 }
    );
  }
}
