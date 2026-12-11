import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { getBusinessWorkspace } from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";
import { PrintReportActions } from "@/components/report/PrintReportActions";

async function ReportContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const { slug } = await params;
  await ensureSeeded();
  const workspace = getBusinessWorkspace(slug);
  if (!workspace || !workspace.latestAudit) {
    notFound();
  }

  const { business, latestAudit, fixes, activities, kpiSnapshots } = workspace;
  const latestKpi = kpiSnapshots?.[0];
  const gaps = latestAudit.issues
    .filter((issue) => issue.status !== "passed")
    .sort((a, b) => b.pointsLost - a.pointsLost);
  const [lead, ...rest] = gaps;
  const ready = fixes.filter(
    (fix) => fix.status === "pending" || fix.status === "approved"
  );
  const applied = fixes.filter((fix) => fix.status === "applied");
  const upcoming = latestAudit.roadmap.filter((step) => !step.completed);

  return (
    <div className="max-w-4xl mx-auto px-6 py-8">
      <PrintReportActions />

      <header className="pb-6 border-b-2 border-ink">
        <div className="text-[11px] font-mono uppercase tracking-widest text-[var(--signal)] font-semibold">
          Google Business Profile Completeness &amp; AI-Readiness Report
        </div>
        <div className="mt-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-[family-name:var(--font-display)] text-3xl font-semibold tracking-tight text-ink text-balance">
              {business.name}
            </h1>
            <p className="text-sm text-ink-secondary mt-1">
              {business.primaryCategory}
              {" · "}
              {[business.address, business.city, business.state].filter(Boolean).join(", ")}
            </p>
          </div>
          <div className="sm:text-right">
            <div className="font-[family-name:var(--font-display)] text-5xl font-semibold tabular-nums leading-none text-ink">
              {latestAudit.overallScore}
              <span className="text-base font-normal text-ink-muted">/100</span>
            </div>
            <div className="mt-2 text-[11px] font-mono text-ink-muted">
              Grade {latestAudit.grade}
              <span className="mx-1.5">·</span>
              {latestAudit.createdAt.slice(0, 10)}
            </div>
          </div>
        </div>
        <p className="mt-5 text-sm leading-relaxed text-ink max-w-2xl text-pretty">
          {latestAudit.executiveSummary}
        </p>
      </header>

      {latestKpi && (
        <section className="py-6 border-b border-[var(--rule)]">
          <h2 className="text-[11px] font-mono uppercase tracking-wider text-ink-tertiary mb-3">
            30-Day Customer Actions ({latestKpi.periodStart} → {latestKpi.periodEnd})
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="ledger-card p-3">
              <div className="text-xs text-ink-tertiary">Calls</div>
              <div className="font-[family-name:var(--font-display)] text-2xl font-bold tabular-nums">
                {latestKpi.calls}
              </div>
            </div>
            <div className="ledger-card p-3">
              <div className="text-xs text-ink-tertiary">Website Clicks</div>
              <div className="font-[family-name:var(--font-display)] text-2xl font-bold tabular-nums">
                {latestKpi.websiteClicks}
              </div>
            </div>
            <div className="ledger-card p-3">
              <div className="text-xs text-ink-tertiary">Directions</div>
              <div className="font-[family-name:var(--font-display)] text-2xl font-bold tabular-nums">
                {latestKpi.directionRequests}
              </div>
            </div>
            <div className="ledger-card p-3">
              <div className="text-xs text-ink-tertiary">Impressions</div>
              <div className="font-[family-name:var(--font-display)] text-2xl font-bold tabular-nums">
                {latestKpi.searchImpressions + latestKpi.mapsImpressions}
              </div>
            </div>
          </div>
        </section>
      )}

      {lead && (
        <section className="py-6 border-b border-[var(--rule)]">
          <h2 className="text-[11px] font-mono uppercase tracking-wider text-ink-tertiary">
            Costing the most visibility
          </h2>
          <div className="mt-3 border-l-2 border-[var(--signal)] pl-4">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="text-lg font-semibold text-ink text-balance">{lead.title}</h3>
              <span className="font-mono text-sm text-[var(--critical)] tabular-nums shrink-0">
                −{lead.pointsLost}
              </span>
            </div>
            <p className="mt-1 text-sm text-ink-secondary">{lead.detail}</p>
            <p className="mt-2 text-sm text-ink">{lead.recommendation}</p>
          </div>
          {rest.length > 0 && (
            <ul className="mt-4 divide-y divide-[var(--rule)]">
              {rest.map((issue, index) => (
                <li key={issue.id} className="py-2.5 flex items-baseline justify-between gap-3">
                  <span className="text-sm text-ink">
                    <span className="font-mono text-xs text-ink-muted tabular-nums mr-2">
                      {String(index + 2).padStart(2, "0")}
                    </span>
                    {issue.title}
                  </span>
                  <span className="font-mono text-xs text-ink-tertiary tabular-nums shrink-0">
                    −{issue.pointsLost}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="py-6 border-b border-[var(--rule)]">
        <h2 className="text-[11px] font-mono uppercase tracking-wider text-ink-tertiary mb-3">
          Score by signal
        </h2>
        <div className="space-y-2.5">
          {latestAudit.pillarScores.map((pillar) => {
            const pct = Math.round((pillar.score / pillar.maxScore) * 100);
            return (
              <div key={pillar.id} className="grid grid-cols-[9.5rem_1fr_3.25rem] items-center gap-3">
                <span className="text-sm text-ink truncate">{pillar.label}</span>
                <span className="block h-1 bg-paper-inset">
                  <span className="block h-full bg-ink" style={{ width: `${pct}%` }} />
                </span>
                <span className="font-mono text-xs tabular-nums text-right text-ink-secondary">
                  {pillar.score}/{pillar.maxScore}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {(ready.length > 0 || applied.length > 0) && (
        <section className="py-6 border-b border-[var(--rule)] space-y-4">
          <h2 className="text-[11px] font-mono uppercase tracking-wider text-ink-tertiary">
            Profile changes
          </h2>
          {ready.length > 0 && (
            <div>
              <h3 className="text-sm font-medium text-ink">Ready to apply</h3>
              <ul className="mt-2 space-y-1.5">
                {ready.map((fix) => (
                  <li key={fix.id} className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="text-ink-secondary">{fix.title}</span>
                    <span className="font-mono text-xs text-[var(--signal)] tabular-nums shrink-0">
                      +{fix.estimatedScoreLift}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {applied.length > 0 && (
            <div>
              <h3 className="text-sm font-medium text-ink">Already applied</h3>
              <ul className="mt-2 space-y-1.5">
                {applied.map((fix) => (
                  <li key={fix.id} className="text-sm text-ink-secondary">
                    {fix.title}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {upcoming.length > 0 && (
        <section className="py-6 border-b border-[var(--rule)] space-y-3">
          <h2 className="text-[11px] font-mono uppercase tracking-wider text-ink-tertiary">
            Next 30 days
          </h2>
          <ol className="space-y-3">
            {upcoming.map((step) => (
              <li key={step.id}>
                <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--signal)]">
                  {step.week}
                </div>
                <div className="text-sm font-medium text-ink">{step.title}</div>
                <p className="text-sm text-ink-secondary">{step.actionDetail}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {(activities ?? []).length > 0 && (
        <section className="py-6 space-y-3">
          <h2 className="text-[11px] font-mono uppercase tracking-wider text-ink-tertiary">
            Proof-of-work activity log
          </h2>
          <ul className="divide-y divide-[var(--rule)]">
            {(activities ?? []).slice(0, 12).map((act) => (
              <li key={act.id} className="py-2 flex items-baseline justify-between gap-3 text-sm">
                <div>
                  <span className="text-ink font-medium">{act.summary}</span>
                  {act.detail && (
                    <span className="text-ink-tertiary text-xs ml-2">· {act.detail}</span>
                  )}
                </div>
                <span className="font-mono text-xs text-ink-muted shrink-0">
                  {act.createdAt.slice(0, 10)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export default function ClientReportPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="max-w-4xl mx-auto px-6 py-12 text-sm text-ink-tertiary">
          Loading client audit report...
        </div>
      }
    >
      <ReportContent params={params} />
    </Suspense>
  );
}
