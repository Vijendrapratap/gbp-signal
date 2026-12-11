import type { AuditPillarId, AuditSeverity } from "@/lib/types";

export type DeskDestination = "audit" | "fixes" | "reviews" | "posts" | "report";

export interface PendingFixRef {
  id: string;
  title: string;
  estimatedScoreLift: number;
  priority: AuditSeverity;
}

export interface NextMoveInput {
  hasAudit: boolean;
  pendingFixes: PendingFixRef[];
  unansweredReviews: number;
  unpublishedContent: number;
  topGap: { title: string; pointsLost: number; pillar: AuditPillarId } | null;
}

export interface NextMove {
  destination: DeskDestination;
  eyebrow: string;
  title: string;
  detail: string;
  action: string;
  fixId: string | null;
}

const PRIORITY_RANK: Record<AuditSeverity, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

/** Highest score lift first. Equal lift breaks toward the more severe fix. */
export function comparePendingFixes(a: PendingFixRef, b: PendingFixRef): number {
  const lift = b.estimatedScoreLift - a.estimatedScoreLift;
  if (lift !== 0) return lift;
  return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
}

function queueDetail(lift: number, queued: number): string {
  const points = `About +${lift} points.`;
  if (queued <= 1) return `${points} This is the last profile change waiting.`;
  const rest = queued - 1;
  const more = rest === 1 ? "1 more fix is queued after this." : `${rest} more fixes are queued after this.`;
  return `${points} ${more}`;
}

/**
 * The desk has one next step.
 * Prepared profile fixes come first because they move the score now.
 * Reviews are next because they age. Drafts already written come before
 * gaps the product cannot apply. A clean audit is ready to send.
 */
export function decideNextMove(input: NextMoveInput): NextMove {
  if (!input.hasAudit) {
    return {
      destination: "audit",
      eyebrow: "Start",
      title: "Score this listing",
      detail: "The audit shows which Maps signals are missing before you change the profile.",
      action: "Run audit",
      fixId: null,
    };
  }

  const pending = [...input.pendingFixes].sort(comparePendingFixes);
  const topFix = pending[0];
  const reviewOutranksFix =
    input.unansweredReviews > 0 &&
    input.topGap?.pillar === "reputation" &&
    input.topGap.pointsLost > (topFix?.estimatedScoreLift ?? 0);

  if (reviewOutranksFix) {
    const count = input.unansweredReviews;
    return {
      destination: "reviews",
      eyebrow: "Next",
      title: count === 1 ? "Reply to 1 review" : `Reply to ${count} reviews`,
      detail: `Unanswered reviews are the largest open gap, at ${input.topGap?.pointsLost} points.`,
      action: "Write replies",
      fixId: null,
    };
  }

  if (topFix) {
    return {
      destination: "fixes",
      eyebrow: "Next",
      title: topFix.title,
      detail: queueDetail(topFix.estimatedScoreLift, pending.length),
      action: "Review fix",
      fixId: topFix.id,
    };
  }

  if (input.unansweredReviews > 0) {
    const count = input.unansweredReviews;
    return {
      destination: "reviews",
      eyebrow: "Next",
      title: count === 1 ? "Reply to 1 review" : `Reply to ${count} reviews`,
      detail: "Profile fixes are done. Unanswered reviews are the reputation signal still open.",
      action: "Write replies",
      fixId: null,
    };
  }

  if (input.unpublishedContent > 0) {
    const count = input.unpublishedContent;
    return {
      destination: "posts",
      eyebrow: "Next",
      title: count === 1 ? "Publish 1 waiting draft" : `Publish ${count} waiting drafts`,
      detail: "Posts and answers only count toward the score once they are published.",
      action: "Open drafts",
      fixId: null,
    };
  }

  if (input.topGap) {
    const points = input.topGap.pointsLost;
    return {
      destination: "audit",
      eyebrow: "Still open",
      title: input.topGap.title,
      detail: `This still costs ${points} ${points === 1 ? "point" : "points"}, and it is not a one-click profile change.`,
      action: "See the gap",
      fixId: null,
    };
  }

  return {
    destination: "report",
    eyebrow: "Deliver",
    title: "Send the client report",
    detail: "The scored checks are clear. The report is what the client should see.",
    action: "Open report",
    fixId: null,
  };
}
