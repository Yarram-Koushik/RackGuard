"use client";

import { useEffect, useRef, useState } from "react";
import { analyzeStack } from "@/lib/analyzer";
import { STACK_PRESETS, StackPreset } from "@/lib/presets";
import { AdaptionRemediation, FileInput, ScanResult } from "@/lib/types";
import {
  Code2,
  Download,
  FolderGit2,
  Layers,
  Loader2,
  Plus,
  Play,
  Shield,
  Sparkles,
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

  const [repoUrl, setRepoUrl] = useState("https://github.com/fastapi/full-stack-fastapi-template");
  const [githubLoading, setGithubLoading] = useState(false);
  const [githubError, setGithubError] = useState<string | null>(null);

  const [selectedModel, setSelectedModel] = useState("gemma-4-26b-a4b-it");
  const [remediation, setRemediation] = useState<AdaptionRemediation | null>(null);
  const [remediationLoading, setRemediationLoading] = useState(true);

  const [customProjectName, setCustomProjectName] = useState("My Indian Cloud Stack");
  const [newFileName, setNewFileName] = useState("");
  const reqSeqRef = useRef(0);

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
      sourceLabel: `${nonEmpty.length} pasted config file(s)`,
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

  return (
    <div className="bg-grid-pattern min-h-screen">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 border-b border-slate-800/80 bg-[#070b14]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-500/15 text-emerald-400">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold tracking-tight text-white">
                  RackGuard
                </span>
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                  INDIA CLOUD FINOPS + DPDP
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Detect USD-to-INR egress traps, India latency bottlenecks &amp; DPDP Act 2023 PII leaks before deploy
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1.5 text-xs text-cyan-200 sm:inline-flex">
              <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
              Adaption AI Powered
            </span>
            <button
              type="button"
              onClick={handleDownloadReport}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-emerald-500/40 hover:text-emerald-300"
            >
              <Download className="h-3.5 w-3.5" />
              Export Audit (.md)
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {/* Input Studio */}
        <section className="rounded-xl border border-slate-800/90 bg-[#0d1424]/95 p-5 shadow-xl shadow-black/25">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3.5">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setMode("presets")}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  mode === "presets"
                    ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                    : "border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200"
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                1-Click Indian Stack Presets
              </button>
              <button
                type="button"
                onClick={() => setMode("github")}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  mode === "github"
                    ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                    : "border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200"
                }`}
              >
                <FolderGit2 className="h-3.5 w-3.5" />
                Scan Public GitHub Repo
              </button>
              <button
                type="button"
                onClick={() => setMode("paste")}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  mode === "paste"
                    ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                    : "border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200"
                }`}
              >
                <Code2 className="h-3.5 w-3.5" />
                Paste / Edit Configs
              </button>
            </div>

            <div className="text-xs text-slate-400">
              Active target:{" "}
              <span className="font-semibold text-white">{scan.projectName}</span>{" "}
              <span className="font-mono text-slate-500">({scan.sourceLabel})</span>
            </div>
          </div>

          {mode === "presets" && (
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              {STACK_PRESETS.map((preset) => {
                const selected = preset.id === activePresetId && scan.sourceType === "preset";
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset)}
                    className={`rounded-xl border p-4 text-left transition ${
                      selected
                        ? "border-emerald-500/60 bg-emerald-500/10"
                        : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-white">
                        {preset.name}
                      </span>
                      <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-amber-300">
                        {preset.tag}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                      {preset.summary}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-1">
                      {preset.files.map((f) => (
                        <span
                          key={f.path}
                          className="rounded border border-slate-800 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-slate-300"
                        >
                          {f.path}
                        </span>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {mode === "github" && (
            <div className="mt-4 space-y-3">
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
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={githubLoading}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
                >
                  {githubLoading ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Fetching &amp; Scanning...
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" />
                      Scan Public Repo
                    </>
                  )}
                </button>
              </form>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span>Quick test repos:</span>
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
                    className="rounded border border-slate-800 bg-slate-900 px-2 py-0.5 font-mono text-[11px] text-cyan-300 hover:border-cyan-500/40"
                  >
                    {sample}
                  </button>
                ))}
              </div>
              {githubError && (
                <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                  {githubError}
                </div>
              )}
            </div>
          )}

          {mode === "paste" && (
            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {files.map((f, idx) => (
                    <button
                      key={`${f.path}-${idx}`}
                      type="button"
                      onClick={() => setActiveFileIdx(idx)}
                      className={`rounded-md border px-2.5 py-1 font-mono text-xs transition ${
                        idx === activeFileIdx
                          ? "border-cyan-500/50 bg-cyan-500/15 text-cyan-200"
                          : "border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200"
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
                      className="w-28 rounded border border-slate-800 bg-slate-950 px-2 py-1 font-mono text-[11px] text-slate-200 focus:border-cyan-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomFile}
                      className="inline-flex items-center gap-0.5 rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] text-slate-200 hover:bg-slate-700"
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
                    className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleScanPasted}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                  >
                    <Play className="h-3.5 w-3.5" />
                    Analyze &amp; Patch
                  </button>
                </div>
              </div>

              <textarea
                rows={8}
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
                className="w-full rounded-lg border border-slate-800 bg-[#060911] p-3 font-mono text-xs leading-relaxed text-slate-200 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          )}
        </section>

        {/* KPI Cards */}
        <ScoreCards scan={scan} />

        {/* Live Topology & Cost Comparison */}
        <TopologyMap scan={scan} />

        {/* Adaption AI Remediation & Architect Q&A */}
        <AdaptionPanel
          scan={scan}
          files={files}
          remediation={remediation}
          loading={remediationLoading}
          selectedModel={selectedModel}
          onModelChange={(m) => setSelectedModel(m)}
          onRunRemediation={(m) => void runAdaptionRemediation(scan, files, m)}
        />

        {/* Deterministic Findings Ledger */}
        <FindingsLedger findings={scan.findings} />
      </main>
    </div>
  );
}
