"use client";

import { useState } from "react";
import { Check, Code2, Layers, Pencil, Sparkles, X } from "lucide-react";
import type { AgentFix } from "@/lib/types";
import {
  CopySnippetButton,
  SeverityBadge,
  StatusPill,
} from "./ui-primitives";

interface FixWorkbenchTabProps {
  fixes: AgentFix[];
  busyId: string | null;
  onApplyFix: (fixId: string, editedValue?: string) => Promise<void>;
  onApplyAllPending: () => Promise<void>;
  onDismissFix: (fixId: string) => Promise<void>;
}

function tryParseJson<T>(raw: string): T | null {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function VisualFixValue({
  fieldName,
  value,
  isProposed,
}: {
  fieldName: AgentFix["fieldName"];
  value: string;
  isProposed?: boolean;
}) {
  if (fieldName === "secondaryCategories" || fieldName === "attributes") {
    const items = tryParseJson<string[]>(value);
    if (Array.isArray(items) && items.length > 0) {
      return (
        <div className="flex flex-wrap gap-1.5">
          {items.map((item) => (
            <span
              key={item}
              className={`inline-flex items-center px-2.5 py-1 text-xs font-medium rounded-[5px] border ${
                isProposed
                  ? "bg-[var(--signal-soft)] text-[var(--signal)] border-[rgba(15,107,74,0.24)]"
                  : "bg-paper-elevated text-ink-secondary border-[var(--rule)]"
              }`}
            >
              {isProposed ? `+ ${item}` : item}
            </span>
          ))}
        </div>
      );
    }
  }

  if (fieldName === "services") {
    const items =
      tryParseJson<Array<{ name: string; description?: string; price?: string }>>(
        value
      );
    if (Array.isArray(items) && items.length > 0) {
      return (
        <div className="space-y-2">
          {items.map((svc) => (
            <div
              key={svc.name}
              className="p-2.5 rounded-[6px] bg-paper border border-[var(--rule)] space-y-0.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-ink">
                  {svc.name}
                </span>
                {svc.price && (
                  <span className="text-[11px] font-mono text-[var(--signal)]">
                    {svc.price}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-ink-secondary leading-relaxed">
                {svc.description || "Missing SEO service description"}
              </p>
            </div>
          ))}
        </div>
      );
    }
  }

  if (fieldName === "hours") {
    const hours = tryParseJson<Record<string, string>>(value);
    if (hours && Object.keys(hours).length > 0) {
      return (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {Object.entries(hours).map(([day, span]) => (
            <div
              key={day}
              className="px-2 py-1.5 rounded-[5px] bg-paper border border-[var(--rule)] text-[11px]"
            >
              <span className="font-mono font-semibold text-ink">{day}:</span>{" "}
              <span className="font-mono text-ink-secondary">{span}</span>
            </div>
          ))}
        </div>
      );
    }
  }

  if (fieldName === "description") {
    const len = value.startsWith("(Empty") ? 0 : value.length;
    const pct = Math.min(100, Math.round((len / 750) * 100));
    return (
      <div className="space-y-2">
        <p className="text-xs sm:text-sm text-ink leading-relaxed whitespace-pre-wrap">
          {value}
        </p>
        <div className="flex items-center gap-2 pt-1">
          <div className="flex-1 h-1.5 bg-paper-inset rounded-full overflow-hidden">
            <div
              className={`h-full ${
                len >= 450 ? "bg-[var(--signal)]" : "bg-[var(--warn)]"
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className="text-[11px] font-mono text-ink-muted tabular-nums">
            {len}/750 chars
          </span>
        </div>
      </div>
    );
  }

  return (
    <pre className="text-xs font-mono text-ink-secondary whitespace-pre-wrap break-words leading-relaxed">
      {value}
    </pre>
  );
}

export function FixWorkbenchTab({
  fixes,
  busyId,
  onApplyFix,
  onApplyAllPending,
  onDismissFix,
}: FixWorkbenchTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftValue, setDraftValue] = useState("");
  const [rawModeIds, setRawModeIds] = useState<Set<string>>(() => new Set());

  const pendingFixes = fixes.filter((f) => f.status === "pending");
  const totalLift = pendingFixes.reduce(
    (sum, f) => sum + f.estimatedScoreLift,
    0
  );

  function toggleRaw(id: string) {
    setRawModeIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="space-y-4 animate-enter">
      {/* Impact Simulator & Batch Apply Strip */}
      <div className="ledger-card px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[var(--signal)]" />
            <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold text-ink">
              Agent Fix Workbench
            </h2>
            {pendingFixes.length > 0 && (
              <span className="text-[11px] font-mono px-2 py-0.5 bg-[var(--signal-soft)] text-[var(--signal)] rounded-[5px] font-medium">
                +{totalLift} pts recoverable
              </span>
            )}
          </div>
          <p className="text-xs text-ink-secondary">
            Compare current listing fields against agent-crafted optimizations.
            Apply individually or batch-apply all pending improvements.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="text-xs font-mono text-ink-tertiary tabular-nums">
            {pendingFixes.length} pending ·{" "}
            {fixes.filter((f) => f.status === "applied").length} applied
          </span>
          {pendingFixes.length > 0 && (
            <button
              type="button"
              disabled={busyId === "apply_all"}
              onClick={onApplyAllPending}
              className="btn-transition inline-flex items-center gap-1.5 h-9 px-4 text-xs font-medium text-white bg-[var(--signal)] hover:bg-[var(--signal-hover)] rounded-[6px] cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {busyId === "apply_all"
                ? "Applying All..."
                : `Apply All (${pendingFixes.length})`}
            </button>
          )}
        </div>
      </div>

      {fixes.length === 0 ? (
        <div className="ledger-card p-10 text-center text-sm text-ink-tertiary">
          All profile optimization fixes are complete. Re-run an audit anytime to
          check for new opportunities.
        </div>
      ) : (
        <div className="space-y-4">
          {fixes.map((fix) => {
            const isEditing = editingId === fix.id;
            const isBusy = busyId === fix.id || busyId === "apply_all";
            const isApplied = fix.status === "applied";
            const showRaw = rawModeIds.has(fix.id);

            return (
              <article key={fix.id} className="ledger-card overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[var(--rule)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-paper">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <SeverityBadge severity={fix.priority} />
                      <StatusPill status={fix.status} />
                      <span className="text-[11px] font-mono text-ink-muted">
                        {fix.agentName}
                      </span>
                      <span className="text-[11px] font-mono text-[var(--signal)] font-medium">
                        +{fix.estimatedScoreLift} pts est.
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-ink">
                      {fix.title}
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleRaw(fix.id)}
                      className="btn-transition inline-flex items-center gap-1 h-8 px-2.5 text-xs font-mono text-ink-tertiary hover:text-ink bg-paper-recessed border border-[var(--rule)] rounded-[6px] cursor-pointer"
                    >
                      <Code2 className="w-3.5 h-3.5" />
                      {showRaw ? "Visual" : "Raw"}
                    </button>
                    <CopySnippetButton value={fix.proposedValue} label="Copy" />
                    {!isApplied && fix.status !== "dismissed" && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            if (isEditing) {
                              setEditingId(null);
                            } else {
                              setEditingId(fix.id);
                              setDraftValue(fix.proposedValue);
                            }
                          }}
                          className="btn-transition inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-medium text-ink-secondary bg-paper-recessed hover:bg-paper-inset border border-[var(--rule)] rounded-[6px] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          {isEditing ? "Cancel" : "Edit"}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onDismissFix(fix.id)}
                          className="btn-transition inline-flex items-center gap-1 h-8 px-2.5 text-xs font-medium text-ink-tertiary hover:text-ink bg-paper border border-[var(--rule)] rounded-[6px] cursor-pointer disabled:opacity-50"
                        >
                          <X className="w-3.5 h-3.5" />
                          Dismiss
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            await onApplyFix(
                              fix.id,
                              isEditing ? draftValue : undefined
                            );
                            setEditingId(null);
                          }}
                          className="btn-transition inline-flex items-center gap-1.5 h-8 px-3.5 text-xs font-medium text-white bg-[var(--signal)] hover:bg-[var(--signal-hover)] rounded-[6px] cursor-pointer disabled:opacity-50"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          {isBusy ? "Applying..." : "Approve & Apply"}
                        </button>
                      </>
                    )}
                    {isApplied && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--signal)] px-2">
                        <Check className="w-4 h-4" />
                        Applied
                      </span>
                    )}
                  </div>
                </div>

                {/* Diff Columns */}
                <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[var(--rule)]">
                  <div className="p-4 bg-paper-recessed/50">
                    <div className="text-[11px] font-mono uppercase tracking-wider text-ink-muted mb-2.5">
                      Current Profile
                    </div>
                    {showRaw ? (
                      <pre className="text-xs font-mono text-ink-secondary whitespace-pre-wrap break-words leading-relaxed">
                        {fix.currentValue}
                      </pre>
                    ) : (
                      <VisualFixValue
                        fieldName={fix.fieldName}
                        value={fix.currentValue}
                      />
                    )}
                  </div>

                  <div className="p-4 bg-paper-elevated">
                    <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--signal)] mb-2.5">
                      Agent-Optimized Proposal
                    </div>
                    {isEditing ? (
                      <textarea
                        value={draftValue}
                        onChange={(e) => setDraftValue(e.target.value)}
                        rows={7}
                        className="w-full p-2.5 text-xs font-mono bg-paper-recessed border border-[var(--rule-strong)] rounded-[6px] text-ink focus:outline-none focus:border-[var(--signal)]"
                      />
                    ) : showRaw ? (
                      <pre className="text-xs font-mono text-ink whitespace-pre-wrap break-words leading-relaxed">
                        {fix.proposedValue}
                      </pre>
                    ) : (
                      <VisualFixValue
                        fieldName={fix.fieldName}
                        value={fix.proposedValue}
                        isProposed
                      />
                    )}
                  </div>
                </div>

                <div className="px-5 py-2.5 border-t border-[var(--rule)] bg-paper text-xs text-ink-tertiary">
                  <strong className="font-medium text-ink-secondary">
                    Why this works:
                  </strong>{" "}
                  {fix.rationale}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
