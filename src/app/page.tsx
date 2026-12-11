import { Suspense } from "react";
import { connection } from "next/server";
import {
  getBusinessWorkspace,
  getIntegrationConfigStatus,
  listBusinesses,
  listDailyTasks,
  listFleetSummaries,
} from "@/lib/db";
import { ensureSeeded } from "@/lib/seed";
import { GbpWorkbench } from "@/components/workbench/GbpWorkbench";

async function WorkbenchLoader() {
  await connection();
  await ensureSeeded();
  const businesses = listBusinesses();
  const fleet = listFleetSummaries();
  const dailyTasks = listDailyTasks();
  const first = businesses[0];
  const workspace = first ? getBusinessWorkspace(first.id) : null;
  const integrations = getIntegrationConfigStatus();

  if (!workspace) {
    return (
      <div className="p-10 text-center text-sm text-ink-tertiary">
        Unable to initialize workspace.
      </div>
    );
  }

  return (
    <GbpWorkbench
      initialBusinesses={businesses}
      initialFleet={fleet}
      initialDailyTasks={dailyTasks}
      initialWorkspace={workspace}
      initialIntegrations={integrations}
    />
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-paper text-sm font-mono text-ink-tertiary">
          Loading GBP Signal Agent Workbench...
        </div>
      }
    >
      <WorkbenchLoader />
    </Suspense>
  );
}
