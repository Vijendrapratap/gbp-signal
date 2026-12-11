import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiSecret } from "@/lib/auth";
import { getBusinessWorkspace, updateAgentFix } from "@/lib/db";
import {
  applyAgentFixToBusiness,
  applyAllPendingFixes,
} from "@/lib/workspace-service";

const PatchFixSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("apply_all"),
  }),
  z.object({
    action: z.enum(["apply", "approve", "dismiss", "edit"]),
    fixId: z.string().min(1),
    proposedValue: z.string().optional(),
  }),
]);

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = requireApiSecret(request);
  if (denied) return denied;

  const { id } = await params;
  const json = await request.json();
  const parsed = PatchFixSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid fix action", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  if (parsed.data.action === "apply_all") {
    const result = await applyAllPendingFixes(id);
    if (!result.workspace) {
      return NextResponse.json({ error: "Business not found" }, { status: 404 });
    }
    return NextResponse.json(result);
  }

  const { fixId, action, proposedValue } = parsed.data;

  if (action === "edit" && proposedValue !== undefined) {
    updateAgentFix(fixId, { proposedValue });
    const workspace = getBusinessWorkspace(id);
    return NextResponse.json({ workspace });
  }

  if (action === "apply") {
    if (proposedValue !== undefined) {
      updateAgentFix(fixId, { proposedValue });
    }
    const result = await applyAgentFixToBusiness(id, fixId);
    if (!result.workspace) {
      return NextResponse.json(
        { error: "Fix or business not found" },
        { status: 404 }
      );
    }
    return NextResponse.json(result);
  }

  const nextStatus = action === "approve" ? "approved" : "dismissed";
  updateAgentFix(fixId, { status: nextStatus });
  const workspace = getBusinessWorkspace(id);
  return NextResponse.json({ workspace });
}
