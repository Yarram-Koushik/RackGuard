"use client";

import { ScanResult } from "@/lib/types";
import { StatusBadge } from "./ui/Primitives";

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

  const readinessTone =
    scan.overallScore >= 75
      ? "emerald"
      : scan.overallScore >= 45
        ? "warning"
        : "critical";

  const readinessLabel =
    scan.overallScore >= 75
      ? "Healthy"
      : scan.overallScore >= 45
        ? "Needs hardening"
        : "Critical";

  return (
    <section aria-label="Executive Overview KPIs">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* 1. India Readiness */}
        <div className="flex flex-col justify-between rounded-lg border border-[#262932] bg-[#16181d] p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-medium text-[#9ca3af]">
              India Readiness
            </span>
            <StatusBadge tone={readinessTone}>{readinessLabel}</StatusBadge>
          </div>

          <div className="mt-3 font-mono text-[30px] font-semibold leading-none tracking-tight text-[#f3f4f6] tabular-nums">
            {scan.overallScore}
            <span className="ml-1 text-base font-normal text-[#6b7280]">/100</span>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#262932] pt-3 text-xs text-[#9ca3af] tabular-nums">
            <span>
              DPDP <strong className="font-medium text-[#f3f4f6]">{scan.scores.dpdp}</strong>
            </span>
            <span>
              Cost <strong className="font-medium text-[#f3f4f6]">{scan.scores.costEfficiency}</strong>
            </span>
            <span>
              RTT <strong className="font-medium text-[#f3f4f6]">{scan.scores.latency}</strong>
            </span>
            <span>
              Sec <strong className="font-medium text-[#f3f4f6]">{scan.scores.security}</strong>
            </span>
          </div>
        </div>

        {/* 2. Monthly Savings */}
        <div className="flex flex-col justify-between rounded-lg border border-[#262932] bg-[#16181d] p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-medium text-[#9ca3af]">
              Monthly Savings
            </span>
            {savingsPct > 0 && (
              <StatusBadge tone="emerald" className="font-mono tabular-nums">
                -{savingsPct}% spend
              </StatusBadge>
            )}
          </div>

          <div className="mt-3 font-mono text-[30px] font-semibold leading-none tracking-tight text-emerald-400 tabular-nums">
            ₹{scan.monthlySavingsInr.toLocaleString("en-IN")}
            <span className="ml-1 text-sm font-normal text-[#6b7280]">/month</span>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#262932] pt-3 text-xs text-[#9ca3af] tabular-nums">
            <span>
              Current{" "}
              <strong className="font-mono font-medium text-[#f3f4f6]">
                ₹{scan.totalCurrentMonthlyInr.toLocaleString("en-IN")}
              </strong>
            </span>
            <span>
              Target{" "}
              <strong className="font-mono font-medium text-emerald-400">
                ₹{scan.totalOptimizedMonthlyInr.toLocaleString("en-IN")}
              </strong>
            </span>
          </div>
        </div>

        {/* 3. India User RTT */}
        <div className="flex flex-col justify-between rounded-lg border border-[#262932] bg-[#16181d] p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-medium text-[#9ca3af]">
              India User RTT
            </span>
            {latencyReductionPct > 0 ? (
              <StatusBadge tone="info" className="font-mono tabular-nums">
                -{latencyReductionPct}% latency
              </StatusBadge>
            ) : (
              <StatusBadge tone="emerald">Local PoP</StatusBadge>
            )}
          </div>

          <div className="mt-3 font-mono text-[28px] font-semibold leading-none tracking-tight text-[#f3f4f6] tabular-nums">
            ~{scan.estimatedIndiaRttMs}ms
            <span className="mx-1.5 text-lg font-normal text-[#6b7280]">→</span>
            <span className="text-emerald-400">{scan.optimizedIndiaRttMs}ms</span>
          </div>

          <div className="mt-4 border-t border-[#262932] pt-3 text-xs text-[#9ca3af]">
            <span className="text-[#f3f4f6]">{scan.detectedRegion}</span>
            <span className="mx-1 text-[#6b7280]">→</span>
            <span className="font-mono text-emerald-400">ap-south-1</span>
          </div>
        </div>

        {/* 4. Audit Findings */}
        <div className="flex flex-col justify-between rounded-lg border border-[#262932] bg-[#16181d] p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-medium text-[#9ca3af]">
              Audit Findings
            </span>
            <StatusBadge tone="neutral" className="font-mono tabular-nums">
              {scan.scannedFiles.length} file{scan.scannedFiles.length === 1 ? "" : "s"}
            </StatusBadge>
          </div>

          <div className="mt-3 flex items-baseline gap-2 font-mono text-[30px] font-semibold leading-none tracking-tight text-[#f3f4f6] tabular-nums">
            {scan.findings.length}
            <span className="font-sans text-sm font-normal text-[#9ca3af]">
              issues
            </span>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#262932] pt-3 text-xs text-[#9ca3af] tabular-nums">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
                <strong className="font-medium text-[#f3f4f6]">{criticalCount}</strong>{" "}
                Critical
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                <strong className="font-medium text-[#f3f4f6]">{highCount}</strong>{" "}
                High
              </span>
              {mediumCount > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-blue-400" />
                  <strong className="font-medium text-[#f3f4f6]">{mediumCount}</strong>{" "}
                  Med
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
