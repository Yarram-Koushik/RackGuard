"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { analyzeStack } from "@/lib/analyzer";
import { STACK_PRESETS, StackPreset } from "@/lib/presets";
import { AdaptionRemediation, FileInput, ScanResult } from "@/lib/types";
import {
  Code2,
  Download,
  FileCode2,
  FolderGit2,
  Layers,
  Loader2,
  Play,
  Plus,
  Shield,
} from "lucide-react";
import { ScoreCards } from "./ScoreCards";
import { TopologyMap } from "./TopologyMap";
import { FindingsLedger } from "./FindingsLedger";
import { AdaptionPanel } from "./AdaptionPanel";

type InputMode = "presets" | "github" | "paste";

const INITIAL_PRESET = STACK_PRESETS[0];
const INITIAL_SCAN = analyzeStack({
  projectName: INITIAL_PRESET.name,
  sourceType: "preset",
  sourceLabel: INITIAL_PRESET.tag,
  files: INITIAL_PRESET.files,
});

const PRESET_SCORES = STACK_PRESETS.map((p) => ({
  id: p.id,
  score: analyzeStack({
    projectName: p.name,
    sourceType: "preset",
    sourceLabel: p.tag,
    files: p.files,
  }).overallScore,
}));

const MODELS = [
  { id: "gemma-4-26b-a4b-it", label: "gemma-4-26b-a4b-it" },
  { id: "qwen3.8-27b", label: "qwen3.8-27b" },
  { id: "deepseek-v4-flash", label: "deepseek-v4-flash" },
];

function buildMarkdownReport(
  scan: ScanResult,
  remediation: AdaptionRemediation | null
): string {
  const lines: string[] = [
    `# RackGuard Audit Report — ${scan.projectName}`,
    ``,
    `- **Source:** ${scan.sourceLabel}`,
    `- **India Readiness Score:** ${scan.overallScore}/100 (DPDP: ${scan.scores.dpdp}, Cost: ${scan.scores.costEfficiency}, Latency: ${scan.scores.latency}, Security: ${scan.scores.security})`,
    `- **Detected Region:** ${scan.detectedRegion} (~${scan.estimatedIndiaRttMs}ms India RTT -> ~${scan.optimizedIndiaRttMs}ms optimized)`,
    `- **Estimated Monthly Spend:** ₹${scan.totalCurrentMonthlyInr.toLocaleString("en-IN")}/mo -> ₹${scan.totalOptimizedMonthlyInr.toLocaleString("en-IN")}/mo (**Save ₹${scan.monthlySavingsInr.toLocaleString("en-IN")}/mo** | **₹${scan.annualSavingsInr.toLocaleString("en-IN")}/yr**)`,
    ``,
    `## Findings (${scan.findings.length})`,
    ...scan.findings.map(
      (f) =>
        `- **[${f.severity.toUpperCase()}] ${f.ruleId} — ${f.title}** (\`${f.file}:${f.line}\`)\n  - Impact: ${f.impact}\n  - Fix: ${f.fixSummary}`
    ),
  ];

  if (remediation) {
    lines.push(
      ``,
      `## Adaption AI Architecture Diagnosis (${remediation.telemetry.model})`,
      remediation.executiveDiagnosis,
      ``,
      `## Recommended Patches`
    );
    for (const p of remediation.patches) {
      lines.push(`### ${p.file}`, p.description, "```diff", p.diff, "```");
    }
  }

  return lines.join("\n");
}

export function RackGuardApp() {
  const [mode, setMode] = useState<InputMode>("presets");
  const [activePresetId, setActivePresetId] = useState<string>(INITIAL_PRESET.id);
  const [files, setFiles] = useState<FileInput[]>(INITIAL_PRESET.files);
  const [activeFileIdx, setActiveFileIdx] = useState<number>(0);
  const [scan, setScan] = useState<ScanResult>(INITIAL_SCAN);
  const [simulateOptimized, setSimulateOptimized] = useState(false);

  const [repoUrl, setRepoUrl] = useState(
    "https://github.com/fastapi/full-stack-fastapi-template"
  );
  const [githubLoading, setGithubLoading] = useState(false);
  const [githubError, setGithubError] = useState<string | null>(null);

  const [selectedModel, setSelectedModel] = useState("gemma-4-26b-a4b-it");
  const [remediation, setRemediation] = useState<AdaptionRemediation | null>(null);
  const [remediationLoading, setRemediationLoading] = useState(true);

  const [customProjectName, setCustomProjectName] = useState("My Indian Cloud Stack");
  const [newFileName, setNewFileName] = useState("");
  const reqSeqRef = useRef(0);

  const scoreById = useMemo(
    () => new Map(PRESET_SCORES.map((item) => [item.id, item.score])),
    []
  );

  const runAdaptionRemediation = async (
    targetScan: ScanResult,
    targetFiles: FileInput[],
    modelOverride?: string
  ) => {
    const seq = ++reqSeqRef.current;
    setRemediationLoading(true);
    try {
      const res = await fetch("/api/remediate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scan: targetScan,
          files: targetFiles,
          model: modelOverride || selectedModel,
        }),
      });
      const data = (await res.json()) as AdaptionRemediation;
      if (seq === reqSeqRef.current && data && data.executiveDiagnosis) {
        setRemediation(data);
      }
    } catch {
      // Handled gracefully inside API fallback
    } finally {
      if (seq === reqSeqRef.current) {
        setRemediationLoading(false);
      }
    }
  };

  useEffect(() => {
    let cancelled = false;
    const seq = ++reqSeqRef.current;
    fetch("/api/remediate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scan: INITIAL_SCAN,
        files: INITIAL_PRESET.files,
        model: "gemma-4-26b-a4b-it",
      }),
    })
      .then((res) => res.json() as Promise<AdaptionRemediation>)
      .then((data) => {
        if (!cancelled && seq === reqSeqRef.current && data?.executiveDiagnosis) {
          setRemediation(data);
        }
      })
      .catch(() => {
        // Handled gracefully
      })
      .finally(() => {
        if (!cancelled && seq === reqSeqRef.current) {
          setRemediationLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSelectPreset = (preset: StackPreset) => {
    setActivePresetId(preset.id);
    setFiles(preset.files);
    setActiveFileIdx(0);
    setGithubError(null);
    const nextScan = analyzeStack({
      projectName: preset.name,
      sourceType: "preset",
      sourceLabel: preset.tag,
      files: preset.files,
    });
    setScan(nextScan);
    void runAdaptionRemediation(nextScan, preset.files);
  };

  const handleScanGithub = async (targetUrl?: string) => {
    const url = (targetUrl ?? repoUrl).trim();
    if (!url) return;
    setGithubLoading(true);
    setGithubError(null);
    try {
      const res = await fetch("/api/scan-github", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repoUrl: url }),
      });
      const data = (await res.json()) as {
        files?: FileInput[];
        scan?: ScanResult;
        error?: string;
      };
      if (!res.ok || !data.scan || !data.files) {
        throw new Error(data.error || "GitHub scan failed.");
      }
      setFiles(data.files);
      setActiveFileIdx(0);
      setScan(data.scan);
      void runAdaptionRemediation(data.scan, data.files);
    } catch (err) {
      setGithubError(
        err instanceof Error ? err.message : "Could not scan GitHub repository."
      );
    } finally {
      setGithubLoading(false);
    }
  };

  const handleScanPasted = () => {
    const nonEmpty = files.filter((f) => f.content.trim().length > 0);
    if (nonEmpty.length === 0) return;
    const nextScan = analyzeStack({
      projectName: customProjectName.trim() || "Custom Stack",
      sourceType: "paste",
      sourceLabel: `${nonEmpty.length} edited file(s)`,
      files: nonEmpty,
    });
    setScan(nextScan);
    void runAdaptionRemediation(nextScan, nonEmpty);
  };

  const handleAddCustomFile = () => {
    const name = newFileName.trim();
    if (!name) return;
    setFiles((prev) => [...prev, { path: name, content: "# Paste config or code here\n" }]);
    setActiveFileIdx(files.length);
    setNewFileName("");
  };

  const handleDownloadReport = () => {
    const md = buildMarkdownReport(scan, remediation);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${scan.projectName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-rackguard-audit.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const totalLines = scan.scannedFiles.reduce((s, f) => s + f.lines, 0);

  return (
    <div className="flex min-h-screen flex-col bg-[#09090b] text-[#fafafa] lg:flex-row">
      {/* Left Navigation Rail (260px) */}
      <aside className="flex w-full shrink-0 flex-col justify-between border-b border-[#27272a] bg-[#0c0c0e] p-4 lg:sticky lg:top-0 lg:h-screen lg:w-[260px] lg:border-b-0 lg:border-r">
        <div className="space-y-5 overflow-y-auto">
          {/* Brand Lockup */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-md border border-[#27272a] bg-[#18181b] text-[#10b981]">
                <Shield className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-semibold tracking-tight text-[#fafafa]">
                  RackGuard
                </div>
                <div className="text-[11px] text-[#71717a]">
                  India FinOps &amp; DPDP
                </div>
              </div>
            </div>
            <span className="rounded border border-[#27272a] bg-[#18181b] px-1.5 py-0.5 font-mono text-[10px] text-[#a1a1aa]">
              v2.6
            </span>
          </div>

          {/* Mode Switcher */}
          <div className="grid grid-cols-3 rounded-md border border-[#27272a] bg-[#09090b] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setMode("presets")}
              className={`flex items-center justify-center gap-1 rounded py-1.5 font-medium transition-colors ${
                mode === "presets"
                  ? "bg-[#18181b] text-[#fafafa]"
                  : "text-[#a1a1aa] hover:text-[#fafafa]"
              }`}
            >
              <Layers className="h-3 w-3" />
              Presets
            </button>
            <button
              type="button"
              onClick={() => setMode("github")}
              className={`flex items-center justify-center gap-1 rounded py-1.5 font-medium transition-colors ${
                mode === "github"
                  ? "bg-[#18181b] text-[#fafafa]"
                  : "text-[#a1a1aa] hover:text-[#fafafa]"
              }`}
            >
              <FolderGit2 className="h-3 w-3" />
              GitHub
            </button>
            <button
              type="button"
              onClick={() => setMode("paste")}
              className={`flex items-center justify-center gap-1 rounded py-1.5 font-medium transition-colors ${
                mode === "paste"
                  ? "bg-[#18181b] text-[#fafafa]"
                  : "text-[#a1a1aa] hover:text-[#fafafa]"
              }`}
            >
              <Code2 className="h-3 w-3" />
              Editor
            </button>
          </div>

          {/* Stack Presets */}
          <div>
            <div className="mb-2 flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-[#71717a]">
              <span>Stack Presets</span>
              <span className="font-mono">{STACK_PRESETS.length}</span>
            </div>
            <div className="space-y-1">
              {STACK_PRESETS.map((preset) => {
                const active =
                  preset.id === activePresetId && scan.sourceType === "preset";
                const score = scoreById.get(preset.id) ?? 0;
                const dot =
                  score >= 75
                    ? "bg-[#10b981]"
                    : score >= 45
                      ? "bg-[#f59e0b]"
                      : "bg-[#ef4444]";
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setMode("presets");
                      handleSelectPreset(preset);
                    }}
                    className={`w-full rounded-md border px-2.5 py-2 text-left transition-colors ${
                      active
                        ? "border-[#27272a] bg-[#18181b] text-[#fafafa]"
                        : "border-transparent text-[#a1a1aa] hover:bg-[#111113] hover:text-[#fafafa]"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />
                      <span className="truncate text-xs font-medium">{preset.name}</span>
                    </div>
                    <div className="mt-0.5 pl-3.5 font-mono text-[11px] text-[#71717a] tabular-nums">
                      {score}/100 · {preset.tag.split("·")[0].trim()}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scanned Files Tree */}
          <div>
            <div className="mb-2 flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-[#71717a]">
              <span>Scanned Files</span>
              <span className="font-mono tabular-nums">{totalLines} ln</span>
            </div>
            <div className="space-y-0.5">
              {scan.scannedFiles.map((f, idx) => (
                <button
                  key={`${f.path}-${idx}`}
                  type="button"
                  onClick={() => {
                    setActiveFileIdx(idx);
                    setMode("paste");
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left font-mono text-[11px] transition-colors ${
                    mode === "paste" && activeFileIdx === idx
                      ? "bg-[#18181b] text-[#fafafa]"
                      : "text-[#a1a1aa] hover:bg-[#111113] hover:text-[#fafafa]"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <FileCode2 className="h-3.5 w-3.5 shrink-0 text-[#71717a]" />
                    <span className="truncate">{f.path}</span>
                  </span>
                  <span className="shrink-0 text-[#52525b] tabular-nums">
                    {f.lines} ln
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Adaption Status */}
        <div className="mt-4 hidden border-t border-[#27272a] pt-3 lg:block">
          <div className="flex items-center gap-2 text-xs text-[#a1a1aa]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#10b981]" />
            <span className="truncate">
              Adaption AI · <span className="font-mono text-[#d4d4d8]">{selectedModel}</span>
            </span>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header Bar (52px) */}
        <header className="sticky top-0 z-20 flex min-h-[52px] flex-wrap items-center justify-between gap-3 border-b border-[#27272a] bg-[#09090b]/95 px-4 py-2 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5 text-xs">
            <span className="truncate font-semibold text-[#fafafa]">
              {scan.projectName}
            </span>
            <span className="text-[#52525b]">/</span>
            <span className="text-[#a1a1aa]">Audit</span>
            <span className="hidden rounded border border-[#27272a] bg-[#111113] px-2 py-0.5 font-mono text-[11px] text-[#a1a1aa] sm:inline-block">
              {scan.detectedRegion} · {scan.estimatedIndiaRttMs}ms RTT
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={selectedModel}
              onChange={(e) => {
                const m = e.target.value;
                setSelectedModel(m);
                void runAdaptionRemediation(scan, files, m);
              }}
              aria-label="Select Adaption AI Model"
              className="rounded-md border border-[#27272a] bg-[#111113] px-2.5 py-1.5 font-mono text-[11px] text-[#fafafa] focus:border-[#fafafa] focus:outline-none"
            >
              {MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              role="switch"
              aria-checked={simulateOptimized}
              onClick={() => setSimulateOptimized((v) => !v)}
              className={`inline-flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                simulateOptimized
                  ? "border-[#10b981]/40 bg-[#10b981]/10 text-[#10b981]"
                  : "border-[#27272a] bg-[#111113] text-[#d4d4d8] hover:border-[#3f3f46]"
              }`}
            >
              <span
                className={`inline-flex h-3.5 w-6 items-center rounded-full p-0.5 transition-colors ${
                  simulateOptimized ? "bg-[#10b981]" : "bg-[#27272a]"
                }`}
              >
                <span
                  className={`h-2.5 w-2.5 rounded-full bg-[#09090b] transition-transform ${
                    simulateOptimized ? "translate-x-2.5" : "translate-x-0"
                  }`}
                />
              </span>
              <span className="whitespace-nowrap">Simulate India-First Fixes</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadReport}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#fafafa] px-3 py-1.5 text-xs font-semibold text-[#09090b] transition-opacity hover:opacity-90"
            >
              <Download className="h-3.5 w-3.5" />
              Export .md
            </button>
          </div>
        </header>

        {/* Workspace Content */}
        <main className="flex-1 space-y-4 p-4 sm:p-6">
          {/* Contextual Input Bar when GitHub or Editor mode is active */}
          {mode === "github" && (
            <div className="rounded-lg border border-[#27272a] bg-[#111113] p-4 space-y-2.5">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleScanGithub();
                }}
                className="flex flex-col gap-2 sm:flex-row"
              >
                <input
                  type="text"
                  value={repoUrl}
                  onChange={(e) => setRepoUrl(e.target.value)}
                  placeholder="https://github.com/owner/repo"
                  className="flex-1 rounded-md border border-[#27272a] bg-[#09090b] px-3 py-1.5 font-mono text-xs text-[#fafafa] placeholder:text-[#71717a] focus:border-[#fafafa] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={githubLoading}
                  className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#fafafa] px-4 py-1.5 text-xs font-semibold text-[#09090b] hover:opacity-90 disabled:opacity-50"
                >
                  {githubLoading ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Scanning Repo...
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" />
                      Scan Public Repo
                    </>
                  )}
                </button>
              </form>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#a1a1aa]">
                <span>Quick test:</span>
                {[
                  "fastapi/full-stack-fastapi-template",
                  "vercel/next-learn",
                  "n8n-io/self-hosted-ai-starter-kit",
                ].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => {
                      const full = `https://github.com/${sample}`;
                      setRepoUrl(full);
                      void handleScanGithub(full);
                    }}
                    className="rounded border border-[#27272a] bg-[#18181b] px-2 py-0.5 font-mono text-[#d4d4d8] hover:border-[#3f3f46] hover:text-[#fafafa]"
                  >
                    {sample}
                  </button>
                ))}
              </div>
              {githubError && (
                <div className="rounded border border-[#ef4444]/30 bg-[#ef4444]/10 px-3 py-2 text-xs text-[#fca5a5]">
                  {githubError}
                </div>
              )}
            </div>
          )}

          {mode === "paste" && (
            <div className="rounded-lg border border-[#27272a] bg-[#111113] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {files.map((f, idx) => (
                    <button
                      key={`${f.path}-${idx}`}
                      type="button"
                      onClick={() => setActiveFileIdx(idx)}
                      className={`rounded-md border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                        idx === activeFileIdx
                          ? "border-[#3f3f46] bg-[#18181b] text-[#fafafa]"
                          : "border-[#27272a] bg-[#09090b] text-[#a1a1aa] hover:text-[#fafafa]"
                      }`}
                    >
                      {f.path}
                    </button>
                  ))}
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      value={newFileName}
                      onChange={(e) => setNewFileName(e.target.value)}
                      placeholder="infra/new.tf"
                      className="w-28 rounded-md border border-[#27272a] bg-[#09090b] px-2 py-1 font-mono text-[11px] text-[#fafafa] focus:border-[#fafafa] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomFile}
                      className="inline-flex items-center gap-0.5 rounded-md border border-[#27272a] bg-[#18181b] px-2 py-1 text-[11px] text-[#fafafa] hover:border-[#3f3f46]"
                    >
                      <Plus className="h-3 w-3" />
                      Add
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={customProjectName}
                    onChange={(e) => setCustomProjectName(e.target.value)}
                    aria-label="Project Name"
                    className="rounded-md border border-[#27272a] bg-[#09090b] px-2.5 py-1 text-xs text-[#fafafa] focus:border-[#fafafa] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleScanPasted}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#fafafa] px-3 py-1 text-xs font-semibold text-[#09090b] hover:opacity-90"
                  >
                    <Play className="h-3.5 w-3.5" />
                    Analyze &amp; Patch
                  </button>
                </div>
              </div>

              <textarea
                rows={7}
                value={files[activeFileIdx]?.content || ""}
                onChange={(e) => {
                  const val = e.target.value;
                  setFiles((prev) =>
                    prev.map((item, i) =>
                      i === activeFileIdx ? { ...item, content: val } : item
                    )
                  );
                }}
                spellCheck={false}
                className="w-full rounded-md border border-[#27272a] bg-[#09090b] p-3 font-mono text-xs leading-relaxed text-[#e4e4e7] focus:border-[#fafafa] focus:outline-none"
              />
            </div>
          )}

          {/* Unified 4-Column Hairline KPI Strip */}
          <ScoreCards scan={scan} />

          {/* Main Asymmetric Split Workspace */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_440px]">
            <div className="min-w-0 space-y-4">
              <TopologyMap scan={scan} simulateOptimized={simulateOptimized} />
              <FindingsLedger findings={scan.findings} />
            </div>

            <div className="min-w-0">
              <AdaptionPanel
                scan={scan}
                remediation={remediation}
                loading={remediationLoading}
                selectedModel={selectedModel}
                onRunRemediation={(m) => void runAdaptionRemediation(scan, files, m)}
              />
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
