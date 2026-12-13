"use client";

import { useMemo, useState } from "react";
import { FileInput, Finding, Severity } from "@/lib/types";
import { CheckCircle2, ChevronDown, ChevronRight, Code2, Play, Plus, Search } from "lucide-react";
import { SectionHeader, SeverityBadge, StatusChip } from "./ui/Primitives";

type MutuallyExclusiveCat =
  | "all"
  | "residency"
  | "privacy"
  | "security"
  | "cost"
  | "latency";

const CATEGORY_TABS: { id: MutuallyExclusiveCat; label: string }[] = [
  { id: "all", label: "All" },
  { id: "residency", label: "Data residency" },
  { id: "privacy", label: "DPDP privacy" },
  { id: "security", label: "Security" },
  { id: "cost", label: "INR cost" },
  { id: "latency", label: "Latency" },
];

const SEVERITIES: Severity[] = ["critical", "high", "medium", "low"];

const SEV_RANK: Record<Severity, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

const LEFT_BORDER_FOR_SEV: Record<Severity, string> = {
  critical: "border-l-[3px] border-l-[var(--sev-critical-fg)]",
  high: "border-l-[3px] border-l-[var(--sev-high-fg)]",
  medium: "border-l-[3px] border-l-[var(--sev-medium-fg)]",
  low: "border-l-[3px] border-l-[var(--sev-low-fg)]",
};

function classifyExclusive(f: Finding): Exclude<MutuallyExclusiveCat, "all"> {
  if (f.category === "cost-egress") return "cost";
  if (f.category === "india-latency") return "latency";
  if (f.category === "security-reliability") return "security";
  if (f.ruleId === "RG-DPDP-001" || f.ruleId === "RG-DPDP-003") return "residency";
  return "privacy";
}

function formatImpactCell(f: Finding, rttMs: number, optRttMs: number): { text: string; positive: boolean } {
  if (f.monthlyInrImpact > 0) {
    return { text: `+₹${f.monthlyInrImpact.toLocaleString("en-IN")}/mo`, positive: true };
  }
  if (f.category === "india-latency") {
    return { text: `~${rttMs} → ${optRttMs} ms`, positive: true };
  }
  if (f.dpdpClause?.includes("§16")) {
    return { text: "DPDP §16", positive: false };
  }
  if (f.dpdpClause?.includes("§8(5)")) {
    return { text: "DPDP §8(5)", positive: false };
  }
  return { text: "Hardening", positive: false };
}

export function FindingsLedger({
  findings,
  files,
  estimatedIndiaRttMs,
  optimizedIndiaRttMs,
  selectedFile,
  focusedFindingId,
  onSelectFile,
  onFilesChange,
  onRescan,
  loading = false,
}: {
  findings: Finding[];
  files: FileInput[];
  estimatedIndiaRttMs: number;
  optimizedIndiaRttMs: number;
  selectedFile: string;
  focusedFindingId: string | null;
  onSelectFile: (path: string) => void;
  onFilesChange: (next: FileInput[]) => void;
  onRescan: () => void;
  loading?: boolean;
}) {
  const [categoryFilter, setCategoryFilter] = useState<MutuallyExclusiveCat>("all");
  const [selectedSeverities, setSelectedSeverities] = useState<Set<Severity>>(new Set());
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(findings[0]?.id ?? null);
  const [showInspector, setShowInspector] = useState(false);
  const [highlightLine, setHighlightLine] = useState<number | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [newFileName, setNewFileName] = useState("");

  const effectiveExpandedId = focusedFindingId ?? expandedId;

  const sortedFindings = useMemo(() => {
    return [...findings].sort((a, b) => {
      const rankDiff = SEV_RANK[a.severity] - SEV_RANK[b.severity];
      if (rankDiff !== 0) return rankDiff;
      return b.monthlyInrImpact - a.monthlyInrImpact;
    });
  }, [findings]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sortedFindings.filter((f) => {
      if (categoryFilter !== "all" && classifyExclusive(f) !== categoryFilter) {
        return false;
      }
      if (selectedSeverities.size > 0 && !selectedSeverities.has(f.severity)) {
        return false;
      }
      if (q) {
        const hay = `${f.id} ${f.ruleId} ${f.title} ${f.file} ${f.dpdpClause || ""} ${f.snippet}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sortedFindings, categoryFilter, selectedSeverities, searchQuery]);

  const toggleSeverity = (sev: Severity) => {
    setSelectedSeverities((prev) => {
      const next = new Set(prev);
      if (next.has(sev)) next.delete(sev);
      else next.add(sev);
      return next;
    });
  };

  if (loading) {
    return (
      <section id="findings" className="space-y-4">
        <div className="h-7 w-48 animate-pulse rounded bg-[var(--border-default)]" />
        <div className="h-96 animate-pulse rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--bg-card)]" />
      </section>
    );
  }

  const activeFileObj =
    files.find((f) => f.path === selectedFile) || files[0] || { path: "", content: "" };

  const lineFindings = new Map<number, Finding[]>();
  for (const f of findings) {
    if (f.file === activeFileObj.path) {
      const arr = lineFindings.get(f.line) || [];
      arr.push(f);
      lineFindings.set(f.line, arr);
    }
  }

  const getContextLines = (filePath: string, targetLine: number) => {
    const fileObj = files.find((item) => item.path === filePath);
    if (!fileObj) return null;
    const allLines = fileObj.content.split(/\r?\n/);
    const startIdx = Math.max(0, targetLine - 4);
    const endIdx = Math.min(allLines.length, targetLine + 3);
    return allLines.slice(startIdx, endIdx).map((text, offset) => ({
      lineNo: startIdx + offset + 1,
      text,
      isTarget: startIdx + offset + 1 === targetLine,
    }));
  };

  const handleAddFile = () => {
    const trimmed = newFileName.trim();
    if (!trimmed) return;
    onFilesChange([...files, { path: trimmed, content: "# Paste config or code here\n" }]);
    onSelectFile(trimmed);
    setShowInspector(true);
    setIsEditing(true);
    setNewFileName("");
  };

  return (
    <section id="findings" className="space-y-4">
      <SectionHeader
        title="Findings ledger"
        description="Line-level audit findings sorted by severity and financial impact across all scanned files."
        actions={
          <button
            type="button"
            onClick={() => setShowInspector((v) => !v)}
            className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--bg-card)] px-3.5 text-sm font-medium text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--border-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
          >
            <Code2 className="h-4 w-4 text-[var(--text-secondary)]" />
            {showInspector ? "Hide source inspector" : "Open source inspector"}
          </button>
        }
      />

      <div className="min-w-0 max-w-full overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--bg-card)]">
        {/* Merged Single Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-default)] px-6 pt-3">
          {/* Left: Category underline-tabs */}
          <div className="flex flex-wrap items-center gap-5">
            {CATEGORY_TABS.map((tab) => {
              const count =
                tab.id === "all"
                  ? findings.length
                  : findings.filter((f) => classifyExclusive(f) === tab.id).length;
              const active = categoryFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategoryFilter(tab.id)}
                  className={`inline-flex items-center gap-1.5 border-b-2 pb-3 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] ${
                    active
                      ? "border-[var(--brand-primary)] text-[var(--brand-primary)]"
                      : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="text-xs font-normal text-[var(--text-muted)] tabular-nums">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right: Severity multi-select chips + Search + Showing N of M */}
          <div className="flex flex-wrap items-center gap-2 pb-3">
            {SEVERITIES.map((sev) => {
              const count = findings.filter((f) => f.severity === sev).length;
              const selected = selectedSeverities.has(sev);
              const label = sev.charAt(0).toUpperCase() + sev.slice(1);
              return (
                <button
                  key={sev}
                  type="button"
                  onClick={() => toggleSeverity(sev)}
                  aria-pressed={selected}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-chip)] border px-2.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] ${
                    selected
                      ? "border-[var(--brand-primary)] bg-[var(--brand-tint)] text-[var(--brand-primary)]"
                      : "border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  <span>{label}</span>
                  <span className="tabular-nums">{count}</span>
                </button>
              );
            })}

            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter file, rule, text..."
                aria-label="Search findings"
                className="h-8 w-44 rounded-[var(--radius-chip)] border border-[var(--border-default)] bg-[var(--bg-card)] pl-8 pr-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]/20"
              />
            </div>

            <span className="text-xs text-[var(--text-muted)] tabular-nums">
              Showing {filtered.length} of {findings.length}
            </span>
          </div>
        </div>

        {/* Table / List Hybrid */}
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-12 text-sm text-[var(--text-secondary)]">
            <CheckCircle2 className="h-5 w-5 text-[var(--positive-fg)]" />
            <span>No findings match the current category, severity, or search filter.</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <div className="min-w-[820px] divide-y divide-[var(--border-default)]">
              <div className="grid grid-cols-12 gap-3 bg-[var(--bg-subtle)] px-6 py-3 text-xs font-semibold text-[var(--text-secondary)]">
                <div className="col-span-2">Finding</div>
                <div className="col-span-2">Severity</div>
                <div className="col-span-4">Violation &amp; resource</div>
                <div className="col-span-2">Location</div>
                <div className="col-span-2 text-right">Impact</div>
              </div>

              {filtered.map((f) => {
                const isOpen = effectiveExpandedId === f.id;
                const impact = formatImpactCell(
                  f,
                  estimatedIndiaRttMs,
                  optimizedIndiaRttMs
                );
                const contextLines = isOpen ? getContextLines(f.file, f.line) : null;

                return (
                  <div
                    key={f.id}
                    className={isOpen ? LEFT_BORDER_FOR_SEV[f.severity] : ""}
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedId(isOpen ? null : f.id)}
                      aria-expanded={isOpen}
                      className="grid w-full grid-cols-12 items-center gap-3 px-6 py-4 text-left text-sm transition-colors duration-150 hover:bg-[var(--bg-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--brand-primary)]"
                    >
                      <div className="col-span-2 flex items-center gap-2">
                        {isOpen ? (
                          <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                        ) : (
                          <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                        )}
                        <div>
                          <div className="font-mono text-xs font-semibold text-[var(--text-primary)]">
                            {f.id}
                          </div>
                          <div className="font-mono text-xs text-[var(--text-muted)]">
                            {f.ruleId}
                          </div>
                        </div>
                      </div>

                      <div className="col-span-2">
                        <SeverityBadge severity={f.severity} />
                      </div>

                      <div className="col-span-4 pr-2">
                        <div className="font-medium text-[var(--text-primary)]">
                          {f.title}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                          <span>{f.dpdpClause || "Infrastructure compliance check"}</span>
                          {f.isPlaceholder && (
                            <StatusChip tone="neutral">Likely placeholder</StatusChip>
                          )}
                        </div>
                      </div>

                      <div className="col-span-2">
                        <span className="inline-block rounded-[var(--radius-chip)] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-xs text-[var(--text-primary)]">
                          {f.file}:{f.line}
                        </span>
                      </div>

                      <div className="col-span-2 text-right">
                        <span
                          className={`text-xs font-semibold tabular-nums whitespace-nowrap ${
                            impact.positive
                              ? "text-[var(--positive-fg)]"
                              : "text-[var(--text-secondary)]"
                          }`}
                        >
                          {impact.text}
                        </span>
                        <div className="mt-0.5 text-xs text-[var(--text-muted)]">
                          Confidence: {f.confidence || "High"}
                        </div>
                      </div>
                    </button>

                    {isOpen && (
                      <div className="space-y-4 border-t border-[var(--border-default)] bg-[var(--bg-subtle)] px-6 py-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)]">
                            <span>
                              Affected file:{" "}
                              <span className="font-mono font-medium text-[var(--text-primary)]">
                                {f.file}:{f.line}
                              </span>
                            </span>
                            <StatusChip tone="neutral">
                              Confidence: {f.confidence || "High"}
                            </StatusChip>
                            {f.isPlaceholder && (
                              <StatusChip tone="medium">Likely placeholder</StatusChip>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              onSelectFile(f.file);
                              setHighlightLine(f.line);
                              setShowInspector(true);
                              setIsEditing(false);
                            }}
                            className="text-xs font-semibold text-[var(--brand-primary)] hover:text-[var(--brand-hover)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
                          >
                            Open in Source Inspector →
                          </button>
                        </div>

                        {/* Code block with +/-3 context lines & true line numbers */}
                        <div className="overflow-x-auto rounded-[var(--radius-control)] bg-[var(--code-surface)] py-3 font-mono text-xs leading-6 text-slate-200">
                          {contextLines ? (
                            contextLines.map((ctx) => (
                              <div
                                key={ctx.lineNo}
                                className={`flex px-4 ${
                                  ctx.isTarget
                                    ? "border-l-2 border-red-400 bg-[var(--diff-del-bg)] text-white"
                                    : "border-l-2 border-transparent text-slate-300"
                                }`}
                              >
                                <span className="mr-4 w-7 shrink-0 select-none text-right text-slate-500 tabular-nums">
                                  {ctx.lineNo}
                                </span>
                                <span className="whitespace-pre">{ctx.text || " "}</span>
                              </div>
                            ))
                          ) : (
                            <div className="flex px-4 text-slate-200">
                              <span className="mr-4 w-7 shrink-0 select-none text-right text-slate-500 tabular-nums">
                                {f.line}
                              </span>
                              <span className="whitespace-pre">{f.snippet}</span>
                            </div>
                          )}
                        </div>

                        {/* Plain text blocks (no nested bordered cards) */}
                        <div className="grid gap-6 text-sm md:grid-cols-2">
                          <div>
                            <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">
                              Risk &amp; operational impact
                            </h3>
                            <p className="mt-1 leading-relaxed text-[var(--text-secondary)]">
                              {f.impact}
                            </p>
                          </div>
                          <div>
                            <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">
                              Recommended remediation
                            </h3>
                            <p className="mt-1 leading-relaxed text-[var(--text-secondary)]">
                              {f.fixSummary}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Inline Source File Inspector & Editor */}
        {showInspector && (
          <div className="border-t border-[var(--border-default)] bg-[var(--code-surface)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-6 py-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {files.map((f) => {
                  const active = f.path === activeFileObj.path;
                  const count = findings.filter((item) => item.file === f.path).length;
                  return (
                    <button
                      key={f.path}
                      type="button"
                      onClick={() => {
                        onSelectFile(f.path);
                        setHighlightLine(null);
                      }}
                      className={`inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-chip)] px-3 font-mono text-xs transition-colors ${
                        active
                          ? "bg-[var(--brand-primary)] text-white"
                          : "text-slate-300 hover:bg-slate-800"
                      }`}
                    >
                      <span>{f.path}</span>
                      {count > 0 && <span className="text-xs opacity-80">({count})</span>}
                    </button>
                  );
                })}

                <div className="ml-2 flex items-center gap-1">
                  <input
                    type="text"
                    value={newFileName}
                    onChange={(e) => setNewFileName(e.target.value)}
                    placeholder="infra/new.tf"
                    className="h-8 w-32 rounded-[var(--radius-chip)] border border-slate-700 bg-slate-950 px-2.5 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-[var(--brand-primary)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddFile}
                    className="inline-flex h-8 items-center gap-1 rounded-[var(--radius-chip)] border border-slate-700 bg-slate-800 px-2.5 text-xs text-slate-200 hover:bg-slate-700"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditing((v) => !v)}
                  className="inline-flex h-8 items-center rounded-[var(--radius-chip)] border border-slate-700 bg-slate-800 px-3 text-xs font-medium text-slate-200 hover:bg-slate-700"
                >
                  {isEditing ? "View annotated" : "Edit file"}
                </button>
                <button
                  type="button"
                  onClick={onRescan}
                  className="inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-chip)] bg-[var(--brand-primary)] px-3.5 text-xs font-medium text-white hover:bg-[var(--brand-hover)]"
                >
                  <Play className="h-3.5 w-3.5" />
                  Re-scan stack
                </button>
              </div>
            </div>

            {isEditing ? (
              <textarea
                rows={15}
                value={activeFileObj.content}
                onChange={(e) => {
                  const val = e.target.value;
                  onFilesChange(
                    files.map((item) =>
                      item.path === activeFileObj.path ? { ...item, content: val } : item
                    )
                  );
                }}
                spellCheck={false}
                className="w-full bg-[var(--code-surface)] p-5 font-mono text-xs leading-6 text-slate-100 focus:outline-none"
              />
            ) : (
              <div className="max-h-[420px] overflow-auto py-3 font-mono text-xs leading-6 text-slate-200">
                {activeFileObj.content.split(/\r?\n/).map((line, i) => {
                  const lineNo = i + 1;
                  const hits = lineFindings.get(lineNo);
                  const isSelected = highlightLine === lineNo;
                  const rowCls = isSelected
                    ? "border-l-2 border-amber-400 bg-amber-500/20"
                    : hits
                      ? "border-l-2 border-red-400 bg-[var(--diff-del-bg)]"
                      : "border-l-2 border-transparent";
                  return (
                    <div key={lineNo}>
                      <div className={`flex px-5 ${rowCls}`}>
                        <span className="mr-4 w-7 shrink-0 select-none text-right text-slate-500 tabular-nums">
                          {lineNo}
                        </span>
                        <span className="whitespace-pre">{line || " "}</span>
                      </div>
                      {hits?.map((h) => (
                        <div
                          key={h.id}
                          className="border-l-2 border-red-400 bg-red-950/60 px-5 py-1 text-xs text-red-200"
                        >
                          <span className="mr-2 font-semibold">{h.id}</span>
                          {h.title}
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
