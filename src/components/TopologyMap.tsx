"use client";

import { useState } from "react";
import { ScanResult } from "@/lib/types";
import {
  ArrowRight,
  CheckCircle2,
  Database,
  Globe,
  Server,
  ShieldAlert,
  Sparkles,
  Users,
} from "lucide-react";

export function TopologyMap({ scan }: { scan: ScanResult }) {
  const [simulateOptimized, setSimulateOptimized] = useState(false);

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

  const statusStyles = (status: "healthy" | "warning" | "critical") => {
    if (status === "healthy") {
      return "border-emerald-500/40 bg-emerald-500/10 text-emerald-200";
    }
    if (status === "warning") {
      return "border-amber-500/40 bg-amber-500/10 text-amber-200";
    }
    return "border-rose-500/50 bg-rose-500/10 text-rose-200";
  };

  const iconFor = (kind: string) => {
    if (kind === "users") return <Users className="h-4 w-4 text-cyan-300" />;
    if (kind === "compute") return <Server className="h-4 w-4 text-slate-200" />;
    if (kind === "database") return <Database className="h-4 w-4 text-amber-300" />;
    return <Globe className="h-4 w-4 text-rose-300" />;
  };

  return (
    <div className="rounded-xl border border-slate-800/90 bg-[#0d1424]/90 p-5 shadow-lg shadow-black/20">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-white">
            Live Architecture & Data-Residency Topology
          </h2>
          <p className="text-xs text-slate-400">
            {simulateOptimized
              ? `Simulated India-first state: ~${scan.optimizedIndiaRttMs}ms RTT · ₹${scan.totalOptimizedMonthlyInr.toLocaleString("en-IN")}/mo`
              : `Current scanned state: ~${scan.estimatedIndiaRttMs}ms RTT · ₹${scan.totalCurrentMonthlyInr.toLocaleString("en-IN")}/mo`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSimulateOptimized((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
            simulateOptimized
              ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
              : "border-cyan-500/40 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20"
          }`}
        >
          {simulateOptimized ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5" />
              Viewing Optimized India State
            </>
          ) : (
            <>
              <Sparkles className="h-3.5 w-3.5" />
              Simulate RackGuard Fixes
            </>
          )}
        </button>
      </div>

      {/* Flow diagram */}
      <div className="mt-5 flex flex-col items-stretch gap-3 lg:flex-row lg:items-center lg:justify-between">
        {nodes.map((node, idx) => {
          const edge = scan.topology.edges[idx];
          const edgeStatus = simulateOptimized ? "healthy" : edge?.status || "healthy";
          const edgeLabel = simulateOptimized
            ? idx === 0
              ? `~${scan.optimizedIndiaRttMs}ms BLR/MUM`
              : idx === 1
                ? "Private VPC · Zero NAT Tax"
                : "PII Redacted"
            : edge?.label;

          return (
            <div key={node.id} className="flex flex-1 flex-col items-center gap-2 lg:flex-row">
              <div
                className={`w-full rounded-xl border p-3.5 transition-all ${statusStyles(
                  node.status
                )}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {iconFor(node.kind)}
                    <span className="text-xs font-semibold">{node.label}</span>
                  </div>
                  {node.status === "critical" && !simulateOptimized && (
                    <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                  )}
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] opacity-85">
                  <span className="font-mono">{node.region}</span>
                  {typeof node.latencyMs === "number" && (
                    <span className="font-mono font-semibold">~{node.latencyMs}ms</span>
                  )}
                </div>
              </div>

              {idx < nodes.length - 1 && edge && (
                <div className="flex shrink-0 flex-col items-center px-1 py-1 text-center">
                  <ArrowRight
                    className={`h-4 w-4 rotate-90 lg:rotate-0 ${
                      edgeStatus === "critical"
                        ? "text-rose-400"
                        : edgeStatus === "warning"
                          ? "text-amber-400"
                          : "text-emerald-400"
                    }`}
                  />
                  <span className="mt-0.5 max-w-[115px] text-[10px] leading-tight text-slate-400">
                    {edgeLabel}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Cost Comparison Table */}
      <div className="mt-6 overflow-x-auto rounded-lg border border-slate-800/80 bg-slate-950/60">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-800 bg-slate-900/70 text-[11px] uppercase tracking-wider text-slate-400">
            <tr>
              <th className="px-3.5 py-2.5">Resource</th>
              <th className="px-3.5 py-2.5">Current Setup</th>
              <th className="px-3.5 py-2.5 text-right">Current (INR)</th>
              <th className="px-3.5 py-2.5">India-Optimized Target</th>
              <th className="px-3.5 py-2.5 text-right">Optimized (INR)</th>
              <th className="px-3.5 py-2.5 text-right">Saved / mo</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {scan.costBreakdown.map((row) => (
              <tr key={row.resource} className="hover:bg-slate-900/40">
                <td className="px-3.5 py-2.5 font-medium text-slate-200">
                  {row.resource}
                </td>
                <td className="px-3.5 py-2.5 text-slate-400">{row.currentSetup}</td>
                <td className="px-3.5 py-2.5 text-right font-mono text-slate-300">
                  ₹{row.currentMonthlyInr.toLocaleString("en-IN")}
                </td>
                <td className="px-3.5 py-2.5 text-emerald-300/90">
                  {row.optimizedSetup}
                </td>
                <td className="px-3.5 py-2.5 text-right font-mono text-emerald-300">
                  ₹{row.optimizedMonthlyInr.toLocaleString("en-IN")}
                </td>
                <td className="px-3.5 py-2.5 text-right font-mono font-semibold text-emerald-400">
                  +₹{row.monthlySavingsInr.toLocaleString("en-IN")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
