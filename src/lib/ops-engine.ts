import crypto from "node:crypto";
import {
  createPost,
  getBusinessByIdOrSlug,
  listAgentFixes,
  listBusinesses,
  listDailyTasks,
  listPosts,
  listReviews,
  logActivity,
  updateDailyTaskStatus,
  updateReview,
  upsertDailyTask,
} from "./db";
import { generateGbpPostDraft } from "./agents/content-agent";
import { generateReviewReplyDraft } from "./agents/review-agent";
import { applyAllPendingFixes } from "./workspace-service";
import type { DailyTask } from "./types";

export function runDailyOpsScan(businessId?: string): DailyTask[] {
  const targets = businessId
    ? ([getBusinessByIdOrSlug(businessId)].filter(Boolean) as ReturnType<
        typeof listBusinesses
      >)
    : listBusinesses();

  const today = new Date().toISOString().slice(0, 10);
  const sevenDaysAgo = Date.now() - 7 * 86400000;
  const now = new Date().toISOString();

  for (const biz of targets) {
    const reviews = listReviews(biz.id);
    const posts = listPosts(biz.id);
    const fixes = listAgentFixes(biz.id);

    const unanswered = reviews.filter((r) => r.replyStatus !== "published");
    if (unanswered.length > 0) {
      upsertDailyTask({
        id: crypto.randomUUID(),
        businessId: biz.id,
        taskType: "unanswered_reviews",
        title: `Reply to ${unanswered.length} pending ${
          unanswered.length === 1 ? "review" : "reviews"
        }`,
        detail:
          unanswered.some((r) => r.rating <= 3)
            ? "Includes a low-star review requiring 24h service-recovery reply."
            : "Draft and publish keyword-aware replies to maintain engagement SLA.",
        priority: unanswered.some((r) => r.rating <= 3) ? "critical" : "high",
        status: "open",
        dueDate: today,
        createdAt: now,
      });
    }

    const recentPost = posts.some(
      (p) =>
        p.status === "published" &&
        new Date(p.createdAt).getTime() >= sevenDaysAgo
    );
    if (!recentPost) {
      upsertDailyTask({
        id: crypto.randomUUID(),
        businessId: biz.id,
        taskType: "post_freshness",
        title: "Publish weekly Google Post (Update or Offer)",
        detail:
          "No post published in the last 7 days. Draft and publish a local keyword update.",
        priority: "medium",
        status: "open",
        dueDate: today,
        createdAt: now,
      });
    }

    const pendingFixes = fixes.filter((f) => f.status === "pending");
    if (pendingFixes.length > 0) {
      upsertDailyTask({
        id: crypto.randomUUID(),
        businessId: biz.id,
        taskType: "profile_fix",
        title: `Approve & apply ${pendingFixes.length} queued profile fixes`,
        detail: `Top queued fix: ${pendingFixes[0].title}`,
        priority: pendingFixes.some((f) => f.priority === "critical")
          ? "critical"
          : "high",
        status: "open",
        dueDate: today,
        createdAt: now,
      });
    }

    if (biz.photosCount < 15) {
      upsertDailyTask({
        id: crypto.randomUUID(),
        businessId: biz.id,
        taskType: "photo_cadence",
        title: `Upload ${15 - biz.photosCount} more storefront/team photos`,
        detail: `Currently ${biz.photosCount}/15 recommended photos on profile.`,
        priority: "medium",
        status: "open",
        dueDate: today,
        createdAt: now,
      });
    }

    if (!biz.isVerified && !biz.gbpLocationName) {
      upsertDailyTask({
        id: crypto.randomUUID(),
        businessId: biz.id,
        taskType: "verification_pending",
        title: "Connect Google OAuth & confirm GBP verification",
        detail:
          "Listing verification is unconfirmed. Link locations/{id} in Connectors.",
        priority: "critical",
        status: "open",
        dueDate: today,
        createdAt: now,
      });
    }

    logActivity({
      businessId: biz.id,
      actor: "agent",
      actionType: "daily_ops_scan",
      summary: "Ran Daily Ops SLA & freshness scan",
      detail: `Checked reviews (${unanswered.length} open), 7-day post cadence, and ${pendingFixes.length} pending fixes.`,
    });
  }

  return listDailyTasks(businessId);
}

export async function executeOpsTask(taskId: string): Promise<{
  ok: boolean;
  message: string;
  businessId?: string;
}> {
  const all = listDailyTasks();
  const task = all.find((t) => t.id === taskId);
  if (!task) {
    return { ok: false, message: "Task not found." };
  }

  const business = getBusinessByIdOrSlug(task.businessId);
  if (!business) {
    return { ok: false, message: "Business not found." };
  }

  if (task.taskType === "unanswered_reviews") {
    const pending = listReviews(business.id).filter(
      (r) => r.replyStatus !== "published"
    );
    for (const review of pending) {
      const tone = review.rating <= 3 ? "service_recovery" : "warm_local";
      const draft = await generateReviewReplyDraft(business, review, tone);
      updateReview(review.id, {
        draftReplyText: draft.draftReplyText,
        keywordsUsed: draft.keywordsUsed,
        replyTone: draft.replyTone,
        replyStatus: "drafted",
      });
    }
    updateDailyTaskStatus(task.id, "completed");
    logActivity({
      businessId: business.id,
      actor: "agent",
      actionType: "ops_task_executed",
      summary: `Auto-drafted ${pending.length} review replies from Daily Ops`,
    });
    return {
      ok: true,
      businessId: business.id,
      message: `Drafted replies for ${pending.length} pending reviews. Review & publish in Review Replies.`,
    };
  }

  if (task.taskType === "post_freshness") {
    const post = await generateGbpPostDraft(business, "update");
    createPost(post);
    updateDailyTaskStatus(task.id, "completed");
    logActivity({
      businessId: business.id,
      actor: "agent",
      actionType: "ops_task_executed",
      summary: `Auto-drafted weekly GBP post from Daily Ops: ${post.title}`,
    });
    return {
      ok: true,
      businessId: business.id,
      message: `Drafted post "${post.title}" — publish it in Posts & FAQs.`,
    };
  }

  if (task.taskType === "profile_fix") {
    const result = await applyAllPendingFixes(business.id);
    updateDailyTaskStatus(task.id, "completed");
    return {
      ok: true,
      businessId: business.id,
      message: result.syncNote,
    };
  }

  updateDailyTaskStatus(task.id, "completed");
  return {
    ok: true,
    businessId: business.id,
    message: "Marked task completed.",
  };
}
