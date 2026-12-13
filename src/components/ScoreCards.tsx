"use client";

import { ScanResult } from "@/lib/types";

function barTone(score: number) {
  if (score >= 75) return "bg-emerald-600";
  if (score >= 45) return "bg-amber-500";
  return "bg-rose-600";
}

export function ScoreCards({ scan }: { scan: ScanResult }) {
  const criticalCount = scan.findings.filter((f) => f.severity === "critical").length;
  const highCount = scan.findings.filter((f) => f.severity === "high").length;
  const latencyReductionPct =
    scan.estimatedIndiaRttMs > scan.optimizedIndiaRttMs
      ? Math.round(
          ((scan.estimatedIndiaRttMs - scan.optimizedIndiaRttMs) /
            scan.estimatedIndiaRttMs) *
            100
        )
      : 0;
  const savingsPct =
    scan.totalCurrentMonthlyInr > 0
      ? Math.round((scan.monthlySavingsInr / scan.totalCurrentMonthlyInr) * 100)
      : 0;

  const badge =
    scan.overallScore >= 75
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : scan.overallScore >= 45
        ? "bg-amber-50 text-amber-700 border-amber-200"
        : "bg-rose-50 text-rose-700 border-rose-200";

  const badgeLabel =
    scan.overallScore >= 75
      ? "Production Ready"
      : scan.overallScore >= 45
        ? "Needs Hardening"
        : "High Risk";

  const dims = [
    { label: "DPDP", value: scan.scores.dpdp },
    { label: "Cost", value: scan.scores.costEfficiency },
    { label: "RTT", value: scan.scores.latency },
    { label: "Sec", value: scan.scores.security },
  ];

  return (
    <div className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white shadow-xs sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
      {/* 1. Readiness */}
      <div className="p-5 sm:border-b sm:border-r sm:border-slate-200 lg:border-b-0 lg:border-r-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            India Readiness
          </span>
          <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badge}`}>
            {badgeLabel}
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline gap-1 font-mono text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
          {scan.overallScore}
          <span className="text-base font-medium text-slate-400">/100</span>
        </div>
        <div className="mt-4 grid grid-cols-4 gap-2.5">
          {dims.map((d) => (
            <div key={d.label}>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full ${barTone(d.value)}`}
                  style={{ width: `${d.value}%` }}
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[11px]">
                <span className="font-medium text-slate-500">{d.label}</span>
                <span className="font-mono font-semibold text-slate-700 tabular-nums">
                  {d.value}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 2. Monthly INR Savings */}
      <div className="p-5 sm:border-b sm:border-slate-200 lg:border-b-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Monthly Savings
          </span>
          {savingsPct > 0 && (
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-700 tabular-nums">
              -{savingsPct}% spend
            </span>
          )}
        </div>
        <div className="mt-2.5 font-mono text-3xl font-bold tracking-tight text-emerald-600 tabular-nums">
          ₹{scan.monthlySavingsInr.toLocaleString("en-IN")}
          <span className="text-sm font-medium text-slate-400">/mo</span>
        </div>
        <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
          <span>
            Current:{" "}
            <strong className="font-mono text-slate-700 tabular-nums">
              ₹{scan.totalCurrentMonthlyInr.toLocaleString("en-IN")}
            </strong>
          </span>
          <span>
            Target:{" "}
            <strong className="font-mono text-emerald-700 tabular-nums">
              ₹{scan.totalOptimizedMonthlyInr.toLocaleString("en-IN")}
            </strong>
          </span>
        </div>
      </div>

      {/* 3. India User Latency */}
      <div className="p-5 sm:border-r sm:border-slate-200 lg:border-r-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            India User RTT
          </span>
          {latencyReductionPct > 0 && (
            <span className="rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-sky-700 tabular-nums">
              {latencyReductionPct}% faster
            </span>
          )}
        </div>
        <div className="mt-2.5 font-mono text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
          {scan.estimatedIndiaRttMs}ms{" "}
          <span className="text-lg font-normal text-slate-400">→</span>{" "}
          <span className="text-emerald-600">{scan.optimizedIndiaRttMs}ms</span>
        </div>
        <div className="mt-4 text-xs text-slate-500">
          From <span className="font-medium text-slate-700">{scan.detectedRegion}</span>
        </div>
      </div>

      {/* 4. Audit Findings */}
      <div className="p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Violations Found
          </span>
          <span className="font-mono text-xs font-medium text-slate-400 tabular-nums">
            {scan.scannedFiles.length} file{scan.scannedFiles.length === 1 ? "" : "s"}
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline gap-2 font-mono text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
          {scan.findings.length}
          <span className="font-sans text-sm font-medium text-slate-500">
            line-level issues
          </span>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
            <span className="h-2 w-2 rounded-full bg-rose-600" />
            {criticalCount} Critical
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
            <span className="h-2 w-2 rounded-full bg-amber-500" />
            {highCount} High
          </span>
          <span className="ml-auto font-mono text-slate-500 tabular-nums">
            ₹{scan.annualSavingsInr.toLocaleString("en-IN")}/yr
          </span>
        </div>
      </div>
    </div>
  );
}
