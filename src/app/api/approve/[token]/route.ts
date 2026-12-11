import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getBusinessWorkspace,
  getPostById,
  getValidApprovalToken,
  logActivity,
  updateBusiness,
  updatePost,
  updateReview,
} from "@/lib/db";
import {
  applyAgentFixToBusiness,
  runFullAuditAndGenerateFixes,
} from "@/lib/workspace-service";

const ApprovalActionSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("fix"),
    itemId: z.string().min(1),
  }),
  z.object({
    kind: z.literal("review"),
    itemId: z.string().min(1),
    replyText: z.string().optional(),
  }),
  z.object({
    kind: z.literal("post"),
    itemId: z.string().min(1),
  }),
]);

function validateToken(token: string) {
  const check = getValidApprovalToken(token);
  if (!check.ok) return check;
  const workspace = getBusinessWorkspace(check.record.businessId);
  if (!workspace) {
    return { ok: false as const, status: 404, error: "Business not found" };
  }
  return { ok: true as const, record: check.record, workspace };
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const check = validateToken(token);
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: check.status });
  }

  return NextResponse.json({
    label: check.record.label,
    expiresAt: check.record.expiresAt,
    business: check.workspace.business,
    audit: check.workspace.latestAudit,
    pendingFixes: check.workspace.fixes.filter((f) => f.status === "pending"),
    pendingReviews: check.workspace.reviews.filter(
      (r) => r.replyStatus !== "published"
    ),
    draftPosts: check.workspace.posts.filter((p) => p.status !== "published"),
  });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const check = validateToken(token);
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: check.status });
  }

  const parsed = ApprovalActionSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid approval action" }, { status: 400 });
  }

  const business = check.workspace.business;

  if (parsed.data.kind === "fix") {
    const res = await applyAgentFixToBusiness(business.id, parsed.data.itemId);
    logActivity({
      businessId: business.id,
      actor: "client",
      actionType: "client_approved_fix",
      summary: "Client approved & applied profile fix via Approval Portal",
    });
    return NextResponse.json({
      message: res.syncNote,
      workspace: res.workspace,
    });
  }

  if (parsed.data.kind === "review") {
    const target = check.workspace.reviews.find(
      (r) => r.id === parsed.data.itemId
    );
    if (!target) {
      return NextResponse.json({ error: "Review not found" }, { status: 404 });
    }
    const text =
      parsed.data.replyText?.trim() || target.draftReplyText || target.replyText;
    if (!text) {
      return NextResponse.json(
        { error: "Draft reply is empty" },
        { status: 400 }
      );
    }
    updateReview(target.id, {
      replyText: text,
      draftReplyText: text,
      replyStatus: "published",
    });
    logActivity({
      businessId: business.id,
      actor: "client",
      actionType: "client_approved_review",
      summary: `Client approved reply to ${target.authorName}'s review`,
    });
    const workspace = await runFullAuditAndGenerateFixes(business.id);
    return NextResponse.json({ message: "Review reply approved.", workspace });
  }

  const post = getPostById(parsed.data.itemId);
  if (!post || post.businessId !== business.id) {
    return NextResponse.json({ error: "Post not found" }, { status: 404 });
  }
  const wasPublished = post.status === "published";
  updatePost(post.id, { status: "published" });
  if (!wasPublished) {
    updateBusiness(business.id, { postsCount: business.postsCount + 1 });
  }
  logActivity({
    businessId: business.id,
    actor: "client",
    actionType: "client_approved_post",
    summary: `Client approved post: ${post.title}`,
  });
  const workspace = await runFullAuditAndGenerateFixes(business.id);
  return NextResponse.json({ message: "Post approved & scheduled.", workspace });
}
