"use client";

import { useState } from "react";
import { ScanResult } from "@/lib/types";
import {
  ArrowRight,
  CheckCircle2,
  Database,
  Globe,
  Info,
  Server,
  Users,
} from "lucide-react";
import { SectionTitle, StatusPill } from "./ui/Primitives";

export function TopologyMap({
  scan,
  simulateOptimized,
  onToggleSimulate,
}: {
  scan: ScanResult;
  simulateOptimized: boolean;
  onToggleSimulate: () => void;
}) {
  const [selectedNodeId, setSelectedNodeId] = useState<string>(
    scan.topology.nodes[1]?.id || scan.topology.nodes[0]?.id || "users"
  );

  const nodes = scan.topology.nodes.map((n) => {
    if (!simulateOptimized) return n;
    if (n.kind === "compute") {
      return {
        ...n,
        region: "ap-south-1 (Mumbai / Rack'Em BLR)",
        status: "healthy" as const,
        latencyMs: scan.optimizedIndiaRttMs,
      };
    }
    if (n.kind === "database") {
      return {
        ...n,
        region: "Private VPC · India Region",
        status: "healthy" as const,
      };
    }
    if (n.kind === "external") {
      return {
        ...n,
        label: "Adaption AI & Redacted Telemetry",
        region: "PII-Masked · India Gateway",
        status: "healthy" as const,
      };
    }
    return n;
  });

  const activeNode = nodes.find((n) => n.id === selectedNodeId) || nodes[0];

  const iconFor = (kind: string) => {
    if (kind === "users") return <Users className="h-4 w-4 text-slate-700" />;
    if (kind === "compute") return <Server className="h-4 w-4 text-slate-700" />;
    if (kind === "database") return <Database className="h-4 w-4 text-slate-700" />;
    return <Globe className="h-4 w-4 text-slate-700" />;
  };

  const nodeFindings = (kind: string) => {
    if (kind === "users") {
      return scan.findings.filter((f) => f.category === "india-latency");
    }
    if (kind === "compute") {
      return scan.findings.filter(
        (f) => f.ruleId.startsWith("RG-DPDP-001") || f.ruleId.startsWith("RG-SEC-003") || f.ruleId.startsWith("RG-SEC-004") || f.ruleId.startsWith("RG-SEC-005")
      );
    }
    if (kind === "database") {
      return scan.findings.filter(
        (f) => f.ruleId.startsWith("RG-COST-002") || f.ruleId.startsWith("RG-SEC-002") || f.ruleId.startsWith("RG-COST-001")
      );
    }
    return scan.findings.filter(
      (f) => f.ruleId.startsWith("RG-DPDP-002") || f.ruleId.startsWith("RG-DPDP-003") || f.ruleId.startsWith("RG-COST-004")
    );
  };

  const totalCurrentAnnual = scan.totalCurrentMonthlyInr * 12;
  const totalOptimizedAnnual = scan.totalOptimizedMonthlyInr * 12;

  return (
    <div className="min-w-0 w-full space-y-8">
      {/* Architecture & Data Residency Canvas */}
      <section
        id="architecture"
        className="rounded-lg border border-slate-200 bg-white p-6"
      >
        <SectionTitle
          eyebrow="02 · Infrastructure & Data Residency"
          title="Architecture & Data Residency Canvas"
          subtitle="Click any infrastructure tier to inspect regional placement, DPDP Act compliance, and latency contribution."
          actions={
            <div className="inline-flex rounded-md border border-slate-200 bg-slate-100 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => simulateOptimized && onToggleSimulate()}
                className={`rounded px-3 py-1 font-medium transition-colors ${
                  !simulateOptimized
                    ? "bg-white text-slate-900 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Current Architecture
              </button>
              <button
                type="button"
                onClick={() => !simulateOptimized && onToggleSimulate()}
                className={`inline-flex items-center gap-1.5 rounded px-3 py-1 font-medium transition-colors ${
                  simulateOptimized
                    ? "bg-emerald-700 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {simulateOptimized && <CheckCircle2 className="h-3.5 w-3.5" />}
                Proposed India Target
              </button>
            </div>
          }
        />

        {/* Blueprint Canvas */}
        <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50/70 p-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {nodes.map((node, idx) => {
              const edge = scan.topology.edges[idx];
              const isSelected = activeNode?.id === node.id;
              const tone =
                node.status === "healthy"
                  ? "emerald"
                  : node.status === "warning"
                    ? "warning"
                    : "critical";
              const statusText =
                node.status === "healthy"
                  ? "India-Ready"
                  : node.status === "warning"
                    ? "Optimization Needed"
                    : "Residency / Risk";

              const nextHopLabel = simulateOptimized
                ? idx === 0
                  ? `${scan.optimizedIndiaRttMs}ms India PoP`
                  : idx === 1
                    ? "Private VPC · No NAT Tax"
                    : "PII Redacted"
                : edge?.label;

              return (
                <div key={node.id} className="flex flex-col justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedNodeId(node.id)}
                    className={`flex h-full w-full flex-col justify-between rounded-md border bg-white p-4 text-left transition-colors ${
                      isSelected
                        ? "border-slate-900 ring-1 ring-slate-900/15"
                        : "border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-slate-200 bg-slate-50">
                            {iconFor(node.kind)}
                          </div>
                          <div>
                            <div className="font-mono text-[11px] text-slate-400">
                              TIER 0{idx + 1}
                            </div>
                            <div className="text-sm font-semibold leading-snug text-slate-900">
                              {node.label}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <StatusPill tone={tone}>{statusText}</StatusPill>
                        {typeof node.latencyMs === "number" && (
                          <span className="font-mono text-xs font-medium text-slate-700 tabular-nums">
                            ~{node.latencyMs}ms RTT
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
                      <span className="font-mono">{node.region}</span>
                    </div>
                  </button>

                  {idx < nodes.length - 1 && nextHopLabel && (
                    <div className="flex items-center gap-1.5 px-1 text-[11px] font-medium text-slate-500">
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span>Next hop: {nextHopLabel}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Contextual Selected Node Inspector Strip */}
          {activeNode && (
            <div className="mt-5 rounded-md border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Info className="h-4 w-4 text-slate-500" />
                  <span className="text-sm font-semibold text-slate-900">
                    {activeNode.label}
                  </span>
                  <span className="font-mono text-xs text-slate-500">
                    ({activeNode.region})
                  </span>
                </div>
                <span className="text-xs text-slate-500">
                  {simulateOptimized
                    ? "Simulated India-first target active"
                    : "Current scanned deployment"}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 text-xs sm:grid-cols-3">
                <div>
                  <div className="text-slate-500">Data Residency Status</div>
                  <div className="mt-1 font-medium text-slate-900">
                    {activeNode.status === "healthy"
                      ? "Compliant · Domestic India traffic / storage"
                      : "Cross-border exposure under DPDP Act 2023 §16"}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Linked Audit Findings</div>
                  <div className="mt-1 font-medium text-slate-900">
                    {nodeFindings(activeNode.kind).length > 0
                      ? Array.from(
                          new Set(nodeFindings(activeNode.kind).map((f) => f.ruleId))
                        ).join(", ")
                      : "No direct rule violations in this tier"}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Proposed India Target</div>
                  <div className="mt-1 font-medium text-emerald-700">
                    {activeNode.kind === "users"
                      ? `Edge TLS termination (~${scan.optimizedIndiaRttMs}ms RTT)`
                      : activeNode.kind === "compute"
                        ? "ap-south-1 / Rack'Em Bengaluru NVMe"
                        : activeNode.kind === "database"
                          ? "Private VPC Postgres + Gateway Endpoints"
                          : "Adaption AI + Deterministic PII Redactor"}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Financial Intelligence: USD-to-INR Cost Comparison */}
      <section
        id="finops"
        className="min-w-0 max-w-full overflow-hidden rounded-lg border border-slate-200 bg-white"
      >
        <div className="border-b border-slate-200 p-6">
          <SectionTitle
            eyebrow="03 · Financial Intelligence"
            title="USD-to-INR Infrastructure Spend Analysis"
            subtitle="Resource-level monthly and annualized cost comparison modeled at ₹86.50/USD."
          />

          {/* Summary Bar (Typographic, divided by hairlines) */}
          <div className="mt-5 grid grid-cols-1 divide-y divide-slate-200 rounded-md border border-slate-200 bg-slate-50/70 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="px-4 py-3">
              <div className="text-xs text-slate-500">Current Annual Run Rate</div>
              <div className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                ₹{totalCurrentAnnual.toLocaleString("en-IN")}/yr
              </div>
            </div>
            <div className="px-4 py-3">
              <div className="text-xs text-slate-500">India-Optimized Run Rate</div>
              <div className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                ₹{totalOptimizedAnnual.toLocaleString("en-IN")}/yr
              </div>
            </div>
            <div className="px-4 py-3">
              <div className="text-xs text-slate-500">Projected Annual Savings</div>
              <div className="mt-1 font-mono text-lg font-semibold text-emerald-700 tabular-nums">
                +₹{scan.annualSavingsInr.toLocaleString("en-IN")}/yr
              </div>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-6 py-3">Resource</th>
                <th className="px-6 py-3">Current Setup</th>
                <th className="px-6 py-3 text-right whitespace-nowrap">Current / mo</th>
                <th className="px-6 py-3">India Target</th>
                <th className="px-6 py-3 text-right whitespace-nowrap">Target / mo</th>
                <th className="px-6 py-3 text-right whitespace-nowrap">Monthly Savings</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {scan.costBreakdown.map((row) => {
                const sharePct =
                  scan.totalCurrentMonthlyInr > 0
                    ? Math.round((row.currentMonthlyInr / scan.totalCurrentMonthlyInr) * 100)
                    : 0;
                return (
                  <tr
                    key={row.resource}
                    className="transition-colors hover:bg-slate-50/80"
                  >
                    <td className="px-6 py-4">
                      <div className="font-medium text-slate-900">{row.resource}</div>
                      <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                        <div className="h-1 w-16 overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full rounded-full bg-slate-700"
                            style={{ width: `${sharePct}%` }}
                          />
                        </div>
                        <span className="font-mono tabular-nums">{sharePct}% of spend</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-600">
                      {row.currentSetup}
                    </td>
                    <td className="px-6 py-4 text-right font-mono text-sm text-slate-900 tabular-nums whitespace-nowrap">
                      ₹{row.currentMonthlyInr.toLocaleString("en-IN")}
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-700">
                      {row.optimizedSetup}
                    </td>
                    <td className="px-6 py-4 text-right font-mono text-sm text-slate-900 tabular-nums whitespace-nowrap">
                      ₹{row.optimizedMonthlyInr.toLocaleString("en-IN")}
                    </td>
                    <td className="px-6 py-4 text-right font-mono text-sm font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                      +₹{row.monthlySavingsInr.toLocaleString("en-IN")}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="border-t border-slate-200 bg-slate-50 text-sm font-semibold">
              <tr>
                <td className="px-6 py-3.5 text-slate-900" colSpan={2}>
                  Total Monthly Infrastructure Expenditure
                </td>
                <td className="px-6 py-3.5 text-right font-mono text-slate-900 tabular-nums whitespace-nowrap">
                  ₹{scan.totalCurrentMonthlyInr.toLocaleString("en-IN")}
                </td>
                <td className="px-6 py-3.5 text-xs font-normal text-slate-500">
                  India-first right-sized architecture
                </td>
                <td className="px-6 py-3.5 text-right font-mono text-emerald-700 tabular-nums whitespace-nowrap">
                  ₹{scan.totalOptimizedMonthlyInr.toLocaleString("en-IN")}
                </td>
                <td className="px-6 py-3.5 text-right font-mono text-emerald-700 tabular-nums whitespace-nowrap">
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
