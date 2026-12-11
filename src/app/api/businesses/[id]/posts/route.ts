import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createPost,
  getBusinessByIdOrSlug,
  getBusinessWorkspace,
  updateBusiness,
  updatePost,
} from "@/lib/db";
import { generateGbpPostDraft } from "@/lib/agents/content-agent";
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

  const parsed = PatchPostSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid post update" }, { status: 400 });
  }

  updatePost(parsed.data.postId, {
    status: parsed.data.status,
    title: parsed.data.title,
    body: parsed.data.body,
  });

  if (parsed.data.status === "published") {
    updateBusiness(business.id, { postsCount: business.postsCount + 1 });
    const workspace = await runFullAuditAndGenerateFixes(business.id);
    return NextResponse.json({ workspace });
  }

  const workspace = getBusinessWorkspace(business.id);
  return NextResponse.json({ workspace });
}
