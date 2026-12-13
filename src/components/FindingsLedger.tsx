"use client";

import { useState } from "react";
import { FileInput, Finding, FindingCategory, Severity } from "@/lib/types";
import { CheckCircle2, FileCode2, Play, Plus } from "lucide-react";

const CATEGORY_TABS: { id: "all" | FindingCategory; label: string }[] = [
  { id: "all", label: "All" },
  { id: "dpdp-compliance", label: "DPDP Act 2023" },
  { id: "cost-egress", label: "INR Cost" },
  { id: "india-latency", label: "Latency" },
  { id: "security-reliability", label: "Security" },
];

const SEVERITY_PILL: Record<Severity, string> = {
  critical: "bg-rose-50 text-rose-700 border-rose-200",
  high: "bg-amber-50 text-amber-700 border-amber-200",
  medium: "bg-sky-50 text-sky-700 border-sky-200",
  low: "bg-slate-100 text-slate-600 border-slate-200",
};

export function FindingsLedger({
  findings,
  files,
  onFilesChange,
  onRescan,
}: {
  findings: Finding[];
  files: FileInput[];
  onFilesChange: (next: FileInput[]) => void;
  onRescan: () => void;
}) {
  const [activeCategory, setActiveCategory] = useState<"all" | FindingCategory>("all");
  const [selectedFile, setSelectedFile] = useState<string>(files[0]?.path || "");
  const [highlightLine, setHighlightLine] = useState<number | null>(
    findings[0]?.line ?? null
  );
  const [isEditing, setIsEditing] = useState(false);
  const [newFileName, setNewFileName] = useState("");

  const activeFileObj =
    files.find((f) => f.path === selectedFile) || files[0] || { path: "", content: "" };

  const filtered =
    activeCategory === "all"
      ? findings
      : findings.filter((f) => f.category === activeCategory);

  const fileLineFindings = new Map<number, Finding[]>();
  for (const f of findings) {
    if (f.file === activeFileObj.path) {
      const list = fileLineFindings.get(f.line) || [];
      list.push(f);
      fileLineFindings.set(f.line, list);
    }
  }

  const handleAddFile = () => {
    const trimmed = newFileName.trim();
    if (!trimmed) return;
    onFilesChange([...files, { path: trimmed, content: "# Paste config or code here\n" }]);
    setSelectedFile(trimmed);
    setIsEditing(true);
    setNewFileName("");
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left 6 cols: Line-Annotated Code Inspector & Live Editor */}
      <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs lg:col-span-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
          <div className="flex items-center gap-2">
            <FileCode2 className="h-4 w-4 text-slate-600" />
            <h2 className="text-sm font-bold text-slate-900">
              Line-Annotated Code Inspector
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsEditing((v) => !v)}
              className={`rounded-md border px-2.5 py-1 text-xs font-semibold transition ${
                isEditing
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {isEditing ? "Inspect Annotated" : "Edit & Re-Scan"}
            </button>
            {isEditing && (
              <button
                type="button"
                onClick={onRescan}
                className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Play className="h-3 w-3" />
                Re-Scan
              </button>
            )}
          </div>
        </div>

        {/* File Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 bg-slate-50 px-4 py-2">
          {files.map((f) => {
            const active = f.path === activeFileObj.path;
            const count = findings.filter((item) => item.file === f.path).length;
            return (
              <button
                key={f.path}
                type="button"
                onClick={() => {
                  setSelectedFile(f.path);
                  setHighlightLine(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-xs transition ${
                  active
                    ? "border-slate-300 bg-white font-semibold text-slate-900 shadow-2xs"
                    : "border-transparent text-slate-600 hover:bg-slate-100"
                }`}
              >
                <span>{f.path}</span>
                {count > 0 && (
                  <span className="rounded-full bg-rose-100 px-1.5 text-[10px] font-bold text-rose-700">
                    {count}
                  </span>
                )}
              </button>
            );
          })}

          {isEditing && (
            <div className="ml-auto flex items-center gap-1">
              <input
                type="text"
                value={newFileName}
                onChange={(e) => setNewFileName(e.target.value)}
                placeholder="infra/new.tf"
                className="w-28 rounded border border-slate-300 bg-white px-2 py-0.5 font-mono text-[11px] text-slate-800 focus:border-slate-900 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddFile}
                className="inline-flex items-center gap-0.5 rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Plus className="h-3 w-3" />
                Add
              </button>
            </div>
          )}
        </div>

        {/* Code Body */}
        {isEditing ? (
          <textarea
            rows={18}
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
            className="w-full flex-1 bg-[#0f172a] p-4 font-mono text-xs leading-6 text-slate-100 focus:outline-none"
          />
        ) : (
          <div className="max-h-[540px] flex-1 overflow-auto bg-[#0f172a] py-3 font-mono text-xs leading-6 text-slate-200">
            {activeFileObj.content.split(/\r?\n/).map((line, i) => {
              const lineNo = i + 1;
              const hits = fileLineFindings.get(lineNo);
              const isSelected = highlightLine === lineNo;
              const rowBg = isSelected
                ? "bg-amber-500/20 border-l-2 border-amber-400"
                : hits
                  ? "bg-rose-500/15 border-l-2 border-rose-500"
                  : "border-l-2 border-transparent";
              return (
                <div key={lineNo}>
                  <div className={`flex px-4 ${rowBg}`}>
                    <span className="mr-4 w-7 shrink-0 select-none text-right text-slate-500 tabular-nums">
                      {lineNo}
                    </span>
                    <span className="whitespace-pre">{line || " "}</span>
                  </div>
                  {hits?.map((h) => (
                    <div
                      key={h.id}
                      className="border-l-2 border-rose-500 bg-rose-950/60 px-4 py-1 text-[11px] text-rose-200"
                    >
                      <span className="mr-2 font-bold text-rose-400">{h.ruleId}</span>
                      {h.title}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Right 6 cols: Filterable Findings Ledger */}
      <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs lg:col-span-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
          <h2 className="text-sm font-bold text-slate-900">
            Findings Ledger ({filtered.length})
          </h2>

          <div className="flex flex-wrap gap-1">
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
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                    active
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {tab.label} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-1 items-center justify-center gap-2 py-16 text-sm text-emerald-700">
            <CheckCircle2 className="h-4 w-4" />
            No violations detected in this category.
          </div>
        ) : (
          <div className="max-h-[580px] divide-y divide-slate-200 overflow-y-auto">
            {filtered.map((f) => (
              <div
                key={f.id}
                onClick={() => {
                  setSelectedFile(f.file);
                  setHighlightLine(f.line);
                  setIsEditing(false);
                }}
                className="cursor-pointer p-4 transition-colors hover:bg-slate-50"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
                      SEVERITY_PILL[f.severity]
                    }`}
                  >
                    {f.severity}
                  </span>
                  <span className="font-mono text-xs font-semibold text-slate-500">
                    {f.ruleId}
                  </span>
                  <span className="font-mono text-xs font-medium text-sky-700">
                    {f.file}:{f.line}
                  </span>
                  {f.monthlyInrImpact > 0 && (
                    <span className="ml-auto rounded-md bg-emerald-50 px-2 py-0.5 font-mono text-xs font-bold text-emerald-700 tabular-nums">
                      +₹{f.monthlyInrImpact.toLocaleString("en-IN")}/mo
                    </span>
                  )}
                </div>

                <h3 className="mt-1.5 text-sm font-bold text-slate-900">{f.title}</h3>
                {f.dpdpClause && (
                  <div className="mt-1 inline-block rounded bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                    {f.dpdpClause}
                  </div>
                )}

                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {f.impact}
                </p>
                <p className="mt-1 text-xs font-medium text-emerald-700">
                  Fix: {f.fixSummary}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
