import {
  getAgentFix,
  getBusinessByIdOrSlug,
  getBusinessWorkspace,
  listAgentFixes,
  listPosts,
  listQna,
  listReviews,
  logActivity,
  replaceAgentFixes,
  saveAuditReport,
  updateAgentFix,
  updateBusiness,
} from "./db";
import { runAuditAgent } from "./agents/audit-agent";
import { generateFixProposals } from "./agents/fix-agent";
import { pushUpdateToGbpApi } from "./agents/gbp-connector";
import type {
  AgentFix,
  BusinessProfile,
  BusinessServiceItem,
  BusinessWorkspace,
} from "./types";

export async function runFullAuditAndGenerateFixes(
  businessId: string
): Promise<BusinessWorkspace | null> {
  const business = getBusinessByIdOrSlug(businessId);
  if (!business) return null;

  const reviews = listReviews(business.id);
  const posts = listPosts(business.id);
  const qna = listQna(business.id);
  const audit = await runAuditAgent({ business, reviews, posts, qna });
  saveAuditReport(audit);

  const schemaAlreadyApplied = listAgentFixes(business.id).some(
    (fix) => fix.fieldName === "schema" && fix.status === "applied"
  );
  const fixes = (await generateFixProposals(business, audit)).filter(
    (fix) => !(fix.fieldName === "schema" && schemaAlreadyApplied)
  );
  replaceAgentFixes(business.id, fixes);

  logActivity({
    businessId: business.id,
    actor: "agent",
    actionType: "audit_run",
    summary: `Completed GBP audit (${audit.overallScore}/100 · Grade ${audit.grade})`,
    detail: `${audit.missingPointsCount} signal gaps detected using ${audit.engineLabel}.`,
  });

  return getBusinessWorkspace(business.id);
}

function parseJson<T>(raw: string): T | null {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function buildPatchForFix(
  business: BusinessProfile,
  fix: AgentFix
): { ok: true; patch: Partial<BusinessProfile> } | { ok: false } {
  const patch: Partial<BusinessProfile> = {};

  switch (fix.fieldName) {
    case "description":
      patch.description = fix.proposedValue;
      return { ok: true, patch };
    case "secondaryCategories": {
      const parsed = parseJson<string[]>(fix.proposedValue);
      if (!parsed) return { ok: false };
      patch.secondaryCategories = parsed;
      return { ok: true, patch };
    }
    case "services": {
      const parsed = parseJson<BusinessServiceItem[]>(fix.proposedValue);
      if (!parsed) return { ok: false };
      patch.services = parsed;
      return { ok: true, patch };
    }
    case "attributes": {
      const parsed = parseJson<string[]>(fix.proposedValue);
      if (!parsed) return { ok: false };
      patch.attributes = parsed;
      return { ok: true, patch };
    }
    case "website":
      patch.website = fix.proposedValue;
      return { ok: true, patch };
    case "hours": {
      const parsed = parseJson<Record<string, string>>(fix.proposedValue);
      if (!parsed) return { ok: false };
      patch.hours = parsed;
      return { ok: true, patch };
    }
    case "schema":
      return { ok: true, patch };
    case "qna":
      patch.qnaCount = business.qnaCount + 1;
      return { ok: true, patch };
  }
}

export async function applyAgentFixToBusiness(
  businessId: string,
  fixId: string
): Promise<{
  workspace: BusinessWorkspace | null;
  syncNote: string;
}> {
  const business = getBusinessByIdOrSlug(businessId);
  const fix = getAgentFix(fixId);
  if (!business || !fix || fix.businessId !== business.id) {
    return { workspace: null, syncNote: "Fix or business not found." };
  }

  const built = buildPatchForFix(business, fix);
  if (!built.ok) {
    return {
      workspace: getBusinessWorkspace(business.id),
      syncNote: "Nothing was applied. The proposal is not valid JSON.",
    };
  }

  if (Object.keys(built.patch).length > 0) {
    updateBusiness(business.id, built.patch);
  }

  updateAgentFix(fix.id, { status: "applied" });

  const syncResult = await pushUpdateToGbpApi({
    businessId: business.id,
    placeId: business.placeId,
    locationName: business.gbpLocationName,
    field: fix.fieldName,
    value: fix.proposedValue,
  });

  logActivity({
    businessId: business.id,
    actor: syncResult.synced ? "gbp_sync" : "operator",
    actionType: "fix_applied",
    summary: `Applied fix: ${fix.title}`,
    detail: syncResult.detail,
  });

  const updatedWorkspace = await runFullAuditAndGenerateFixes(business.id);

  return {
    workspace: updatedWorkspace,
    syncNote: syncResult.detail,
  };
}

export async function applyAllPendingFixes(businessId: string): Promise<{
  workspace: BusinessWorkspace | null;
  appliedCount: number;
  syncedCount: number;
  syncNote: string;
}> {
  const business = getBusinessByIdOrSlug(businessId);
  if (!business) {
    return {
      workspace: null,
      appliedCount: 0,
      syncedCount: 0,
      syncNote: "Business not found.",
    };
  }

  const pendingFixes = listAgentFixes(business.id).filter(
    (f) => f.status === "pending"
  );
  if (pendingFixes.length === 0) {
    return {
      workspace: getBusinessWorkspace(business.id),
      appliedCount: 0,
      syncedCount: 0,
      syncNote: "No pending fixes to apply.",
    };
  }

  let currentBusiness = business;
  let appliedCount = 0;
  let syncedCount = 0;

  for (const fix of pendingFixes) {
    const built = buildPatchForFix(currentBusiness, fix);
    if (!built.ok) continue;

    if (Object.keys(built.patch).length > 0) {
      currentBusiness = updateBusiness(currentBusiness.id, built.patch) ?? currentBusiness;
    }
    updateAgentFix(fix.id, { status: "applied" });
    appliedCount += 1;

    const syncResult = await pushUpdateToGbpApi({
      businessId: currentBusiness.id,
      placeId: currentBusiness.placeId,
      locationName: currentBusiness.gbpLocationName,
      field: fix.fieldName,
      value: fix.proposedValue,
    });
    if (syncResult.synced) syncedCount += 1;

    logActivity({
      businessId: currentBusiness.id,
      actor: syncResult.synced ? "gbp_sync" : "operator",
      actionType: "fix_applied",
      summary: `Batch applied: ${fix.title}`,
      detail: syncResult.detail,
    });
  }

  const updatedWorkspace = await runFullAuditAndGenerateFixes(currentBusiness.id);
  const newScore = updatedWorkspace?.latestAudit?.overallScore ?? 0;
  const syncNote =
    syncedCount > 0
      ? `Applied ${appliedCount} fixes (${syncedCount} synced to Google) — Score is now ${newScore}/100.`
      : `Applied ${appliedCount} fixes on this desk — Score is now ${newScore}/100.`;

  return {
    workspace: updatedWorkspace,
    appliedCount,
    syncedCount,
    syncNote,
  };
}
