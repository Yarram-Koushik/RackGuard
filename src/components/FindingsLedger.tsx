"use client";

import { useState } from "react";
import { Finding, FindingCategory, Severity } from "@/lib/types";
import { CheckCircle2, FileCode2, Scale, ShieldAlert } from "lucide-react";

const CATEGORY_TABS: { id: "all" | FindingCategory; label: string }[] = [
  { id: "all", label: "All Findings" },
  { id: "dpdp-compliance", label: "DPDP Act 2023" },
  { id: "cost-egress", label: "INR Cost & Egress" },
  { id: "india-latency", label: "India Latency" },
  { id: "security-reliability", label: "Security" },
];

const SEVERITY_BADGE: Record<Severity, string> = {
  critical: "border-rose-500/40 bg-rose-500/15 text-rose-300",
  high: "border-amber-500/40 bg-amber-500/15 text-amber-300",
  medium: "border-cyan-500/40 bg-cyan-500/15 text-cyan-300",
  low: "border-slate-600 bg-slate-800 text-slate-300",
};

export function FindingsLedger({ findings }: { findings: Finding[] }) {
  const [activeCategory, setActiveCategory] = useState<"all" | FindingCategory>("all");

  const filtered =
    activeCategory === "all"
      ? findings
      : findings.filter((f) => f.category === activeCategory);

  return (
    <div className="rounded-xl border border-slate-800/90 bg-[#0d1424]/90 p-5 shadow-lg shadow-black/20">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-white">
            Deterministic Line-Level Findings Ledger
          </h2>
          <p className="text-xs text-slate-400">
            Static rule verification across Terraform, Docker Compose, Dockerfile, and application code.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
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
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                    : "border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200"
                }`}
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-6 flex items-center justify-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 py-10 text-sm text-emerald-300">
          <CheckCircle2 className="h-4 w-4" />
          No violations found in this category.
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {filtered.map((f) => (
            <div
              key={f.id}
              className="rounded-lg border border-slate-800/90 bg-slate-950/70 p-4 transition hover:border-slate-700"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                    SEVERITY_BADGE[f.severity]
                  }`}
                >
                  {f.severity}
                </span>
                <span className="font-mono text-[11px] text-slate-400">{f.ruleId}</span>
                <h3 className="text-sm font-semibold text-slate-100">{f.title}</h3>
                {f.monthlyInrImpact > 0 && (
                  <span className="ml-auto rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-xs font-medium text-emerald-300">
                    Save ~₹{f.monthlyInrImpact.toLocaleString("en-IN")}/mo
                  </span>
                )}
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1 font-mono text-cyan-300">
                  <FileCode2 className="h-3.5 w-3.5" />
                  {f.file}:{f.line}
                </span>
                {f.dpdpClause && (
                  <span className="inline-flex items-center gap-1 rounded bg-rose-500/10 px-2 py-0.5 text-[11px] text-rose-300">
                    <Scale className="h-3 w-3" />
                    {f.dpdpClause}
                  </span>
                )}
              </div>

              <pre className="mt-2.5 overflow-x-auto rounded border border-slate-800 bg-[#070b14] px-3 py-2 font-mono text-xs text-amber-200/90">
                {f.snippet}
              </pre>

              <div className="mt-2.5 grid gap-2 text-xs md:grid-cols-2">
                <div className="rounded bg-slate-900/60 p-2.5 text-slate-300">
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-200">
                    <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
                    Impact:
                  </span>{" "}
                  {f.impact}
                </div>
                <div className="rounded bg-emerald-950/25 p-2.5 text-emerald-100/90">
                  <span className="font-semibold text-emerald-300">Fix:</span>{" "}
                  {f.fixSummary}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
