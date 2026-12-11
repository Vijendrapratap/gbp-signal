import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiSecret } from "@/lib/auth";
import {
  createPost,
  getBusinessByIdOrSlug,
  getBusinessWorkspace,
  getPostById,
  logActivity,
  updateBusiness,
  updatePost,
} from "@/lib/db";
import { generateGbpPostDraft } from "@/lib/agents/content-agent";
import { publishGbpPostToApi } from "@/lib/agents/gbp-sync";
import { runFullAuditAndGenerateFixes } from "@/lib/workspace-service";

const CreatePostSchema = z.object({
  postType: z.enum(["update", "offer", "event"]).default("update"),
  topic: z.string().optional(),
});

const PatchPostSchema = z.object({
  postId: z.string().min(1),
  status: z.enum(["draft", "scheduled", "published"]),
  title: z.string().optional(),
  body: z.string().optional(),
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

  const parsed = CreatePostSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid post payload" }, { status: 400 });
  }

  const post = await generateGbpPostDraft(
    business,
    parsed.data.postType,
    parsed.data.topic
  );
  createPost(post);
  logActivity({
    businessId: business.id,
    actor: "agent",
    actionType: "post_drafted",
    summary: `Drafted ${post.postType} post: ${post.title}`,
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

  const parsed = PatchPostSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid post update" }, { status: 400 });
  }

  const existing = getPostById(parsed.data.postId);
  if (!existing || existing.businessId !== business.id) {
    return NextResponse.json({ error: "Post not found" }, { status: 404 });
  }

  const wasAlreadyPublished = existing.status === "published";
  const updated = updatePost(parsed.data.postId, {
    status: parsed.data.status,
    title: parsed.data.title,
    body: parsed.data.body,
  });

  if (parsed.data.status === "published" && !wasAlreadyPublished) {
    updateBusiness(business.id, { postsCount: business.postsCount + 1 });
    const gbpPostSync = await publishGbpPostToApi(
      business.id,
      updated ?? existing
    );
    logActivity({
      businessId: business.id,
      actor: gbpPostSync.synced ? "gbp_sync" : "operator",
      actionType: "post_published",
      summary: `Published GBP post: ${updated?.title ?? existing.title}`,
      detail: gbpPostSync.detail,
    });
    const workspace = await runFullAuditAndGenerateFixes(business.id);
    return NextResponse.json({ workspace, syncNote: gbpPostSync.detail });
  }

  const workspace = getBusinessWorkspace(business.id);
  return NextResponse.json({ workspace });
}
