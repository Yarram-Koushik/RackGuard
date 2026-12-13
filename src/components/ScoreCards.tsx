"use client";

import { ScanResult } from "@/lib/types";
import { StatusPill } from "./ui/Primitives";

function meterColor(score: number) {
  if (score >= 75) return "bg-emerald-600";
  if (score >= 45) return "bg-amber-500";
  return "bg-red-600";
}

export function ScoreCards({ scan }: { scan: ScanResult }) {
  const criticalCount = scan.findings.filter((f) => f.severity === "critical").length;
  const highCount = scan.findings.filter((f) => f.severity === "high").length;
  const mediumCount = scan.findings.filter((f) => f.severity === "medium").length;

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

  const tone =
    scan.overallScore >= 75
      ? "emerald"
      : scan.overallScore >= 45
        ? "warning"
        : "critical";

  const statusText =
    scan.overallScore >= 75
      ? "Production ready"
      : scan.overallScore >= 45
        ? "Needs hardening"
        : "Critical exposure";

  const topIssue = scan.findings[0]?.title;
  const summaryCopy =
    scan.findings.length === 0
      ? `${scan.projectName} satisfies India residency, FinOps, and baseline security checks across ${scan.scannedFiles.length} scanned file(s).`
      : `${scan.projectName} currently runs in ${scan.detectedRegion} with ${criticalCount} critical finding(s)${
          topIssue ? `, led by ${topIssue.toLowerCase()}` : ""
        }.`;

  const pillars = [
    { label: "DPDP Compliance", score: scan.scores.dpdp },
    { label: "Cost Efficiency", score: scan.scores.costEfficiency },
    { label: "India Latency", score: scan.scores.latency },
    { label: "Security Posture", score: scan.scores.security },
  ];

  return (
    <section
      id="overview"
      aria-label="Executive Intelligence Overview"
      className="min-w-0 w-full overflow-hidden rounded-lg border border-slate-200 bg-white"
    >
      <div className="grid grid-cols-1 divide-y divide-slate-200 lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        {/* Primary Focal Point: India Readiness */}
        <div className="p-5 sm:p-6 min-w-0 lg:col-span-5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-slate-500">
              India Readiness Index
            </span>
            <StatusPill tone={tone}>{statusText}</StatusPill>
          </div>

          <div className="mt-4 flex items-baseline gap-2">
            <span className="font-mono text-5xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {scan.overallScore}
            </span>
            <span className="font-mono text-lg text-slate-400">/ 100</span>
          </div>

          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            {summaryCopy}
          </p>

          {/* Structured 4-pillar compliance breakdown */}
          <div className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-slate-100 pt-4">
            {pillars.map((p) => (
              <div key={p.label}>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600">{p.label}</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {p.score}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${meterColor(p.score)}`}
                    style={{ width: `${p.score}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Coordinated Financial & Infrastructure Summary */}
        <div className="flex min-w-0 flex-col justify-between divide-y divide-slate-200 lg:col-span-7">
          {/* Top Financial Row */}
          <div className="grid grid-cols-1 divide-y divide-slate-200 sm:grid-cols-2 sm:divide-x sm:divide-y-0">
            <div className="p-6">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500">
                  Monthly Savings Potential
                </span>
                {savingsPct > 0 && (
                  <span className="font-mono text-xs font-semibold text-emerald-700 tabular-nums">
                    -{savingsPct}% spend
                  </span>
                )}
              </div>
              <div className="mt-3 font-mono text-3xl font-semibold tracking-tight text-emerald-700 tabular-nums">
                ₹{scan.monthlySavingsInr.toLocaleString("en-IN")}
                <span className="ml-1 text-sm font-normal text-slate-500">/mo</span>
              </div>
              <div className="mt-2 text-xs text-slate-600 tabular-nums">
                Annualized impact:{" "}
                <strong className="font-mono font-semibold text-slate-900">
                  ₹{scan.annualSavingsInr.toLocaleString("en-IN")}/yr
                </strong>
              </div>
            </div>

            <div className="p-6">
              <span className="text-xs font-semibold text-slate-500">
                Current vs Optimized Spend
              </span>
              <div className="mt-3 flex items-baseline gap-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                <span>₹{scan.totalCurrentMonthlyInr.toLocaleString("en-IN")}</span>
                <span className="text-base font-normal text-slate-400">→</span>
                <span className="text-emerald-700">
                  ₹{scan.totalOptimizedMonthlyInr.toLocaleString("en-IN")}
                </span>
              </div>
              <div className="mt-2.5 text-xs text-slate-600">
                Modeled at ₹86.50/USD for Mumbai / Bengaluru NVMe tiers
              </div>
            </div>
          </div>

          {/* Bottom Operational & Compliance Row */}
          <div className="grid grid-cols-1 divide-y divide-slate-200 sm:grid-cols-2 sm:divide-x sm:divide-y-0">
            <div className="p-6">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500">
                  Network Latency Improvement
                </span>
                {latencyReductionPct > 0 && (
                  <span className="font-mono text-xs font-medium text-slate-600 tabular-nums">
                    -{latencyReductionPct}% RTT
                  </span>
                )}
              </div>
              <div className="mt-3 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                ~{scan.estimatedIndiaRttMs}ms
                <span className="mx-2 text-base font-normal text-slate-400">→</span>
                <span className="text-emerald-700">{scan.optimizedIndiaRttMs}ms</span>
              </div>
              <div className="mt-2 text-xs text-slate-600">
                {scan.detectedRegion} to India Edge (Mumbai / Bengaluru)
              </div>
            </div>

            <div className="p-6">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500">
                  Audit Findings Summary
                </span>
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  {scan.scannedFiles.length} file{scan.scannedFiles.length === 1 ? "" : "s"}
                </span>
              </div>
              <div className="mt-3 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                {scan.findings.length}{" "}
                <span className="font-sans text-sm font-normal text-slate-600">
                  total issues
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-600 tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-red-600" />
                  <strong className="font-semibold text-slate-900">{criticalCount}</strong>{" "}
                  Critical
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-amber-500" />
                  <strong className="font-semibold text-slate-900">{highCount}</strong>{" "}
                  High
                </span>
                {mediumCount > 0 && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-sky-500" />
                    <strong className="font-semibold text-slate-900">{mediumCount}</strong>{" "}
                    Medium
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
