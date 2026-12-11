import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiSecret } from "@/lib/auth";
import {
  createQna,
  getBusinessByIdOrSlug,
  getBusinessWorkspace,
  getQnaById,
  logActivity,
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

  const items = await generateSeedQnaItems(business);
  for (const item of items) {
    createQna(item);
  }
  logActivity({
    businessId: business.id,
    actor: "agent",
    actionType: "faq_generated",
    summary: `Generated ${items.length} Website FAQs for AI-answer readiness`,
  });

  const workspace = getBusinessWorkspace(business.id);
  return NextResponse.json({ workspace }, { status: 201 });
}

export async function PATCH(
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

  const parsed = PatchQnaSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid FAQ update" }, { status: 400 });
  }

  const existing = getQnaById(parsed.data.qnaId);
  if (!existing || existing.businessId !== business.id) {
    return NextResponse.json({ error: "FAQ not found" }, { status: 404 });
  }

  const wasPublished = existing.status === "published";
  updateQna(parsed.data.qnaId, { status: parsed.data.status });

  if (parsed.data.status === "published" && !wasPublished) {
    updateBusiness(business.id, { qnaCount: business.qnaCount + 1 });
    logActivity({
      businessId: business.id,
      actor: "operator",
      actionType: "faq_published",
      summary: `Published Website FAQ: ${existing.question}`,
    });
    const workspace = await runFullAuditAndGenerateFixes(business.id);
    return NextResponse.json({ workspace });
  }

  const workspace = getBusinessWorkspace(business.id);
  return NextResponse.json({ workspace });
}
