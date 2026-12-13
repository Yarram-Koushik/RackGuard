"use client";

import { ScanResult } from "@/lib/types";
import {
  ArrowRight,
  CheckCircle2,
  Database,
  Globe,
  Server,
  Users,
} from "lucide-react";

export function TopologyMap({
  scan,
  simulateOptimized,
  onToggleSimulate,
}: {
  scan: ScanResult;
  simulateOptimized: boolean;
  onToggleSimulate: () => void;
}) {
  const nodes = scan.topology.nodes.map((n) => {
    if (!simulateOptimized) return n;
    if (n.kind === "compute") {
      return {
        ...n,
        region: "ap-south-1 / Rack'Em BLR",
        status: "healthy" as const,
        latencyMs: scan.optimizedIndiaRttMs,
      };
    }
    if (n.kind === "database") {
      return {
        ...n,
        region: "Private VPC (India)",
        status: "healthy" as const,
      };
    }
    if (n.kind === "external") {
      return {
        ...n,
        label: "Adaption AI + PII Redactor",
        region: "Redacted & Cached",
        status: "healthy" as const,
      };
    }
    return n;
  });

  const maxCost = Math.max(
    1,
    ...scan.costBreakdown.map((c) => Math.max(c.currentMonthlyInr, c.optimizedMonthlyInr))
  );

  const iconFor = (kind: string) => {
    if (kind === "users") return <Users className="h-4 w-4 text-slate-700" />;
    if (kind === "compute") return <Server className="h-4 w-4 text-slate-700" />;
    if (kind === "database") return <Database className="h-4 w-4 text-slate-700" />;
    return <Globe className="h-4 w-4 text-slate-700" />;
  };

  const cardAccent = (status: "healthy" | "warning" | "critical") => {
    if (status === "healthy") return "border-emerald-200 bg-emerald-50/40";
    if (status === "warning") return "border-amber-200 bg-amber-50/50";
    return "border-rose-200 bg-rose-50/50";
  };

  const dotAccent = (status: "healthy" | "warning" | "critical") => {
    if (status === "healthy") return "bg-emerald-600";
    if (status === "warning") return "bg-amber-500";
    return "bg-rose-600";
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Left: Architecture & Data-Residency Canvas */}
      <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs xl:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Data-Residency &amp; Latency Topology
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {simulateOptimized
                ? `Simulated India-first topology: ~${scan.optimizedIndiaRttMs}ms RTT · ₹${scan.totalOptimizedMonthlyInr.toLocaleString("en-IN")}/mo`
                : `Current topology: ~${scan.estimatedIndiaRttMs}ms cross-border RTT · ₹${scan.totalCurrentMonthlyInr.toLocaleString("en-IN")}/mo`}
            </p>
          </div>

          <button
            type="button"
            onClick={onToggleSimulate}
            className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              simulateOptimized
                ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {simulateOptimized ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                India-First Simulation ON
              </>
            ) : (
              "Simulate India-First Fixes"
            )}
          </button>
        </div>

        {/* Clean Spacious Node Chain (zero truncation) */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {nodes.map((node, idx) => {
            const edge = scan.topology.edges[idx];
            const linkText = simulateOptimized
              ? idx === 0
                ? `${scan.optimizedIndiaRttMs}ms Mumbai/BLR`
                : idx === 1
                  ? "Private VPC · Zero NAT Tax"
                  : "PII Redacted"
              : edge?.label;

            return (
              <div
                key={node.id}
                className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${cardAccent(
                  node.status
                )}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white">
                      {iconFor(node.kind)}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">{node.label}</div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                        {node.region}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${dotAccent(
                      node.status
                    )}`}
                  />
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-slate-200/70 pt-2.5 text-[11px]">
                  <span className="font-mono font-medium text-slate-600">
                    Step 0{idx + 1}
                    {typeof node.latencyMs === "number" ? ` · ~${node.latencyMs}ms` : ""}
                  </span>
                  {linkText && idx < nodes.length - 1 ? (
                    <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                      <ArrowRight className="h-3 w-3 text-slate-400" />
                      {linkText}
                    </span>
                  ) : (
                    <span className="font-medium text-slate-500">
                      {node.status === "healthy" ? "Compliant" : "Needs Fix"}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Right: Visual INR Cost Breakdown Chart */}
      <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs xl:col-span-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              USD-to-INR Cloud Spend Breakdown
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              FX reference ₹86.50/USD · Current vs India-optimized monthly cost
            </p>
          </div>
          <span className="rounded-md bg-emerald-50 px-2 py-1 font-mono text-xs font-bold text-emerald-700 tabular-nums">
            +₹{scan.monthlySavingsInr.toLocaleString("en-IN")}/mo
          </span>
        </div>

        <div className="mt-5 space-y-4">
          {scan.costBreakdown.map((row) => {
            const curPct = Math.max(4, Math.round((row.currentMonthlyInr / maxCost) * 100));
            const optPct = Math.max(
              row.optimizedMonthlyInr > 0 ? 4 : 0,
              Math.round((row.optimizedMonthlyInr / maxCost) * 100)
            );
            return (
              <div key={row.resource} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-800">{row.resource}</span>
                  <span className="shrink-0 font-mono font-bold text-emerald-600 tabular-nums">
                    Save ₹{row.monthlySavingsInr.toLocaleString("en-IN")}/mo
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="w-16 shrink-0 text-slate-500">Current</span>
                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-slate-800"
                        style={{ width: `${curPct}%` }}
                      />
                    </div>
                    <span className="w-20 shrink-0 text-right font-mono font-medium text-slate-700 tabular-nums">
                      ₹{row.currentMonthlyInr.toLocaleString("en-IN")}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="w-16 shrink-0 text-emerald-700">India Opt</span>
                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{ width: `${optPct}%` }}
                      />
                    </div>
                    <span className="w-20 shrink-0 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                      ₹{row.optimizedMonthlyInr.toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>
                <div className="text-[11px] text-slate-500">
                  Target: <span className="text-slate-700">{row.optimizedSetup}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
