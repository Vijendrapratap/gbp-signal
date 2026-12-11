"use client";

import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";

export function PrintReportActions() {
  return (
    <div className="no-print flex items-center justify-between gap-3 mb-6 pb-4 border-b border-[var(--rule)]">
      <Link
        href="/"
        className="btn-transition inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium text-ink-secondary bg-paper-elevated hover:bg-paper-recessed border border-[var(--rule)] rounded-[4px]"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to the desk
      </Link>

      <button
        type="button"
        onClick={() => window.print()}
        className="btn-transition inline-flex items-center gap-1.5 h-9 px-4 text-xs font-medium text-white bg-[var(--signal)] hover:bg-[var(--signal-hover)] rounded-[4px] cursor-pointer"
      >
        <Printer className="w-3.5 h-3.5" />
        Print / Save PDF Report
      </button>
    </div>
  );
}
