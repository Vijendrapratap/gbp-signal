"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import type { AuditSeverity, FixStatus } from "@/lib/types";

export function SeverityBadge({ severity }: { severity: AuditSeverity }) {
  const styles: Record<AuditSeverity, string> = {
    critical:
      "bg-[var(--critical-soft)] text-[var(--critical)] border-[rgba(185,28,28,0.22)]",
    high: "bg-[var(--warn-soft)] text-[var(--warn)] border-[rgba(180,83,9,0.22)]",
    medium:
      "bg-[var(--paper-recessed)] text-ink-secondary border-[var(--rule-strong)]",
    low: "bg-[var(--paper-recessed)] text-ink-tertiary border-[var(--rule)]",
  };

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono font-medium uppercase tracking-wider border rounded-[5px] ${styles[severity]}`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          severity === "critical"
            ? "bg-[var(--critical)]"
            : severity === "high"
              ? "bg-[var(--warn)]"
              : "bg-ink-muted"
        }`}
      />
      {severity}
    </span>
  );
}

export function StatusPill({
  status,
}: {
  status: FixStatus | "passed" | "missing" | "partial";
}) {
  const map: Record<string, { label: string; cls: string }> = {
    passed: {
      label: "Verified",
      cls: "bg-[var(--signal-soft)] text-[var(--signal)] border-[rgba(15,107,74,0.22)]",
    },
    applied: {
      label: "Applied",
      cls: "bg-[var(--signal-soft)] text-[var(--signal)] border-[rgba(15,107,74,0.22)]",
    },
    approved: {
      label: "Approved",
      cls: "bg-[var(--signal-soft)] text-[var(--signal)] border-[rgba(15,107,74,0.22)]",
    },
    partial: {
      label: "Partial",
      cls: "bg-[var(--warn-soft)] text-[var(--warn)] border-[rgba(180,83,9,0.22)]",
    },
    missing: {
      label: "Missing",
      cls: "bg-[var(--critical-soft)] text-[var(--critical)] border-[rgba(185,28,28,0.22)]",
    },
    pending: {
      label: "Ready to Apply",
      cls: "bg-[var(--warn-soft)] text-[var(--warn)] border-[rgba(180,83,9,0.22)]",
    },
    dismissed: {
      label: "Dismissed",
      cls: "bg-[var(--paper-recessed)] text-ink-muted border-[var(--rule)]",
    },
  };

  const entry = map[status] ?? map.pending;
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium border rounded-[5px] ${entry.cls}`}
    >
      {entry.label}
    </span>
  );
}

export function CopySnippetButton({
  value,
  label = "Copy",
}: {
  value: string;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard permission errors in headless envs
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="btn-transition inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-medium text-ink-secondary bg-paper-recessed hover:bg-paper-inset border border-[var(--rule)] rounded-[6px] cursor-pointer"
    >
      <span className="relative w-3.5 h-3.5 inline-flex items-center justify-center">
        <Copy
          className={`w-3.5 h-3.5 transition-[opacity,transform,filter] duration-200 ease-[cubic-bezier(0.2,0,0,1)] ${
            copied
              ? "opacity-0 scale-25 blur-[4px]"
              : "opacity-100 scale-100 blur-0"
          }`}
        />
        <Check
          className={`w-3.5 h-3.5 text-[var(--signal)] absolute transition-[opacity,transform,filter] duration-200 ease-[cubic-bezier(0.2,0,0,1)] ${
            copied
              ? "opacity-100 scale-100 blur-0"
              : "opacity-0 scale-25 blur-[4px]"
          }`}
        />
      </span>
      <span className={copied ? "text-[var(--signal)]" : ""}>
        {copied ? "Copied" : label}
      </span>
    </button>
  );
}
