import { describe, expect, it } from "vitest";
import { decideNextMove, type PendingFixRef } from "../next-move";

function fix(over: Partial<PendingFixRef> & Pick<PendingFixRef, "id">): PendingFixRef {
  return {
    title: "Expand the description",
    estimatedScoreLift: 6,
    priority: "high",
    ...over,
  };
}

const clear = {
  hasAudit: true,
  pendingFixes: [] as PendingFixRef[],
  unansweredReviews: 0,
  unpublishedContent: 0,
  topGap: null,
};

describe("decideNextMove", () => {
  it("asks for an audit when the listing has never been scored", () => {
    const move = decideNextMove({ ...clear, hasAudit: false });
    expect(move.destination).toBe("audit");
    expect(move.action).toBe("Run audit");
    expect(move.fixId).toBeNull();
  });

  it("opens the highest-lift fix ahead of reviews and drafts", () => {
    const move = decideNextMove({
      ...clear,
      pendingFixes: [
        fix({ id: "low", title: "Add attributes", estimatedScoreLift: 2, priority: "low" }),
        fix({ id: "top", title: "Rewrite description", estimatedScoreLift: 8, priority: "medium" }),
      ],
      unansweredReviews: 4,
      unpublishedContent: 2,
      topGap: { title: "Short description", pointsLost: 4, pillar: "relevance" },
    });
    expect(move.destination).toBe("fixes");
    expect(move.fixId).toBe("top");
    expect(move.title).toBe("Rewrite description");
    expect(move.detail).toContain("+8");
    expect(move.detail).toContain("1 more");
  });

  it("breaks a lift tie toward the more severe fix", () => {
    const move = decideNextMove({
      ...clear,
      pendingFixes: [
        fix({ id: "med", priority: "medium", estimatedScoreLift: 4, title: "Hours" }),
        fix({ id: "crit", priority: "critical", estimatedScoreLift: 4, title: "Categories" }),
      ],
    });
    expect(move.fixId).toBe("crit");
  });

  it("says when the open fix is the last one", () => {
    const move = decideNextMove({
      ...clear,
      pendingFixes: [fix({ id: "only", estimatedScoreLift: 3 })],
    });
    expect(move.detail).toContain("last profile change");
  });

  it("answers reviews first when they cost more than the best profile fix", () => {
    const move = decideNextMove({
      ...clear,
      pendingFixes: [fix({ id: "copy", estimatedScoreLift: 8, title: "Rewrite description" })],
      unansweredReviews: 1,
      topGap: { title: "Missing owner replies", pointsLost: 10, pillar: "reputation" },
    });
    expect(move.destination).toBe("reviews");
    expect(move.fixId).toBeNull();
    expect(move.detail).toContain("10 points");
  });

  it("moves to reviews once profile fixes are clear", () => {
    const move = decideNextMove({
      ...clear,
      unansweredReviews: 1,
      unpublishedContent: 3,
      topGap: { title: "Photos", pointsLost: 5, pillar: "engagement" },
    });
    expect(move.destination).toBe("reviews");
    expect(move.title).toBe("Reply to 1 review");
  });

  it("publishes drafts before pointing at gaps the desk cannot apply", () => {
    const move = decideNextMove({
      ...clear,
      unpublishedContent: 2,
      topGap: { title: "Add photos", pointsLost: 6, pillar: "engagement" },
    });
    expect(move.destination).toBe("posts");
    expect(move.title).toBe("Publish 2 waiting drafts");
  });

  it("points at the largest remaining gap when nothing is queued", () => {
    const move = decideNextMove({
      ...clear,
      topGap: { title: "Add listing photos", pointsLost: 1, pillar: "engagement" },
    });
    expect(move.destination).toBe("audit");
    expect(move.title).toBe("Add listing photos");
    expect(move.detail).toContain("1 point");
    expect(move.action).toBe("See the gap");
  });

  it("offers the client report when the audit is clean", () => {
    const move = decideNextMove(clear);
    expect(move.destination).toBe("report");
    expect(move.action).toBe("Open report");
  });
});
