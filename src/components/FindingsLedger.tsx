"use client";

import { useState } from "react";
import { Finding, FindingCategory, Severity } from "@/lib/types";
import { CheckCircle2, ChevronDown, ChevronRight } from "lucide-react";

const CATEGORY_TABS: { id: "all" | FindingCategory; label: string }[] = [
  { id: "all", label: "All" },
  { id: "dpdp-compliance", label: "DPDP Act 2023" },
  { id: "cost-egress", label: "INR Cost" },
  { id: "india-latency", label: "Latency" },
  { id: "security-reliability", label: "Security" },
];

const SEVERITY_DOT: Record<Severity, string> = {
  critical: "bg-[#ef4444]",
  high: "bg-[#f59e0b]",
  medium: "bg-[#a1a1aa]",
  low: "bg-[#52525b]",
};

export function FindingsLedger({ findings }: { findings: Finding[] }) {
  const [activeCategory, setActiveCategory] = useState<"all" | FindingCategory>("all");
  const [expandedId, setExpandedId] = useState<string | null>(findings[0]?.id ?? null);

  const filtered =
    activeCategory === "all"
      ? findings
      : findings.filter((f) => f.category === activeCategory);

  return (
    <div className="overflow-hidden rounded-lg border border-[#27272a] bg-[#111113]">
      {/* Header + Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#27272a] px-4 py-3">
        <div className="flex items-center gap-2">
          <h2 className="text-[13px] font-semibold text-[#fafafa]">Findings Ledger</h2>
          <span className="rounded bg-[#18181b] px-1.5 py-0.5 font-mono text-[11px] text-[#a1a1aa] tabular-nums">
            {filtered.length}
          </span>
        </div>

        <div className="flex flex-wrap gap-1">
          {CATEGORY_TABS.map((tab) => {
            const count =
              tab.id === "all"
                ? findings.length
                : findings.filter((f) => f.category === tab.id).length;
            const active = activeCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveCategory(tab.id)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  active
                    ? "bg-[#27272a] text-[#fafafa]"
                    : "text-[#a1a1aa] hover:bg-[#18181b] hover:text-[#fafafa]"
                }`}
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="flex items-center justify-center gap-2 py-10 text-xs text-[#10b981]">
          <CheckCircle2 className="h-4 w-4" />
          No violations found in this category.
        </div>
      ) : (
        <div className="divide-y divide-[#27272a]">
          {filtered.map((f) => {
            const isOpen = expandedId === f.id;
            return (
              <div key={f.id} className="bg-[#111113]">
                <button
                  type="button"
                  onClick={() => setExpandedId(isOpen ? null : f.id)}
                  className="flex w-full items-center gap-2.5 px-4 py-3 text-left transition-colors hover:bg-[#18181b]"
                >
                  <span
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                      SEVERITY_DOT[f.severity]
                    }`}
                  />
                  <span className="shrink-0 font-mono text-[11px] text-[#a1a1aa]">
                    {f.ruleId}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-xs font-medium text-[#fafafa]">
                    {f.title}
                  </span>
                  {f.monthlyInrImpact > 0 && (
                    <span className="hidden shrink-0 font-mono text-[11px] text-[#10b981] tabular-nums sm:inline">
                      +₹{f.monthlyInrImpact.toLocaleString("en-IN")}/mo
                    </span>
                  )}
                  <span className="shrink-0 rounded border border-[#27272a] bg-[#09090b] px-1.5 py-0.5 font-mono text-[11px] text-[#a1a1aa]">
                    {f.file}:{f.line}
                  </span>
                  {isOpen ? (
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#71717a]" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#71717a]" />
                  )}
                </button>

                {isOpen && (
                  <div className="border-t border-[#27272a] bg-[#09090b]/60 px-4 py-3 space-y-2.5">
                    {f.dpdpClause && (
                      <div className="inline-block rounded border border-[#ef4444]/25 bg-[#ef4444]/10 px-2 py-0.5 font-mono text-[11px] text-[#fca5a5]">
                        {f.dpdpClause}
                      </div>
                    )}
                    <pre className="overflow-x-auto rounded-md border border-[#27272a] bg-[#09090b] px-3 py-2 font-mono text-xs text-[#e4e4e7]">
                      {f.snippet}
                    </pre>
                    <div className="grid gap-2 text-xs md:grid-cols-2">
                      <div className="rounded-md border border-[#27272a] bg-[#111113] p-2.5 text-[#a1a1aa]">
                        <span className="font-medium text-[#fafafa]">Impact: </span>
                        {f.impact}
                      </div>
                      <div className="rounded-md border border-[#27272a] bg-[#111113] p-2.5 text-[#a1a1aa]">
                        <span className="font-medium text-[#10b981]">Fix: </span>
                        {f.fixSummary}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
