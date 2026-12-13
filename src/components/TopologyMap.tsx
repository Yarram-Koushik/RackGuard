"use client";

import { useState } from "react";
import { Finding, ScanResult, Severity } from "@/lib/types";
import {
  AlertTriangle,
  ArrowRight,
  Database,
  Globe,
  Server,
  Users,
} from "lucide-react";
import { InfoPopover, SectionHeader, StatusChip, Tone } from "./ui/Primitives";

function severityToTone(sev?: Severity): Tone {
  if (sev === "critical") return "critical";
  if (sev === "high") return "high";
  if (sev === "medium") return "medium";
  return "neutral";
}

function findingsForTier(kind: string, findings: Finding[]): Finding[] {
  if (kind === "users") {
    return findings.filter((f) => f.category === "india-latency");
  }
  if (kind === "compute") {
    return findings.filter(
      (f) =>
        f.ruleId === "RG-DPDP-001" ||
        f.ruleId === "RG-SEC-001" ||
        f.ruleId === "RG-SEC-003" ||
        f.ruleId === "RG-SEC-004" ||
        f.ruleId === "RG-SEC-005"
    );
  }
  if (kind === "database") {
    return findings.filter(
      (f) =>
        f.ruleId === "RG-COST-001" ||
        f.ruleId === "RG-COST-002" ||
        f.ruleId === "RG-COST-003" ||
        f.ruleId === "RG-SEC-002"
    );
  }
  return findings.filter(
    (f) =>
      f.ruleId === "RG-DPDP-002" ||
      f.ruleId === "RG-DPDP-003" ||
      f.ruleId === "RG-COST-004"
  );
}

function tierSpecificChip(
  kind: string,
  status: "healthy" | "warning" | "critical",
  linked: Finding[],
  simulated: boolean
): { label: string; tone: Tone } {
  if (simulated || status === "healthy") {
    return { label: "India-resident", tone: "positive" };
  }
  const top = linked[0];
  if (!top) {
    return { label: "Review placement", tone: "medium" };
  }
  if (top.ruleId === "RG-DPDP-001") {
    return { label: "Cross-border · DPDP §16", tone: severityToTone(top.severity) };
  }
  if (top.ruleId === "RG-SEC-002") {
    return { label: "Exposed port · DPDP §8(5)", tone: severityToTone(top.severity) };
  }
  if (top.ruleId === "RG-DPDP-002") {
    return { label: "PII telemetry · DPDP §8(5)", tone: severityToTone(top.severity) };
  }
  if (top.ruleId === "RG-DPDP-003") {
    return { label: "Foreign telemetry · DPDP §16", tone: severityToTone(top.severity) };
  }
  if (top.ruleId === "RG-COST-002") {
    return { label: "Overprovisioned RDS", tone: severityToTone(top.severity) };
  }
  return { label: top.ruleId, tone: severityToTone(top.severity) };
}

function splitResourceSetup(text: string): { main: string; detail: string | null } {
  const idx = text.indexOf("(");
  if (idx > 0 && text.endsWith(")")) {
    return {
      main: text.slice(0, idx).trim(),
      detail: text.slice(idx + 1, -1).trim(),
    };
  }
  return { main: text, detail: null };
}

export function TopologyMap({
  scan,
  simulateOptimized,
  onToggleSimulate,
  onSelectFinding,
  loading = false,
}: {
  scan: ScanResult;
  simulateOptimized: boolean;
  onToggleSimulate: () => void;
  onSelectFinding: (findingId: string) => void;
  loading?: boolean;
}) {
  const [selectedNodeId, setSelectedNodeId] = useState<string>(
    scan.topology.nodes[1]?.id || scan.topology.nodes[0]?.id || "users"
  );

  if (loading) {
    return (
      <div className="space-y-8">
        <div className="h-72 animate-pulse rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--bg-card)]" />
        <div className="h-80 animate-pulse rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--bg-card)]" />
      </div>
    );
  }

  const nodes = scan.topology.nodes.map((n) => {
    if (!simulateOptimized) return n;
    if (n.kind === "compute") {
      return {
        ...n,
        region: "ap-south-1",
        status: "healthy" as const,
        latencyMs: scan.optimizedIndiaRttMs,
      };
    }
    if (n.kind === "database") {
      return {
        ...n,
        region: "ap-south-1 (vpc)",
        status: "healthy" as const,
      };
    }
    if (n.kind === "external") {
      return {
        ...n,
        label: "Adaption AI + PII Redactor",
        region: "india-gateway",
        status: "healthy" as const,
      };
    }
    return n;
  });

  const activeNode = nodes.find((n) => n.id === selectedNodeId) || nodes[0];
  const outsideIndiaCount = nodes.filter(
    (n) => n.kind !== "users" && n.status !== "healthy"
  ).length;
  const totalNonUserTiers = Math.max(1, nodes.filter((n) => n.kind !== "users").length);

  const iconFor = (kind: string) => {
    if (kind === "users") return <Users className="h-4 w-4 text-[var(--text-secondary)]" />;
    if (kind === "compute") return <Server className="h-4 w-4 text-[var(--text-secondary)]" />;
    if (kind === "database") return <Database className="h-4 w-4 text-[var(--text-secondary)]" />;
    return <Globe className="h-4 w-4 text-[var(--text-secondary)]" />;
  };

  const totalCurrentAnnual = scan.totalCurrentMonthlyInr * 12;
  const totalOptimizedAnnual = scan.totalOptimizedMonthlyInr * 12;

  return (
    <div className="min-w-0 w-full space-y-8">
      {/* 5.3 Architecture and Data Residency (No outer card border) */}
      <section id="architecture" className="space-y-4">
        <SectionHeader
          title="Architecture and data residency"
          description="Select an infrastructure tier to inspect regional placement, DPDP Act obligations, and linked findings."
          actions={
            <div className="inline-flex h-10 items-center rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--bg-card)] p-1 text-xs font-medium">
              <button
                type="button"
                onClick={() => simulateOptimized && onToggleSimulate()}
                className={`h-8 rounded-[var(--radius-chip)] px-3 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] ${
                  !simulateOptimized
                    ? "bg-[var(--brand-primary)] text-white"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                Current
              </button>
              <button
                type="button"
                onClick={() => !simulateOptimized && onToggleSimulate()}
                className={`h-8 rounded-[var(--radius-chip)] px-3 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] ${
                  simulateOptimized
                    ? "bg-[var(--brand-primary)] text-white"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                Proposed
              </button>
            </div>
          }
        />

        {/* Single section-level residency callout */}
        <div
          className={`flex items-center gap-2 rounded-[var(--radius-control)] border px-4 py-2.5 text-sm font-medium ${
            outsideIndiaCount > 0
              ? "border-orange-200 bg-[var(--sev-high-bg)] text-[var(--sev-high-fg)]"
              : "border-emerald-200 bg-[var(--positive-bg)] text-[var(--positive-fg)]"
          }`}
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {outsideIndiaCount > 0
              ? `${outsideIndiaCount} of ${totalNonUserTiers} infrastructure tiers operate outside India`
              : `All ${totalNonUserTiers} infrastructure tiers operate inside India`}
          </span>
        </div>

        {/* 4 Equal-Height Tier Cards with Identical Row Structure */}
        <div className="grid grid-cols-1 gap-4 transition-opacity duration-150 md:grid-cols-2 xl:grid-cols-4">
          {nodes.map((node, idx) => {
            const edge = scan.topology.edges[idx];
            const linked = findingsForTier(node.kind, scan.findings);
            const chip = tierSpecificChip(node.kind, node.status, linked, simulateOptimized);
            const isSelected = activeNode?.id === node.id;

            const latencyDisplay =
              typeof node.latencyMs === "number"
                ? `~${node.latencyMs} ms`
                : node.kind === "users"
                  ? "Origin"
                  : "—";

            const nextHopText =
              idx < nodes.length - 1
                ? simulateOptimized
                  ? idx === 0
                    ? `${scan.optimizedIndiaRttMs} ms domestic`
                    : idx === 1
                      ? "Private VPC link"
                      : "PII redacted"
                  : edge?.label || "—"
                : "Terminal sink";

            return (
              <button
                key={node.id}
                type="button"
                onClick={() => setSelectedNodeId(node.id)}
                className={`flex h-full w-full flex-col justify-between rounded-[var(--radius-card)] p-5 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] ${
                  isSelected
                    ? "border-2 border-[var(--brand-primary)] bg-[var(--brand-tint)]"
                    : "border border-[var(--border-default)] bg-[var(--bg-card)] hover:border-[var(--border-strong)]"
                }`}
              >
                {/* Row 1: Icon + Tier name */}
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--bg-subtle)]">
                    {iconFor(node.kind)}
                  </div>
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    {node.label}
                  </span>
                </div>

                {/* Row 2: Specific status chip + latency */}
                <div className="mt-4 flex items-center justify-between gap-2">
                  <StatusChip tone={chip.tone}>{chip.label}</StatusChip>
                  <span className="text-xs font-medium text-[var(--text-secondary)] tabular-nums whitespace-nowrap">
                    {latencyDisplay}
                  </span>
                </div>

                {/* Row 3: Hairline divider */}
                <div className="my-3.5 border-t border-[var(--border-default)]" />

                {/* Row 4: Region (mono) */}
                <div className="font-mono text-xs text-[var(--text-primary)] whitespace-nowrap">
                  {node.region}
                </div>

                {/* Row 5: Next-hop line inside the card */}
                <div className="mt-2 flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                  <span>{nextHopText}</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Detail Panel without nested bordered inner card */}
        {activeNode && (
          <div className="rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--bg-card)] p-6">
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              <div>
                <div className="text-[13px] font-medium text-[var(--text-secondary)]">
                  Data residency status
                </div>
                <p className="mt-1.5 text-sm font-medium text-[var(--text-primary)]">
                  {activeNode.status === "healthy"
                    ? "Compliant · Domestic India placement"
                    : "Cross-border exposure · Review under DPDP Act §16"}
                </p>
              </div>

              <div>
                <div className="text-[13px] font-medium text-[var(--text-secondary)]">
                  Linked audit findings
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {findingsForTier(activeNode.kind, scan.findings).length > 0 ? (
                    findingsForTier(activeNode.kind, scan.findings).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => onSelectFinding(f.id)}
                        className="rounded-[var(--radius-chip)] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-xs font-medium text-[var(--brand-primary)] transition-colors hover:border-[var(--brand-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
                      >
                        {f.id}
                      </button>
                    ))
                  ) : (
                    <span className="text-sm text-[var(--text-muted)]">
                      No direct violations in this tier
                    </span>
                  )}
                </div>
              </div>

              <div>
                <div className="text-[13px] font-medium text-[var(--text-secondary)]">
                  Proposed India target
                </div>
                <button
                  type="button"
                  onClick={() => !simulateOptimized && onToggleSimulate()}
                  className="mt-1.5 text-left text-sm font-medium text-[var(--brand-primary)] hover:text-[var(--brand-hover)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
                >
                  {activeNode.kind === "users"
                    ? `Edge TLS termination (~${scan.optimizedIndiaRttMs} ms RTT)`
                    : activeNode.kind === "compute"
                      ? "Mumbai (ap-south-1) or Bengaluru NVMe cluster"
                      : activeNode.kind === "database"
                        ? "Private VPC Postgres + Gateway Endpoints"
                        : "Adaption AI + Deterministic PII Redactor"}
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 5.4 USD-to-INR Spend Analysis */}
      <section id="finops" className="space-y-4">
        <SectionHeader
          title="USD-to-INR spend analysis"
          description="Estimated monthly and annualized expenditure comparing current infrastructure against India-hosted targets."
        />

        {/* 3 Separate Stat Cards (identical anatomy to 5.2) */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="flex flex-col justify-between rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--bg-card)] p-6">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-medium text-[var(--text-secondary)]">
                Current annual run rate
              </span>
              <StatusChip tone="neutral">Estimated</StatusChip>
            </div>
            <div className="mt-3 text-3xl font-semibold tracking-tight text-[var(--text-primary)] tabular-nums">
              ₹{totalCurrentAnnual.toLocaleString("en-IN")}
              <span className="ml-1 text-base font-normal text-[var(--text-muted)]">
                /yr
              </span>
            </div>
            <p className="mt-2 text-xs text-[var(--text-secondary)] tabular-nums">
              ₹{scan.totalCurrentMonthlyInr.toLocaleString("en-IN")}/mo at ₹86.50/USD
            </p>
          </div>

          <div className="flex flex-col justify-between rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--bg-card)] p-6">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-medium text-[var(--text-secondary)]">
                Optimized annual run rate
              </span>
              <StatusChip tone="neutral">Estimated</StatusChip>
            </div>
            <div className="mt-3 text-3xl font-semibold tracking-tight text-[var(--text-primary)] tabular-nums">
              ₹{totalOptimizedAnnual.toLocaleString("en-IN")}
              <span className="ml-1 text-base font-normal text-[var(--text-muted)]">
                /yr
              </span>
            </div>
            <p className="mt-2 text-xs text-[var(--text-secondary)] tabular-nums">
              ₹{scan.totalOptimizedMonthlyInr.toLocaleString("en-IN")}/mo right-sized India target
            </p>
          </div>

          <div className="flex flex-col justify-between rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--bg-card)] p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <span className="text-[13px] font-medium text-[var(--text-secondary)]">
                  Estimated annual savings
                </span>
                <InfoPopover
                  label="Annual savings basis"
                  content="Assumes full migration from USD-billed multi-AZ/NAT resources to single-AZ India or flat-bandwidth NVMe tiers. Not a 1:1 HA equivalence."
                />
              </div>
              <StatusChip tone="positive">Estimated</StatusChip>
            </div>
            <div className="mt-3 text-3xl font-semibold tracking-tight text-[var(--positive-fg)] tabular-nums">
              +₹{scan.annualSavingsInr.toLocaleString("en-IN")}
              <span className="ml-1 text-base font-normal text-[var(--text-muted)]">
                /yr
              </span>
            </div>
            <p className="mt-2 text-xs text-[var(--text-secondary)] tabular-nums">
              ₹{scan.monthlySavingsInr.toLocaleString("en-IN")}/mo projected reduction
            </p>
          </div>
        </div>

        {/* Fixed-width FinOps Comparison Table */}
        <div className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--bg-card)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] table-fixed text-left text-sm">
              <thead className="sticky top-0 border-b border-[var(--border-default)] bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text-secondary)]">
                <tr>
                  <th className="w-[24%] px-6 py-3.5">Resource</th>
                  <th className="w-[22%] px-6 py-3.5">Current setup</th>
                  <th className="w-[10%] px-6 py-3.5 text-right whitespace-nowrap">
                    Current/mo
                  </th>
                  <th className="w-[24%] px-6 py-3.5">India target</th>
                  <th className="w-[10%] px-6 py-3.5 text-right whitespace-nowrap">
                    Target/mo
                  </th>
                  <th className="w-[10%] px-6 py-3.5 text-right whitespace-nowrap">
                    Savings
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)]">
                {scan.costBreakdown.map((row) => {
                  const sharePct =
                    scan.totalCurrentMonthlyInr > 0
                      ? Math.round((row.currentMonthlyInr / scan.totalCurrentMonthlyInr) * 100)
                      : 0;
                  const cur = splitResourceSetup(row.currentSetup);
                  const opt = splitResourceSetup(row.optimizedSetup);
                  return (
                    <tr
                      key={row.resource}
                      className="h-16 transition-colors duration-150 hover:bg-[var(--bg-subtle)]"
                    >
                      <td className="px-6 py-3">
                        <div className="font-medium text-[var(--text-primary)]">
                          {row.resource}
                        </div>
                        <div className="mt-1.5 flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                          <div className="h-1 w-16 shrink-0 overflow-hidden rounded-full bg-[var(--border-default)]">
                            <div
                              className="h-full rounded-full bg-[var(--text-secondary)]"
                              style={{ width: `${sharePct}%` }}
                            />
                          </div>
                          <span className="tabular-nums">{sharePct}%</span>
                        </div>
                      </td>

                      <td className="px-6 py-3 text-xs">
                        <div className="font-medium text-[var(--text-primary)]">
                          {cur.main}
                        </div>
                        {cur.detail && (
                          <div className="mt-0.5 font-mono text-xs text-[var(--text-muted)] whitespace-nowrap">
                            {cur.detail}
                          </div>
                        )}
                      </td>

                      <td className="px-6 py-3 text-right font-medium text-[var(--text-primary)] tabular-nums whitespace-nowrap">
                        ₹{row.currentMonthlyInr.toLocaleString("en-IN")}
                      </td>

                      <td className="px-6 py-3 text-xs">
                        <div className="font-medium text-[var(--text-primary)]">
                          {opt.main}
                        </div>
                        {opt.detail && (
                          <div className="mt-0.5 text-xs text-[var(--text-muted)]">
                            {opt.detail}
                          </div>
                        )}
                      </td>

                      <td className="px-6 py-3 text-right font-semibold text-[var(--text-primary)] tabular-nums whitespace-nowrap">
                        ₹{row.optimizedMonthlyInr.toLocaleString("en-IN")}
                      </td>

                      <td className="px-6 py-3 text-right font-semibold text-[var(--positive-fg)] tabular-nums whitespace-nowrap">
                        +₹{row.monthlySavingsInr.toLocaleString("en-IN")}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="border-t-2 border-[var(--border-default)] bg-[var(--bg-subtle)] text-sm font-semibold">
                <tr className="h-14">
                  <td className="px-6 py-3 text-[var(--text-primary)]" colSpan={2}>
                    Total estimated monthly spend
                  </td>
                  <td className="px-6 py-3 text-right text-[var(--text-primary)] tabular-nums whitespace-nowrap">
                    ₹{scan.totalCurrentMonthlyInr.toLocaleString("en-IN")}
                  </td>
                  <td className="px-6 py-3 text-xs font-normal text-[var(--text-secondary)]">
                    India-optimized architecture (estimated)
                  </td>
                  <td className="px-6 py-3 text-right text-[var(--text-primary)] tabular-nums whitespace-nowrap">
                    ₹{scan.totalOptimizedMonthlyInr.toLocaleString("en-IN")}
                  </td>
                  <td className="px-6 py-3 text-right text-[var(--positive-fg)] tabular-nums whitespace-nowrap">
                    +₹{scan.monthlySavingsInr.toLocaleString("en-IN")}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          <div className="border-t border-[var(--border-default)] bg-[var(--bg-subtle)] px-6 py-3 text-xs text-[var(--text-secondary)]">
            Basis: FX rate ₹86.50/USD · Public list pricing (Dec 2026) · Target tiers compare single-AZ India Postgres and flat-bandwidth NVMe VPS against managed AWS NAT/Multi-AZ RDS (verify HA, automated backups, and patching SLAs before migrating).
          </div>
        </div>
      </section>
    </div>
  );
}
