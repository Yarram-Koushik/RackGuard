"use client";

import { useState } from "react";
import { FileInput, Finding, Severity } from "@/lib/types";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Code2,
  Play,
  Plus,
} from "lucide-react";
import {
  SectionTitle,
  SeverityBadge,
  SeverityDot,
  StatusPill,
} from "./ui/Primitives";

type CategoryFilter =
  | "all"
  | "dpdp"
  | "residency"
  | "security"
  | "cost"
  | "latency";

const CATEGORY_FILTERS: { id: CategoryFilter; label: string }[] = [
  { id: "all", label: "All Categories" },
  { id: "dpdp", label: "DPDP Act 2023" },
  { id: "residency", label: "Data Residency" },
  { id: "security", label: "Security" },
  { id: "cost", label: "INR Cost" },
  { id: "latency", label: "Latency" },
];

const SEVERITY_FILTERS: ("all" | Severity)[] = [
  "all",
  "critical",
  "high",
  "medium",
  "low",
];

function matchesCategory(f: Finding, cat: CategoryFilter): boolean {
  if (cat === "all") return true;
  if (cat === "dpdp") return f.category === "dpdp-compliance" || Boolean(f.dpdpClause);
  if (cat === "residency") return f.ruleId === "RG-DPDP-001" || f.ruleId === "RG-DPDP-003";
  if (cat === "security") return f.category === "security-reliability";
  if (cat === "cost") return f.category === "cost-egress";
  return f.category === "india-latency";
}

export function FindingsLedger({
  findings,
  files,
  selectedFile,
  onSelectFile,
  onFilesChange,
  onRescan,
}: {
  findings: Finding[];
  files: FileInput[];
  selectedFile: string;
  onSelectFile: (path: string) => void;
  onFilesChange: (next: FileInput[]) => void;
  onRescan: () => void;
}) {
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [severityFilter, setSeverityFilter] = useState<"all" | Severity>("all");
  const [expandedId, setExpandedId] = useState<string | null>(findings[0]?.id ?? null);
  const [showInspector, setShowInspector] = useState(false);
  const [highlightLine, setHighlightLine] = useState<number | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [newFileName, setNewFileName] = useState("");

  const filtered = findings.filter(
    (f) =>
      matchesCategory(f, categoryFilter) &&
      (severityFilter === "all" || f.severity === severityFilter)
  );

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
    <section
      id="findings"
      className="min-w-0 max-w-full overflow-hidden rounded-lg border border-slate-200 bg-white"
    >
      <div className="border-b border-slate-200 p-6">
        <SectionTitle
          eyebrow="04 · Compliance & Security Audit"
          title="Findings Ledger"
          subtitle="Structured deterministic audit across DPDP Act 2023, regional residency, cloud egress, and security posture."
          actions={
            <button
              type="button"
              onClick={() => setShowInspector((v) => !v)}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50"
            >
              <Code2 className="h-3.5 w-3.5 text-slate-600" />
              {showInspector ? "Hide Code Inspector" : "Inspect Source Files"}
            </button>
          }
        />

        {/* Dual Filter Controls: Category + Severity */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1">
            {CATEGORY_FILTERS.map((tab) => {
              const count = findings.filter((f) => matchesCategory(f, tab.id)).length;
              const active = categoryFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategoryFilter(tab.id)}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors ${
                    active
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      active ? "text-slate-300" : "text-slate-400"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-md border border-slate-200 bg-slate-50 p-0.5 text-xs">
            {SEVERITY_FILTERS.map((sev) => {
              const active = severityFilter === sev;
              return (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setSeverityFilter(sev)}
                  className={`rounded px-2.5 py-1 capitalize transition-colors ${
                    active
                      ? "bg-white font-semibold text-slate-900 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {sev}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Table / List Hybrid */}
      {filtered.length === 0 ? (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4" />
          No findings match the current filter selection.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <div className="min-w-[720px] divide-y divide-slate-200">
            <div className="grid grid-cols-12 gap-3 bg-slate-50 px-6 py-2.5 text-xs font-semibold text-slate-500">
              <div className="col-span-2">Finding ID</div>
              <div className="col-span-2">Severity</div>
              <div className="col-span-5">Violation &amp; Affected Resource</div>
              <div className="col-span-2">Source Location</div>
              <div className="col-span-1 text-right">Savings</div>
            </div>

            {filtered.map((f) => {
              const isOpen = expandedId === f.id;
              return (
                <div key={f.id}>
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : f.id)}
                    className="grid w-full grid-cols-12 items-center gap-3 px-6 py-3.5 text-left text-sm transition-colors hover:bg-slate-50"
                  >
                    <div className="col-span-2 flex items-center gap-2 font-mono text-xs font-medium text-slate-600">
                      {isOpen ? (
                        <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                      )}
                      <span>{f.ruleId}</span>
                    </div>

                    <div className="col-span-2">
                      <SeverityBadge severity={f.severity} />
                    </div>

                    <div className="col-span-5 pr-2">
                      <div className="font-medium text-slate-900">{f.title}</div>
                      {f.dpdpClause && (
                        <div className="mt-0.5 text-xs text-slate-500">
                          {f.dpdpClause}
                        </div>
                      )}
                    </div>

                    <div className="col-span-2">
                      <span className="inline-block rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs text-slate-700">
                        {f.file}:{f.line}
                      </span>
                    </div>

                    <div className="col-span-1 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap">
                      {f.monthlyInrImpact > 0 ? (
                        <span className="text-emerald-700">
                          +₹{f.monthlyInrImpact.toLocaleString("en-IN")}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </div>
                  </button>

                  {isOpen && (
                    <div className="space-y-3 border-t border-slate-200 bg-slate-50/80 px-6 py-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs text-slate-600">
                          <SeverityDot severity={f.severity} />
                          <span>
                            Affected file:{" "}
                            <strong className="font-mono text-slate-900">
                              {f.file}:{f.line}
                            </strong>
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectFile(f.file);
                            setHighlightLine(f.line);
                            setShowInspector(true);
                            setIsEditing(false);
                          }}
                          className="text-xs font-semibold text-slate-900 underline underline-offset-4 hover:text-emerald-700"
                        >
                          Open in Source Inspector →
                        </button>
                      </div>

                      <pre className="overflow-x-auto rounded-md border border-slate-800 bg-[#0f172a] px-4 py-3 font-mono text-xs text-slate-100">
                        {f.snippet}
                      </pre>

                      <div className="grid gap-4 text-xs md:grid-cols-2">
                        <div className="rounded-md border border-slate-200 bg-white p-3.5">
                          <div className="font-semibold text-slate-900">
                            Risk &amp; Operational Impact
                          </div>
                          <p className="mt-1 leading-relaxed text-slate-600">
                            {f.impact}
                          </p>
                        </div>
                        <div className="rounded-md border border-slate-200 bg-white p-3.5">
                          <div className="font-semibold text-emerald-700">
                            Recommended Remediation
                          </div>
                          <p className="mt-1 leading-relaxed text-slate-700">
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

      {/* Expandable Source File Inspector & Live Config Editor */}
      {showInspector && (
        <div className="border-t border-slate-200 bg-[#0f172a]">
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
                    className={`inline-flex h-7 items-center gap-1.5 rounded px-2.5 font-mono text-xs transition-colors ${
                      active
                        ? "bg-slate-800 text-white"
                        : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"
                    }`}
                  >
                    <span>{f.path}</span>
                    {count > 0 && (
                      <span className="text-[11px] text-amber-400">({count})</span>
                    )}
                  </button>
                );
              })}

              <div className="ml-2 flex items-center gap-1">
                <input
                  type="text"
                  value={newFileName}
                  onChange={(e) => setNewFileName(e.target.value)}
                  placeholder="infra/new.tf"
                  className="h-7 w-28 rounded border border-slate-700 bg-slate-950 px-2 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-slate-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddFile}
                  className="inline-flex h-7 items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2 text-xs text-slate-200 hover:bg-slate-700"
                >
                  <Plus className="h-3 w-3" />
                  Add
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsEditing((v) => !v)}
                className="inline-flex h-7 items-center rounded border border-slate-700 bg-slate-800 px-2.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
              >
                {isEditing ? "View Annotated" : "Edit File"}
              </button>
              <button
                type="button"
                onClick={onRescan}
                className="inline-flex h-7 items-center gap-1 rounded bg-emerald-600 px-3 text-xs font-medium text-white hover:bg-emerald-500"
              >
                <Play className="h-3 w-3" />
                Re-Scan Stack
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
              className="w-full bg-[#0f172a] p-5 font-mono text-xs leading-6 text-slate-100 focus:outline-none"
            />
          ) : (
            <div className="max-h-[420px] overflow-auto py-3 font-mono text-xs leading-6 text-slate-200">
              {activeFileObj.content.split(/\r?\n/).map((line, i) => {
                const lineNo = i + 1;
                const hits = lineFindings.get(lineNo);
                const isSelected = highlightLine === lineNo;
                const rowCls = isSelected
                  ? "bg-amber-500/20 border-l-2 border-amber-400"
                  : hits
                    ? "bg-red-500/15 border-l-2 border-red-500"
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
                        className="border-l-2 border-red-500 bg-red-950/60 px-5 py-1 text-[11px] text-red-200"
                      >
                        <StatusPill tone="critical" className="mr-2 py-0 text-[10px]">
                          {h.ruleId}
                        </StatusPill>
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
    </section>
  );
}
