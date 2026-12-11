import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { getBusinessWorkspace, getValidApprovalToken } from "@/lib/db";
import { ClientApprovalView } from "@/components/approve/ClientApprovalView";

async function ApprovalLoader({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  await connection();
  const { token } = await params;
  const check = getValidApprovalToken(token);
  if (!check.ok) {
    notFound();
  }
  const record = check.record;
  const workspace = getBusinessWorkspace(record.businessId);
  if (!workspace) {
    notFound();
  }

  return (
    <ClientApprovalView
      token={record.token}
      label={record.label}
      expiresAt={record.expiresAt}
      initialBusiness={workspace.business}
      initialAudit={workspace.latestAudit}
      initialFixes={workspace.fixes}
      initialReviews={workspace.reviews}
      initialPosts={workspace.posts}
    />
  );
}

export default function ApprovePortalPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="max-w-3xl mx-auto px-6 py-12 text-sm text-ink-tertiary">
          Loading client approval portal...
        </div>
      }
    >
      <ApprovalLoader params={params} />
    </Suspense>
  );
}
