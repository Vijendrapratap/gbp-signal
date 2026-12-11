import {
  getAgentFix,
  getBusinessByIdOrSlug,
  getBusinessWorkspace,
  listAgentFixes,
  listReviews,
  replaceAgentFixes,
  saveAuditReport,
  updateAgentFix,
  updateBusiness,
} from "./db";
import { runAuditAgent } from "./agents/audit-agent";
import { generateFixProposals } from "./agents/fix-agent";
import { pushUpdateToGbpApi } from "./agents/gbp-connector";
import type { BusinessProfile, BusinessServiceItem, BusinessWorkspace } from "./types";

export async function runFullAuditAndGenerateFixes(
  businessId: string
): Promise<BusinessWorkspace | null> {
  const business = getBusinessByIdOrSlug(businessId);
  if (!business) return null;

  const reviews = listReviews(business.id);
  const audit = await runAuditAgent({ business, reviews });
  saveAuditReport(audit);
  const schemaAlreadyApplied = listAgentFixes(business.id).some(
    (fix) => fix.fieldName === "schema" && fix.status === "applied"
  );
  const fixes = (await generateFixProposals(business, audit)).filter(
    (fix) => !(fix.fieldName === "schema" && schemaAlreadyApplied)
  );
  replaceAgentFixes(business.id, fixes);

  return getBusinessWorkspace(business.id);
}

function parseJson<T>(raw: string): T | null {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function invalidFix(businessId: string): {
  workspace: BusinessWorkspace | null;
  syncNote: string;
} {
  return {
    workspace: getBusinessWorkspace(businessId),
    syncNote: "Nothing was applied. The proposal is not valid JSON.",
  };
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

  const patch: Partial<BusinessProfile> = {};

  switch (fix.fieldName) {
    case "description":
      patch.description = fix.proposedValue;
      break;
    case "secondaryCategories": {
      const parsed = parseJson<string[]>(fix.proposedValue);
      if (!parsed) return invalidFix(business.id);
      patch.secondaryCategories = parsed;
      break;
    }
    case "services": {
      const parsed = parseJson<BusinessServiceItem[]>(fix.proposedValue);
      if (!parsed) return invalidFix(business.id);
      patch.services = parsed;
      break;
    }
    case "attributes": {
      const parsed = parseJson<string[]>(fix.proposedValue);
      if (!parsed) return invalidFix(business.id);
      patch.attributes = parsed;
      break;
    }
    case "website":
      patch.website = fix.proposedValue;
      break;
    case "hours": {
      const parsed = parseJson<Record<string, string>>(fix.proposedValue);
      if (!parsed) return invalidFix(business.id);
      patch.hours = parsed;
      break;
    }
    case "schema":
      // Technical website snippet — marked applied without mutating GBP profile fields
      break;
    case "qna":
      patch.qnaCount = business.qnaCount + 1;
      break;
  }

  if (Object.keys(patch).length > 0) {
    updateBusiness(business.id, patch);
  }

  updateAgentFix(fix.id, { status: "applied" });

  const syncResult = await pushUpdateToGbpApi({
    placeId: business.placeId,
    locationName: business.gbpLocationName,
    field: fix.fieldName,
    value: fix.proposedValue,
  });

  // Re-run audit so the health score updates immediately!
  const updatedWorkspace = await runFullAuditAndGenerateFixes(business.id);

  return {
    workspace: updatedWorkspace,
    syncNote: syncResult.detail,
  };
}
