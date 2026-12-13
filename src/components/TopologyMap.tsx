"use client";

import { ScanResult } from "@/lib/types";
import {
  ArrowDown,
  ArrowRight,
  Database,
  Globe,
  Server,
  Users,
} from "lucide-react";
import { SectionHeader, StatusBadge } from "./ui/Primitives";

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

  const iconFor = (kind: string) => {
    if (kind === "users") return <Users className="h-4 w-4 text-[#9ca3af]" />;
    if (kind === "compute") return <Server className="h-4 w-4 text-[#9ca3af]" />;
    if (kind === "database") return <Database className="h-4 w-4 text-[#9ca3af]" />;
    return <Globe className="h-4 w-4 text-[#9ca3af]" />;
  };

  const statusTone = (status: "healthy" | "warning" | "critical") => {
    if (status === "healthy") return "emerald" as const;
    if (status === "warning") return "warning" as const;
    return "critical" as const;
  };

  const statusText = (status: "healthy" | "warning" | "critical") => {
    if (status === "healthy") return "Compliant";
    if (status === "warning") return "Suboptimal";
    return "Violation";
  };

  return (
    <div className="space-y-6">
      {/* LEVEL 2: Infrastructure Intelligence — Architecture & Data Residency Flow */}
      <section
        id="architecture"
        className="rounded-lg border border-[#262932] bg-[#16181d] p-5"
      >
        <SectionHeader
          level="02"
          title="Architecture & Data Residency Flow"
          description={
            simulateOptimized
              ? `Target India-first state: ~${scan.optimizedIndiaRttMs}ms user RTT and DPDP-compliant local residency.`
              : `Current production path: ~${scan.estimatedIndiaRttMs}ms RTT via ${scan.detectedRegion}.`
          }
          rightSlot={
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge tone={simulateOptimized ? "emerald" : "warning"}>
                {simulateOptimized
                  ? `Target · ${scan.optimizedIndiaRttMs}ms RTT`
                  : `Current · ${scan.estimatedIndiaRttMs}ms RTT`}
              </StatusBadge>
              <button
                type="button"
                onClick={onToggleSimulate}
                className={`inline-flex h-8 items-center gap-2 rounded-md border px-3 text-xs font-medium transition-colors ${
                  simulateOptimized
                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/15"
                    : "border-[#262932] bg-[#1c1f26] text-[#f3f4f6] hover:border-[#353945]"
                }`}
              >
                {simulateOptimized ? "View Current State" : "Simulate Target State"}
              </button>
            </div>
          }
        />

        {/* Responsive Sequence: Horizontal pipeline on xl, clean stacked/2-col on smaller screens, zero text clipping */}
        <div className="mt-5 flex flex-col gap-3 xl:flex-row xl:items-stretch xl:gap-2">
          {nodes.map((node, idx) => {
            const edge = scan.topology.edges[idx];
            const edgeTone = simulateOptimized
              ? "healthy"
              : edge?.status || "healthy";
            const edgeLabel = simulateOptimized
              ? idx === 0
                ? `${scan.optimizedIndiaRttMs}ms India RTT`
                : idx === 1
                  ? "Private VPC · Zero NAT"
                  : "PII Redacted"
              : edge?.label || "";

            const lineColor =
              edgeTone === "critical"
                ? "text-red-400 border-red-500/30 bg-red-500/5"
                : edgeTone === "warning"
                  ? "text-amber-400 border-amber-500/30 bg-amber-500/5"
                  : "text-emerald-400 border-emerald-500/30 bg-emerald-500/5";

            return (
              <div
                key={node.id}
                className="flex flex-1 flex-col gap-2 xl:flex-row xl:items-center"
              >
                <div className="flex h-full min-w-[200px] flex-1 flex-col justify-between rounded-md border border-[#262932] bg-[#111215] p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[#262932] bg-[#1c1f26]">
                        {iconFor(node.kind)}
                      </div>
                      <span className="text-[13px] font-semibold leading-snug text-[#f3f4f6]">
                        {node.label}
                      </span>
                    </div>
                    <StatusBadge tone={statusTone(node.status)}>
                      {statusText(node.status)}
                    </StatusBadge>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#262932] pt-2.5 text-xs">
                    <span className="font-mono text-[#9ca3af]">{node.region}</span>
                    {typeof node.latencyMs === "number" && (
                      <span className="font-mono font-medium text-[#f3f4f6] tabular-nums">
                        ~{node.latencyMs}ms
                      </span>
                    )}
                  </div>
                </div>

                {idx < nodes.length - 1 && edge && (
                  <div className="flex shrink-0 items-center justify-center xl:flex-col xl:px-1">
                    <div
                      className={`inline-flex items-center gap-1.5 rounded border px-2 py-1 text-[11px] font-medium xl:flex-col xl:gap-1 xl:border-0 xl:bg-transparent xl:px-0 ${lineColor}`}
                    >
                      <ArrowDown className="h-3.5 w-3.5 xl:hidden" />
                      <ArrowRight className="hidden h-3.5 w-3.5 xl:block" />
                      <span className="text-center leading-tight xl:max-w-[96px]">
                        {edgeLabel}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* LEVEL 3: Financial Intelligence — USD-to-INR Cost Comparison */}
      <section
        id="finops"
        className="overflow-hidden rounded-lg border border-[#262932] bg-[#16181d]"
      >
        <div className="border-b border-[#262932] p-5">
          <SectionHeader
            level="03"
            title="USD-to-INR Cost Comparison"
            description="Monthly infrastructure cost modeled at ₹86.50/USD comparing current cloud setup vs India-optimized deployment."
            rightSlot={
              <StatusBadge tone="emerald" className="font-mono tabular-nums">
                Annual Savings: ₹{scan.annualSavingsInr.toLocaleString("en-IN")}/yr
              </StatusBadge>
            }
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-[13px]">
            <thead className="border-b border-[#262932] bg-[#111215] text-xs font-medium text-[#9ca3af]">
              <tr>
                <th className="px-5 py-3">Resource</th>
                <th className="px-5 py-3">Current Setup</th>
                <th className="px-5 py-3 text-right whitespace-nowrap">Current INR</th>
                <th className="px-5 py-3">India Target</th>
                <th className="px-5 py-3 text-right whitespace-nowrap">Optimized INR</th>
                <th className="px-5 py-3 text-right whitespace-nowrap">Saved/month</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#262932]">
              {scan.costBreakdown.map((row) => (
                <tr
                  key={row.resource}
                  className="transition-colors hover:bg-[#1c1f26]"
                >
                  <td className="px-5 py-3.5 font-medium text-[#f3f4f6]">
                    {row.resource}
                  </td>
                  <td className="px-5 py-3.5 text-[#9ca3af]">{row.currentSetup}</td>
                  <td className="px-5 py-3.5 text-right font-mono tabular-nums text-[#f3f4f6] whitespace-nowrap">
                    ₹{row.currentMonthlyInr.toLocaleString("en-IN")}
                  </td>
                  <td className="px-5 py-3.5 text-[#d1d5db]">{row.optimizedSetup}</td>
                  <td className="px-5 py-3.5 text-right font-mono tabular-nums text-[#f3f4f6] whitespace-nowrap">
                    ₹{row.optimizedMonthlyInr.toLocaleString("en-IN")}
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono font-semibold tabular-nums text-emerald-400 whitespace-nowrap">
                    +₹{row.monthlySavingsInr.toLocaleString("en-IN")}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t border-[#262932] bg-[#111215] text-[13px] font-semibold">
              <tr>
                <td className="px-5 py-3.5 text-[#f3f4f6]" colSpan={2}>
                  Total Estimated Monthly Infrastructure Spend
                </td>
                <td className="px-5 py-3.5 text-right font-mono tabular-nums text-[#f3f4f6] whitespace-nowrap">
                  ₹{scan.totalCurrentMonthlyInr.toLocaleString("en-IN")}
                </td>
                <td className="px-5 py-3.5 text-xs font-normal text-[#9ca3af]">
                  Mumbai / Bengaluru NVMe + Gateway Endpoints
                </td>
                <td className="px-5 py-3.5 text-right font-mono tabular-nums text-emerald-400 whitespace-nowrap">
                  ₹{scan.totalOptimizedMonthlyInr.toLocaleString("en-IN")}
                </td>
                <td className="px-5 py-3.5 text-right font-mono tabular-nums text-emerald-400 whitespace-nowrap">
                  +₹{scan.monthlySavingsInr.toLocaleString("en-IN")}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
    </div>
  );
}
