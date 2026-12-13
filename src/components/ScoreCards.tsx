"use client";

import { ScanResult } from "@/lib/types";
import { InfoPopover, SectionHeader, StatusChip } from "./ui/Primitives";

function thresholdBarColor(score: number) {
  if (score >= 70) return "bg-[var(--positive-fg)]";
  if (score >= 40) return "bg-[var(--sev-high-fg)]";
  return "bg-[var(--sev-critical-fg)]";
}

function thresholdTone(score: number) {
  if (score >= 70) return "positive" as const;
  if (score >= 40) return "high" as const;
  return "critical" as const;
}

const ASSUMPTIONS_TEXT =
  "Modeled estimates: FX ₹86.50/USD; targets compare single-AZ Mumbai (ap-south-1) or India NVMe VPS tiers (excludes multi-AZ HA/managed backup parity); pricing basis Dec 2026 public list rates.";

export function ScoreCards({
  scan,
  loading = false,
}: {
  scan: ScanResult;
  loading?: boolean;
}) {
  if (loading) {
    return (
      <section id="overview" className="space-y-4">
        <div className="h-7 w-56 animate-pulse rounded bg-[var(--border-default)]" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="h-64 animate-pulse rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--bg-card)] lg:col-span-5" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-30 animate-pulse rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--bg-card)]"
              />
            ))}
          </div>
        </div>
      </section>
    );
  }

  const criticalCount = scan.findings.filter((f) => f.severity === "critical").length;
  const highCount = scan.findings.filter((f) => f.severity === "high").length;
  const mediumCount = scan.findings.filter((f) => f.severity === "medium").length;
  const lowCount = scan.findings.filter((f) => f.severity === "low").length;

  const totalFindings = Math.max(1, scan.findings.length);
  const critPct = (criticalCount / totalFindings) * 100;
  const highPct = (highCount / totalFindings) * 100;
  const medPct = (mediumCount / totalFindings) * 100;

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

  const readinessLabel =
    scan.overallScore >= 70
      ? "Compliant baseline"
      : scan.overallScore >= 40
        ? "Needs hardening"
        : "Critical exposure";

  const pillars = [
    { label: "DPDP compliance", score: scan.scores.dpdp },
    { label: "Cost efficiency", score: scan.scores.costEfficiency },
    { label: "India latency", score: scan.scores.latency },
    { label: "Security posture", score: scan.scores.security },
  ];

  const topIssue = scan.findings[0]?.title;
  const summaryLine =
    scan.findings.length === 0
      ? `${scan.projectName} passes baseline India residency, FinOps, and security rules across ${scan.scannedFiles.length} scanned files.`
      : `${scan.projectName} runs in ${scan.detectedRegion} with ${criticalCount} critical finding(s)${
          topIssue ? `, led by ${topIssue.toLowerCase()}` : ""
        }.`;

  return (
    <section id="overview" aria-label="Executive overview" className="space-y-4">
      <SectionHeader
        title="Executive overview"
        description="Readiness score, modeled INR cost savings, domestic network latency, and verified compliance findings."
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Hero Card (5 cols): India Readiness Index */}
        <div className="flex flex-col justify-between rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-[13px] font-medium text-[var(--text-secondary)]">
                  India readiness index
                </span>
                <InfoPopover
                  label="How readiness score is calculated"
                  content="Weighted composite: DPDP compliance (30%), Cost efficiency (25%), Security posture (25%), India latency (20%). Cost efficiency scores the current architecture; savings assume full India migration."
                />
              </div>
              <StatusChip tone={thresholdTone(scan.overallScore)}>
                {readinessLabel}
              </StatusChip>
            </div>

            <div className="mt-4 flex items-baseline gap-2">
              <span className="text-[42px] font-semibold leading-none tracking-tight text-[var(--text-primary)] tabular-nums">
                {scan.overallScore}
              </span>
              <span className="text-lg font-medium text-[var(--text-muted)] tabular-nums">
                / 100
              </span>
            </div>

            {/* Segmented Readiness Gauge */}
            <div className="mt-4 grid grid-cols-10 gap-1" aria-hidden="true">
              {Array.from({ length: 10 }).map((_, idx) => {
                const filled = (idx + 1) * 10 <= scan.overallScore;
                return (
                  <div
                    key={idx}
                    className={`h-1.5 rounded-sm ${
                      filled
                        ? thresholdBarColor(scan.overallScore)
                        : "bg-[var(--border-default)]"
                    }`}
                  />
                );
              })}
            </div>

            <p className="mt-4 text-sm leading-relaxed text-[var(--text-secondary)]">
              {summaryLine}
            </p>
          </div>

          {/* 4 Sub-score Bars (6px high, threshold colored) */}
          <div className="mt-6 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-[var(--border-default)] pt-4">
            {pillars.map((p) => (
              <div key={p.label}>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--text-secondary)]">
                    {p.label}
                  </span>
                  <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                    {p.score}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                  <div
                    className={`h-full rounded-full ${thresholdBarColor(p.score)}`}
                    style={{ width: `${p.score}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right 2x2 Metric Grid (7 cols) */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
          {/* Card 1: Monthly savings (Estimated) */}
          <div className="flex flex-col justify-between rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--bg-card)] p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <span className="text-[13px] font-medium text-[var(--text-secondary)]">
                  Monthly savings
                </span>
                <InfoPopover
                  label="Monthly savings assumptions"
                  content={ASSUMPTIONS_TEXT}
                />
              </div>
              {savingsPct > 0 && (
                <StatusChip tone="positive" className="tabular-nums">
                  -{savingsPct}% spend
                </StatusChip>
              )}
            </div>

            <div className="mt-3 text-4xl font-semibold tracking-tight text-[var(--text-primary)] tabular-nums">
              ₹{scan.monthlySavingsInr.toLocaleString("en-IN")}
              <span className="ml-1 text-base font-normal text-[var(--text-muted)]">
                /mo
              </span>
            </div>

            <p className="mt-3 text-xs text-[var(--text-secondary)] tabular-nums">
              Estimated ₹{scan.annualSavingsInr.toLocaleString("en-IN")}/yr annualized savings
            </p>
          </div>

          {/* Card 2: Current vs optimized spend (Estimated) */}
          <div className="flex flex-col justify-between rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--bg-card)] p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <span className="text-[13px] font-medium text-[var(--text-secondary)]">
                  Current vs target spend
                </span>
                <InfoPopover
                  label="Spend comparison assumptions"
                  content={ASSUMPTIONS_TEXT}
                />
              </div>
              <StatusChip tone="neutral">Estimated</StatusChip>
            </div>

            <div className="mt-3 flex flex-wrap items-baseline gap-2 text-3xl font-semibold tracking-tight tabular-nums">
              <span className="font-normal text-[var(--text-muted)]">
                ₹{scan.totalCurrentMonthlyInr.toLocaleString("en-IN")}
              </span>
              <span className="text-lg font-normal text-[var(--text-muted)]">→</span>
              <span className="text-[var(--text-primary)]">
                ₹{scan.totalOptimizedMonthlyInr.toLocaleString("en-IN")}
              </span>
            </div>

            <p className="mt-3 text-xs text-[var(--text-secondary)]">
              Estimated monthly run-rate after full India migration
            </p>
          </div>

          {/* Card 3: India user latency (Estimated) */}
          <div className="flex flex-col justify-between rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--bg-card)] p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <span className="text-[13px] font-medium text-[var(--text-secondary)]">
                  India user RTT
                </span>
                <InfoPopover
                  label="Latency estimation basis"
                  content="Estimated round-trip time from Mumbai/Bengaluru/Delhi ISPs to the detected cloud region vs domestic ap-south-1/Bengaluru PoP."
                />
              </div>
              {latencyReductionPct > 0 ? (
                <StatusChip tone="positive" className="tabular-nums">
                  -{latencyReductionPct}% RTT
                </StatusChip>
              ) : (
                <StatusChip tone="positive">Local PoP</StatusChip>
              )}
            </div>

            <div className="mt-3 flex flex-wrap items-baseline gap-2 text-3xl font-semibold tracking-tight tabular-nums">
              <span className="font-normal text-[var(--text-muted)]">
                ~{scan.estimatedIndiaRttMs} ms
              </span>
              <span className="text-lg font-normal text-[var(--text-muted)]">→</span>
              <span className="text-[var(--text-primary)]">
                {scan.optimizedIndiaRttMs} ms
              </span>
            </div>

            <p className="mt-3 text-xs text-[var(--text-secondary)]">
              Estimated from{" "}
              <span className="font-mono text-[var(--text-primary)]">
                {scan.detectedRegion.match(/\(([^)]+)\)/)?.[1] || scan.detectedRegion}
              </span>{" "}
              to <span className="font-mono text-[var(--text-primary)]">ap-south-1</span>
            </p>
          </div>

          {/* Card 4: Audit findings */}
          <div className="flex flex-col justify-between rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--bg-card)] p-6">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-medium text-[var(--text-secondary)]">
                Audit findings
              </span>
              <span className="text-xs font-medium text-[var(--text-muted)] tabular-nums">
                {scan.scannedFiles.length} file{scan.scannedFiles.length === 1 ? "" : "s"}
              </span>
            </div>

            <div className="mt-3 text-4xl font-semibold tracking-tight text-[var(--text-primary)] tabular-nums">
              {scan.findings.length}{" "}
              <span className="text-base font-normal text-[var(--text-secondary)]">
                issue{scan.findings.length === 1 ? "" : "s"}
              </span>
            </div>

            {/* Stacked Severity Bar + Legend */}
            <div className="mt-3 space-y-2">
              <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                {critPct > 0 && (
                  <div
                    className="bg-[var(--sev-critical-fg)]"
                    style={{ width: `${critPct}%` }}
                  />
                )}
                {highPct > 0 && (
                  <div
                    className="bg-[var(--sev-high-fg)]"
                    style={{ width: `${highPct}%` }}
                  />
                )}
                {medPct > 0 && (
                  <div
                    className="bg-[var(--sev-medium-fg)]"
                    style={{ width: `${medPct}%` }}
                  />
                )}
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)] tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[var(--sev-critical-fg)]" />
                  Critical {criticalCount}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[var(--sev-high-fg)]" />
                  High {highCount}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[var(--sev-medium-fg)]" />
                  Medium {mediumCount}
                </span>
                {lowCount > 0 && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[var(--sev-low-fg)]" />
                    Low {lowCount}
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
