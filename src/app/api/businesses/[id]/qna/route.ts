import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createQna,
  getBusinessByIdOrSlug,
  getBusinessWorkspace,
  updateBusiness,
  updateQna,
} from "@/lib/db";
import { generateSeedQnaItems } from "@/lib/agents/content-agent";
import { runFullAuditAndGenerateFixes } from "@/lib/workspace-service";

const PatchQnaSchema = z.object({
  qnaId: z.string().min(1),
  status: z.enum(["draft", "approved", "published"]),
});

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const business = getBusinessByIdOrSlug(id);
  if (!business) {
    return NextResponse.json({ error: "Business not found" }, { status: 404 });
  }

  const items = await generateSeedQnaItems(business);
  for (const item of items) {
    createQna(item);
  }
  const workspace = getBusinessWorkspace(business.id);
  return NextResponse.json({ workspace }, { status: 201 });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const business = getBusinessByIdOrSlug(id);
  if (!business) {
    return NextResponse.json({ error: "Business not found" }, { status: 404 });
  }

  const parsed = PatchQnaSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid Q&A update" }, { status: 400 });
  }

  updateQna(parsed.data.qnaId, { status: parsed.data.status });

  if (parsed.data.status === "published") {
    updateBusiness(business.id, { qnaCount: business.qnaCount + 1 });
    const workspace = await runFullAuditAndGenerateFixes(business.id);
    return NextResponse.json({ workspace });
  }

  const workspace = getBusinessWorkspace(business.id);
  return NextResponse.json({ workspace });
}
