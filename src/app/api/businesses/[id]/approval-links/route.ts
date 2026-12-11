import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiSecret } from "@/lib/auth";
import {
  createApprovalToken,
  getBusinessByIdOrSlug,
  logActivity,
} from "@/lib/db";

const CreateLinkSchema = z.object({
  label: z.string().max(80).optional(),
  expiresInDays: z.number().int().min(1).max(60).optional(),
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

  const parsed = CreateLinkSchema.safeParse(await request.json().catch(() => ({})));
  const entry = createApprovalToken({
    businessId: business.id,
    label: parsed.success ? parsed.data.label : undefined,
    expiresInDays: parsed.success ? parsed.data.expiresInDays : 14,
  });

  logActivity({
    businessId: business.id,
    actor: "operator",
    actionType: "approval_link_created",
    summary: `Created client approval portal link (${entry.label})`,
    detail: `Expires ${entry.expiresAt.slice(0, 10)}.`,
  });

  return NextResponse.json(
    {
      token: entry,
      path: `/approve/${entry.token}`,
    },
    { status: 201 }
  );
}
