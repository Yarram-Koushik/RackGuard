"use client";

import { useState } from "react";
import { FileInput, Finding, FindingCategory } from "@/lib/types";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Code2,
  Play,
  Plus,
} from "lucide-react";
import {
  SectionHeader,
  SeverityDot,
  SeverityIndicator,
  StatusBadge,
} from "./ui/Primitives";

const CATEGORY_TABS: { id: "all" | FindingCategory; label: string }[] = [
  { id: "all", label: "All Findings" },
  { id: "dpdp-compliance", label: "DPDP Act 2023" },
  { id: "cost-egress", label: "INR Cost" },
  { id: "india-latency", label: "Latency" },
  { id: "security-reliability", label: "Security" },
];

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
  const [activeCategory, setActiveCategory] = useState<"all" | FindingCategory>("all");
  const [expandedId, setExpandedId] = useState<string | null>(findings[0]?.id ?? null);
  const [showCodeInspector, setShowCodeInspector] = useState(false);
  const [highlightLine, setHighlightLine] = useState<number | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [newFileName, setNewFileName] = useState("");

  const filtered =
    activeCategory === "all"
      ? findings
      : findings.filter((f) => f.category === activeCategory);

  const activeFileObj =
    files.find((f) => f.path === selectedFile) || files[0] || { path: "", content: "" };

  const lineFindingsMap = new Map<number, Finding[]>();
  for (const f of findings) {
    if (f.file === activeFileObj.path) {
      const list = lineFindingsMap.get(f.line) || [];
      list.push(f);
      lineFindingsMap.set(f.line, list);
    }
  }

  const handleAddFile = () => {
    const trimmed = newFileName.trim();
    if (!trimmed) return;
    onFilesChange([...files, { path: trimmed, content: "# Paste config or code here\n" }]);
    onSelectFile(trimmed);
    setShowCodeInspector(true);
    setIsEditing(true);
    setNewFileName("");
  };

  return (
    <section
      id="findings"
      className="space-y-4 rounded-lg border border-[#262932] bg-[#16181d] p-5"
    >
      <SectionHeader
        level="04"
        title="Compliance & Security Findings Ledger"
        description="Deterministic line-level violations across DPDP Act 2023, cloud egress, regional latency, and infrastructure hardening."
        rightSlot={
          <button
            type="button"
            onClick={() => setShowCodeInspector((v) => !v)}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#262932] bg-[#1c1f26] px-3 text-xs font-medium text-[#f3f4f6] transition-colors hover:border-[#353945]"
          >
            <Code2 className="h-3.5 w-3.5 text-[#9ca3af]" />
            {showCodeInspector ? "Hide Code Inspector" : "Open Code & Config Inspector"}
          </button>
        }
      />

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-[#262932] pb-3">
        {CATEGORY_TABS.map((tab) => {
          const count =
            tab.id === "all"
              ? findings.length
              : findings.filter((f) => f.category === tab.id).length;
          const active = activeCategory === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveCategory(tab.id)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors ${
                active
                  ? "bg-[#262932] text-[#f3f4f6]"
                  : "text-[#9ca3af] hover:bg-[#1c1f26] hover:text-[#f3f4f6]"
              }`}
            >
              <span>{tab.label}</span>
              <span className="font-mono text-[11px] text-[#6b7280] tabular-nums">
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Expandable Ledger List */}
      {filtered.length === 0 ? (
        <div className="flex items-center justify-center gap-2 rounded-md border border-[#262932] bg-[#111215] py-10 text-sm text-emerald-400">
          <CheckCircle2 className="h-4 w-4" />
          No violations detected in this category.
        </div>
      ) : (
        <div className="divide-y divide-[#262932] overflow-hidden rounded-md border border-[#262932] bg-[#111215]">
          {filtered.map((f) => {
            const isOpen = expandedId === f.id;
            return (
              <div key={f.id}>
                <button
                  type="button"
                  onClick={() => setExpandedId(isOpen ? null : f.id)}
                  className="flex w-full flex-wrap items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-[#1c1f26] sm:flex-nowrap"
                >
                  <SeverityDot severity={f.severity} />
                  <span className="w-24 shrink-0 font-mono text-xs text-[#9ca3af]">
                    {f.ruleId}
                  </span>
                  <span className="min-w-0 flex-1 text-[13px] font-medium text-[#f3f4f6]">
                    {f.title}
                  </span>
                  <div className="flex shrink-0 items-center gap-2">
                    {f.monthlyInrImpact > 0 && (
                      <StatusBadge tone="emerald" className="font-mono tabular-nums">
                        +₹{f.monthlyInrImpact.toLocaleString("en-IN")}/mo
                      </StatusBadge>
                    )}
                    <SeverityIndicator severity={f.severity} />
                    <span className="rounded border border-[#262932] bg-[#0b0c0e] px-2 py-0.5 font-mono text-xs text-[#9ca3af]">
                      {f.file}:{f.line}
                    </span>
                    {isOpen ? (
                      <ChevronDown className="h-4 w-4 text-[#6b7280]" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-[#6b7280]" />
                    )}
                  </div>
                </button>

                {isOpen && (
                  <div className="space-y-3 border-t border-[#262932] bg-[#0b0c0e] px-4 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {f.dpdpClause ? (
                        <StatusBadge tone="critical">{f.dpdpClause}</StatusBadge>
                      ) : (
                        <span className="text-xs text-[#6b7280]">
                          Source: <span className="font-mono text-[#9ca3af]">{f.file}:{f.line}</span>
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          onSelectFile(f.file);
                          setHighlightLine(f.line);
                          setShowCodeInspector(true);
                          setIsEditing(false);
                        }}
                        className="text-xs font-medium text-emerald-400 hover:text-emerald-300"
                      >
                        Inspect line {f.line} in {f.file} →
                      </button>
                    </div>

                    <pre className="overflow-x-auto rounded-md border border-[#262932] bg-[#111215] px-3.5 py-2.5 font-mono text-xs text-[#e5e7eb]">
                      {f.snippet}
                    </pre>

                    <div className="grid gap-3 text-[13px] md:grid-cols-2">
                      <div className="rounded-md border border-[#262932] bg-[#16181d] p-3">
                        <div className="text-xs font-medium text-[#9ca3af]">
                          Operational &amp; Compliance Impact
                        </div>
                        <p className="mt-1 leading-relaxed text-[#d1d5db]">{f.impact}</p>
                      </div>
                      <div className="rounded-md border border-[#262932] bg-[#16181d] p-3">
                        <div className="text-xs font-medium text-emerald-400">
                          Recommended Remediation
                        </div>
                        <p className="mt-1 leading-relaxed text-[#d1d5db]">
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
      )}

      {/* Optional Expandable Line-Annotated Code Inspector & Live Editor */}
      {showCodeInspector && (
        <div
          id="code-inspector"
          className="overflow-hidden rounded-md border border-[#262932] bg-[#0b0c0e]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262932] bg-[#111215] px-4 py-2.5">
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
                        ? "bg-[#262932] text-[#f3f4f6]"
                        : "text-[#9ca3af] hover:bg-[#1c1f26] hover:text-[#f3f4f6]"
                    }`}
                  >
                    <span>{f.path}</span>
                    {count > 0 && (
                      <span className="font-mono text-[10px] text-amber-400">
                        ({count})
                      </span>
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
                  className="h-7 w-28 rounded border border-[#262932] bg-[#0b0c0e] px-2 font-mono text-xs text-[#f3f4f6] placeholder:text-[#6b7280] focus:border-[#f3f4f6] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddFile}
                  className="inline-flex h-7 items-center gap-1 rounded border border-[#262932] bg-[#1c1f26] px-2 text-xs text-[#f3f4f6] hover:border-[#353945]"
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
                className="inline-flex h-7 items-center rounded border border-[#262932] bg-[#1c1f26] px-2.5 text-xs font-medium text-[#f3f4f6] hover:border-[#353945]"
              >
                {isEditing ? "Inspect Annotated" : "Edit File"}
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
              className="w-full bg-[#0b0c0e] p-4 font-mono text-xs leading-6 text-[#f3f4f6] focus:outline-none"
            />
          ) : (
            <div className="max-h-[420px] overflow-auto py-3 font-mono text-xs leading-6 text-[#d1d5db]">
              {activeFileObj.content.split(/\r?\n/).map((line, i) => {
                const lineNo = i + 1;
                const hits = lineFindingsMap.get(lineNo);
                const isSelected = highlightLine === lineNo;
                const rowCls = isSelected
                  ? "bg-amber-500/15 border-l-2 border-amber-400"
                  : hits
                    ? "bg-red-500/10 border-l-2 border-red-500"
                    : "border-l-2 border-transparent";
                return (
                  <div key={lineNo}>
                    <div className={`flex px-4 ${rowCls}`}>
                      <span className="mr-4 w-7 shrink-0 select-none text-right text-[#6b7280] tabular-nums">
                        {lineNo}
                      </span>
                      <span className="whitespace-pre">{line || " "}</span>
                    </div>
                    {hits?.map((h) => (
                      <div
                        key={h.id}
                        className="border-l-2 border-red-500 bg-red-500/5 px-4 py-1 text-[11px] text-red-300"
                      >
                        <span className="mr-2 font-semibold text-red-400">
                          {h.ruleId}
                        </span>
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
