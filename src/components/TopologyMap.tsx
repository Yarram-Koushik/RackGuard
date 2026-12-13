"use client";

import { ScanResult } from "@/lib/types";
import { ArrowRight } from "lucide-react";

export function TopologyMap({
  scan,
  simulateOptimized,
}: {
  scan: ScanResult;
  simulateOptimized: boolean;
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

  const dotClass = (status: "healthy" | "warning" | "critical") => {
    if (status === "healthy") return "bg-[#10b981]";
    if (status === "warning") return "bg-[#f59e0b]";
    return "bg-[#ef4444]";
  };

  return (
    <div className="space-y-4">
      {/* Architecture & Data-Residency Flow */}
      <div className="rounded-lg border border-[#27272a] bg-[#111113] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[13px] font-semibold text-[#fafafa]">
            Architecture &amp; Data-Residency Flow
          </h2>
          <div className="flex items-center gap-2 text-[11px]">
            {simulateOptimized ? (
              <span className="rounded border border-[#10b981]/30 bg-[#10b981]/10 px-2 py-0.5 font-mono text-[#10b981]">
                India-First Active · ~{scan.optimizedIndiaRttMs}ms
              </span>
            ) : (
              <>
                <span className="rounded border border-[#ef4444]/30 bg-[#ef4444]/10 px-2 py-0.5 font-mono text-[#fca5a5]">
                  Current · ~{scan.estimatedIndiaRttMs}ms RTT
                </span>
                <span className="rounded border border-[#27272a] bg-[#18181b] px-2 py-0.5 font-mono text-[#10b981]">
                  ap-south-1 target ready
                </span>
              </>
            )}
          </div>
        </div>

        <div className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:flex lg:items-center lg:gap-1.5">
          {nodes.map((node, idx) => {
            const edge = scan.topology.edges[idx];
            const edgeLabel = simulateOptimized
              ? idx === 0
                ? `${scan.optimizedIndiaRttMs}ms`
                : idx === 1
                  ? "Private VPC"
                  : "Redacted"
              : idx === 0
                ? `${scan.estimatedIndiaRttMs}ms`
                : edge?.label || "";

            return (
              <div key={node.id} className="flex flex-1 items-center gap-1.5 min-w-0">
                <div className="w-full min-w-0 rounded-md border border-[#27272a] bg-[#18181b] px-3 py-2.5">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="truncate text-xs font-medium text-[#fafafa]">
                      {node.label}
                    </span>
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotClass(node.status)}`}
                    />
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 font-mono text-[11px] text-[#a1a1aa]">
                    <span className="truncate">{node.region}</span>
                    {typeof node.latencyMs === "number" && (
                      <span className="shrink-0 tabular-nums text-[#d4d4d8]">
                        {node.latencyMs}ms
                      </span>
                    )}
                  </div>
                </div>

                {idx < nodes.length - 1 && (
                  <div className="hidden shrink-0 flex-col items-center px-0.5 lg:flex">
                    <span className="max-w-[74px] truncate font-mono text-[10px] text-[#71717a]">
                      {edgeLabel}
                    </span>
                    <ArrowRight className="h-3 w-3 text-[#52525b]" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* USD-to-INR Cost Comparison */}
      <div className="overflow-hidden rounded-lg border border-[#27272a] bg-[#111113]">
        <div className="flex items-center justify-between border-b border-[#27272a] px-4 py-3">
          <h2 className="text-[13px] font-semibold text-[#fafafa]">
            USD-to-INR Cost Comparison
          </h2>
          <span className="font-mono text-[11px] text-[#a1a1aa] tabular-nums">
            FX: 1 USD = ₹86.50
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#27272a] bg-[#0e0e10] text-[11px] font-medium text-[#a1a1aa]">
              <tr>
                <th className="px-4 py-2.5">Resource</th>
                <th className="px-4 py-2.5">Current Setup</th>
                <th className="px-4 py-2.5 text-right">Current INR</th>
                <th className="px-4 py-2.5">India Target</th>
                <th className="px-4 py-2.5 text-right">Optimized INR</th>
                <th className="px-4 py-2.5 text-right">Saved/mo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#27272a]">
              {scan.costBreakdown.map((row) => (
                <tr
                  key={row.resource}
                  className="transition-colors hover:bg-[#18181b]"
                >
                  <td className="px-4 py-2.5 font-medium text-[#fafafa]">
                    {row.resource}
                  </td>
                  <td className="px-4 py-2.5 text-[#a1a1aa]">{row.currentSetup}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#d4d4d8]">
                    ₹{row.currentMonthlyInr.toLocaleString("en-IN")}
                  </td>
                  <td className="px-4 py-2.5 text-[#d4d4d8]">{row.optimizedSetup}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#fafafa]">
                    ₹{row.optimizedMonthlyInr.toLocaleString("en-IN")}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono font-medium tabular-nums text-[#10b981]">
                    +₹{row.monthlySavingsInr.toLocaleString("en-IN")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
