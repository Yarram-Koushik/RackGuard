"use client";

import { ScanResult } from "@/lib/types";

function miniBarColor(score: number) {
  if (score >= 75) return "bg-[#10b981]";
  if (score >= 45) return "bg-[#f59e0b]";
  return "bg-[#ef4444]";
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

  const statusLabel =
    scan.overallScore >= 75
      ? { text: "Healthy", cls: "text-[#10b981]" }
      : scan.overallScore >= 45
        ? { text: "Warning", cls: "text-[#f59e0b]" }
        : { text: "Critical", cls: "text-[#ef4444]" };

  const subScores = [
    { label: "DPDP", value: scan.scores.dpdp },
    { label: "Cost", value: scan.scores.costEfficiency },
    { label: "RTT", value: scan.scores.latency },
    { label: "Sec", value: scan.scores.security },
  ];

  return (
    <div className="grid grid-cols-1 divide-y divide-[#27272a] rounded-lg border border-[#27272a] bg-[#111113] sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4 xl:divide-x">
      {/* Column 1: India Readiness */}
      <div className="flex flex-col justify-between p-4 sm:border-b sm:border-r sm:border-[#27272a] xl:border-b-0 xl:border-r-0">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-[#a1a1aa]">India Readiness</span>
          <span className={`font-medium ${statusLabel.cls}`}>{statusLabel.text}</span>
        </div>
        <div className="mt-2 font-mono text-[28px] font-semibold leading-tight tracking-tight text-[#fafafa] tabular-nums">
          {scan.overallScore}
          <span className="text-base font-normal text-[#71717a]">/100</span>
        </div>
        <div className="mt-3 grid grid-cols-4 gap-2">
          {subScores.map((s) => (
            <div key={s.label}>
              <div className="h-1 w-full overflow-hidden rounded-full bg-[#27272a]">
                <div
                  className={`h-full rounded-full ${miniBarColor(s.value)}`}
                  style={{ width: `${s.value}%` }}
                />
              </div>
              <div className="mt-1 flex items-center justify-between text-[10px] text-[#a1a1aa]">
                <span>{s.label}</span>
                <span className="font-mono tabular-nums text-[#d4d4d8]">{s.value}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Column 2: Monthly Savings */}
      <div className="flex flex-col justify-between p-4 sm:border-b sm:border-[#27272a] xl:border-b-0">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-[#a1a1aa]">Monthly Savings</span>
          {savingsPct > 0 && (
            <span className="rounded border border-[#10b981]/25 bg-[#10b981]/10 px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#10b981] tabular-nums">
              -{savingsPct}%
            </span>
          )}
        </div>
        <div className="mt-2 font-mono text-[28px] font-semibold leading-tight tracking-tight text-[#10b981] tabular-nums">
          ₹{scan.monthlySavingsInr.toLocaleString("en-IN")}
          <span className="text-sm font-normal text-[#71717a]">/mo</span>
        </div>
        <div className="mt-3 font-mono text-[11px] text-[#a1a1aa] tabular-nums">
          ₹{scan.totalCurrentMonthlyInr.toLocaleString("en-IN")} →{" "}
          <span className="text-[#fafafa]">
            ₹{scan.totalOptimizedMonthlyInr.toLocaleString("en-IN")}
          </span>
        </div>
      </div>

      {/* Column 3: India User RTT */}
      <div className="flex flex-col justify-between p-4 sm:border-r sm:border-[#27272a] xl:border-r-0">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-[#a1a1aa]">India User RTT</span>
          {latencyReductionPct > 0 && (
            <span className="rounded border border-[#10b981]/25 bg-[#10b981]/10 px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#10b981] tabular-nums">
              -{latencyReductionPct}%
            </span>
          )}
        </div>
        <div className="mt-2 font-mono text-[26px] font-semibold leading-tight tracking-tight text-[#fafafa] tabular-nums">
          ~{scan.estimatedIndiaRttMs}ms{" "}
          <span className="text-base font-normal text-[#71717a]">→</span>{" "}
          <span className="text-[#10b981]">{scan.optimizedIndiaRttMs}ms</span>
        </div>
        <div className="mt-3 truncate font-mono text-[11px] text-[#a1a1aa]">
          {scan.detectedRegion} → ap-south-1
        </div>
      </div>

      {/* Column 4: Audit Findings */}
      <div className="flex flex-col justify-between p-4">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-[#a1a1aa]">Audit Findings</span>
          <span className="font-mono text-[11px] text-[#71717a] tabular-nums">
            {scan.scannedFiles.length} file{scan.scannedFiles.length === 1 ? "" : "s"}
          </span>
        </div>
        <div className="mt-2 font-mono text-[28px] font-semibold leading-tight tracking-tight text-[#fafafa] tabular-nums">
          {scan.findings.length}{" "}
          <span className="font-sans text-base font-normal text-[#a1a1aa]">issues</span>
        </div>
        <div className="mt-3 flex items-center gap-3 text-[11px] text-[#a1a1aa]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[#ef4444]" />
            <span className="font-mono tabular-nums text-[#e4e4e7]">{criticalCount}</span> Critical
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[#f59e0b]" />
            <span className="font-mono tabular-nums text-[#e4e4e7]">{highCount}</span> High
          </span>
          <span className="ml-auto font-mono text-[#71717a] tabular-nums">
            ₹{scan.annualSavingsInr.toLocaleString("en-IN")}/yr
          </span>
        </div>
      </div>
    </div>
  );
}
