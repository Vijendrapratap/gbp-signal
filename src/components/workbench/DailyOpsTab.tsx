"use client";

import { CheckCircle2, Play, RefreshCw, ShieldAlert, X } from "lucide-react";
import type { DailyTask } from "@/lib/types";
import { SeverityBadge } from "./ui-primitives";

interface DailyOpsTabProps {
  tasks: DailyTask[];
  busyKey: string | null;
  onRunScan: () => Promise<void>;
  onExecuteTask: (taskId: string) => Promise<void>;
  onCompleteTask: (taskId: string) => Promise<void>;
  onDismissTask: (taskId: string) => Promise<void>;
  onSelectBusiness: (businessId: string) => Promise<void>;
}

export function DailyOpsTab({
  tasks,
  busyKey,
  onRunScan,
  onExecuteTask,
  onCompleteTask,
  onDismissTask,
  onSelectBusiness,
}: DailyOpsTabProps) {
  const openTasks = tasks.filter((t) => t.status === "open");
  const doneTasks = tasks.filter((t) => t.status !== "open");

  return (
    <div className="space-y-4 animate-enter">
      <div className="ledger-card px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[var(--signal)]" />
            <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold text-ink">
              Daily Ops Loop — Fleet SLA Queue
            </h2>
          </div>
          <p className="text-xs text-ink-secondary">
            Detects unanswered reviews, 7-day post gaps, pending fixes, and
            photo/verification tasks across all clients. Execute automated
            agent drafts in one click.
          </p>
        </div>

        <button
          type="button"
          disabled={busyKey === "ops_scan"}
          onClick={onRunScan}
          className="btn-transition inline-flex items-center gap-1.5 h-9 px-4 text-xs font-medium text-white bg-[var(--signal)] hover:bg-[var(--signal-hover)] rounded-[6px] cursor-pointer disabled:opacity-50 shrink-0"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${
              busyKey === "ops_scan" ? "animate-spin" : ""
            }`}
          />
          {busyKey === "ops_scan" ? "Scanning Fleet..." : "Run Daily Ops Scan"}
        </button>
      </div>

      {openTasks.length === 0 ? (
        <div className="ledger-card p-8 text-center space-y-2">
          <p className="text-sm text-ink-secondary">
            No open Daily Ops tasks queued yet. Click{" "}
            <strong>Run Daily Ops Scan</strong> to scan every business for SLA
            and freshness gaps.
          </p>
        </div>
      ) : (
        <div className="ledger-card divide-y divide-[var(--rule)] overflow-hidden">
          {openTasks.map((task) => {
            const canAutoExecute =
              task.taskType === "unanswered_reviews" ||
              task.taskType === "post_freshness" ||
              task.taskType === "profile_fix";
            const isBusy = busyKey === `ops_${task.id}`;

            return (
              <div
                key={task.id}
                className="p-4 sm:px-5 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-paper/70"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <SeverityBadge severity={task.priority} />
                    {task.businessName && (
                      <button
                        type="button"
                        onClick={() => onSelectBusiness(task.businessId)}
                        className="text-xs font-mono font-semibold text-[var(--signal)] hover:underline cursor-pointer"
                      >
                        {task.businessName}
                      </button>
                    )}
                    <span className="text-[11px] font-mono text-ink-muted">
                      Due {task.dueDate}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-ink">
                    {task.title}
                  </div>
                  <p className="text-xs text-ink-secondary">{task.detail}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {canAutoExecute && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onExecuteTask(task.id)}
                      className="btn-transition inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium text-white bg-[var(--signal)] hover:bg-[var(--signal-hover)] rounded-[6px] cursor-pointer disabled:opacity-50"
                    >
                      <Play className="w-3 h-3" />
                      {isBusy ? "Running..." : "Execute Agent"}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onCompleteTask(task.id)}
                    className="btn-transition inline-flex items-center gap-1 h-8 px-2.5 text-xs font-medium text-ink-secondary bg-paper-recessed hover:bg-paper-inset border border-[var(--rule)] rounded-[6px] cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-[var(--signal)]" />
                    Done
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onDismissTask(task.id)}
                    className="btn-transition inline-flex items-center gap-1 h-8 px-2 text-xs text-ink-muted hover:text-ink border border-[var(--rule)] rounded-[6px] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {doneTasks.length > 0 && (
        <div className="ledger-recessed p-4 space-y-2">
          <div className="text-[11px] font-mono uppercase tracking-wider text-ink-tertiary">
            Completed / Dismissed ({doneTasks.length})
          </div>
          <div className="space-y-1.5">
            {doneTasks.slice(0, 6).map((task) => (
              <div
                key={task.id}
                className="flex items-center justify-between gap-2 text-xs text-ink-tertiary"
              >
                <span className="truncate">
                  {task.businessName ? `${task.businessName}: ` : ""}
                  {task.title}
                </span>
                <span className="font-mono text-[10px] uppercase">
                  {task.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
