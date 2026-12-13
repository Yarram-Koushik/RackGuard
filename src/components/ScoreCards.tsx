"use client";

import { ScanResult } from "@/lib/types";
import {
  AlertTriangle,
  IndianRupee,
  Gauge,
  ShieldCheck,
} from "lucide-react";

function scoreTone(score: number) {
  if (score >= 75) return "text-emerald-400 border-emerald-500/30 bg-emerald-500/10";
  if (score >= 45) return "text-amber-400 border-amber-500/30 bg-amber-500/10";
  return "text-rose-400 border-rose-500/30 bg-rose-500/10";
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

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {/* Overall Readiness */}
      <div className="rounded-xl border border-slate-800/90 bg-[#0d1424]/90 p-5 shadow-lg shadow-black/20">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
            India Readiness Score
          </span>
          <ShieldCheck className="h-4 w-4 text-emerald-400" />
        </div>
        <div className="mt-3 flex items-baseline gap-2.5">
          <span className="text-3xl font-bold tracking-tight text-white">
            {scan.overallScore}
          </span>
          <span className="text-sm text-slate-400">/ 100</span>
          <span
            className={`ml-auto rounded-full border px-2 py-0.5 text-xs font-medium ${scoreTone(
              scan.overallScore
            )}`}
          >
            {scan.overallScore >= 75
              ? "Production Ready"
              : scan.overallScore >= 45
                ? "Needs Hardening"
                : "High Risk"}
          </span>
        </div>
        <div className="mt-4 grid grid-cols-4 gap-1.5 text-center text-[11px]">
          <div className="rounded bg-slate-900/90 px-1.5 py-1">
            <div className="text-slate-400">DPDP</div>
            <div className="font-semibold text-slate-200">{scan.scores.dpdp}</div>
          </div>
          <div className="rounded bg-slate-900/90 px-1.5 py-1">
            <div className="text-slate-400">Cost</div>
            <div className="font-semibold text-slate-200">{scan.scores.costEfficiency}</div>
          </div>
          <div className="rounded bg-slate-900/90 px-1.5 py-1">
            <div className="text-slate-400">RTT</div>
            <div className="font-semibold text-slate-200">{scan.scores.latency}</div>
          </div>
          <div className="rounded bg-slate-900/90 px-1.5 py-1">
            <div className="text-slate-400">Sec</div>
            <div className="font-semibold text-slate-200">{scan.scores.security}</div>
          </div>
        </div>
      </div>

      {/* INR Savings */}
      <div className="rounded-xl border border-slate-800/90 bg-[#0d1424]/90 p-5 shadow-lg shadow-black/20">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Monthly INR Savings
          </span>
          <IndianRupee className="h-4 w-4 text-emerald-400" />
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-3xl font-bold tracking-tight text-emerald-400">
            ₹{scan.monthlySavingsInr.toLocaleString("en-IN")}
          </span>
          <span className="text-xs text-slate-400">/ month</span>
        </div>
        <div className="mt-3 space-y-1 text-xs text-slate-400">
          <div className="flex justify-between">
            <span>Current USD→INR spend:</span>
            <span className="font-mono text-slate-200">
              ₹{scan.totalCurrentMonthlyInr.toLocaleString("en-IN")}
            </span>
          </div>
          <div className="flex justify-between">
            <span>Optimized India infra:</span>
            <span className="font-mono text-emerald-300">
              ₹{scan.totalOptimizedMonthlyInr.toLocaleString("en-IN")}
            </span>
          </div>
        </div>
      </div>

      {/* India Latency */}
      <div className="rounded-xl border border-slate-800/90 bg-[#0d1424]/90 p-5 shadow-lg shadow-black/20">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
            India User RTT
          </span>
          <Gauge className="h-4 w-4 text-cyan-400" />
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-3xl font-bold tracking-tight text-white">
            ~{scan.estimatedIndiaRttMs}ms
          </span>
          {latencyReductionPct > 0 && (
            <span className="ml-auto rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-xs font-medium text-cyan-300">
              → {scan.optimizedIndiaRttMs}ms (-{latencyReductionPct}%)
            </span>
          )}
        </div>
        <div className="mt-3 space-y-1 text-xs text-slate-400">
          <div className="flex justify-between gap-2">
            <span>Detected Region:</span>
            <span className="truncate font-mono text-slate-200">
              {scan.detectedRegion}
            </span>
          </div>
          <div className="flex justify-between">
            <span>Target Local PoP:</span>
            <span className="font-mono text-cyan-300">ap-south-1 / BLR</span>
          </div>
        </div>
      </div>

      {/* Findings Summary */}
      <div className="rounded-xl border border-slate-800/90 bg-[#0d1424]/90 p-5 shadow-lg shadow-black/20">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Detected Violations
          </span>
          <AlertTriangle className="h-4 w-4 text-amber-400" />
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-3xl font-bold tracking-tight text-white">
            {scan.findings.length}
          </span>
          <span className="text-xs text-slate-400">
            across {scan.scannedFiles.length} file{scan.scannedFiles.length === 1 ? "" : "s"}
          </span>
        </div>
        <div className="mt-4 flex items-center gap-2 text-xs">
          <span className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 font-medium text-rose-300">
            {criticalCount} Critical
          </span>
          <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-medium text-amber-300">
            {highCount} High
          </span>
          <span className="ml-auto font-mono text-slate-400">
            ₹{scan.annualSavingsInr.toLocaleString("en-IN")}/yr
          </span>
        </div>
      </div>
    </div>
  );
}
