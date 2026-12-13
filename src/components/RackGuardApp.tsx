"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { analyzeStack } from "@/lib/analyzer";
import { STACK_PRESETS, StackPreset } from "@/lib/presets";
import { AdaptionRemediation, FileInput, ScanResult } from "@/lib/types";
import {
  ArrowRight,
  Code2,
  Download,
  FolderGit2,
  Layers,
  Loader2,
  Play,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { ScoreCards } from "./ScoreCards";
import { TopologyMap } from "./TopologyMap";
import { FindingsLedger } from "./FindingsLedger";
import { AdaptionPanel } from "./AdaptionPanel";

type SourceMode = "presets" | "github" | "custom";
type ViewTab = "overview" | "inspector" | "adaption";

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
  const [sourceMode, setSourceMode] = useState<SourceMode>("presets");
  const [viewTab, setViewTab] = useState<ViewTab>("overview");
  const [activePresetId, setActivePresetId] = useState<string>(INITIAL_PRESET.id);
  const [files, setFiles] = useState<FileInput[]>(INITIAL_PRESET.files);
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

  const [customProjectName, setCustomProjectName] = useState("Custom Indian Stack");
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

  const handleRescanFiles = () => {
    const nonEmpty = files.filter((f) => f.content.trim().length > 0);
    if (nonEmpty.length === 0) return;
    const nextScan = analyzeStack({
      projectName:
        sourceMode === "custom" ? customProjectName.trim() || "Custom Stack" : scan.projectName,
      sourceType: "paste",
      sourceLabel: `${nonEmpty.length} edited file(s)`,
      files: nonEmpty,
    });
    setScan(nextScan);
    void runAdaptionRemediation(nextScan, nonEmpty);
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
    <div className="min-h-screen bg-[#f8fafc] text-slate-900">
      {/* Top Studio Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-emerald-400">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold tracking-tight text-slate-900">
                  RackGuard
                </span>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                  INDIA FINOPS &amp; DPDP 2023
                </span>
              </div>
              <p className="hidden text-xs text-slate-500 sm:block">
                Pre-deploy auditor for USD-to-INR egress traps, India latency &amp; PII leaks
              </p>
            </div>
          </div>

          {/* Primary Workspace Tabs */}
          <nav className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1 text-xs">
            <button
              type="button"
              onClick={() => setViewTab("overview")}
              className={`rounded-md px-3 py-1.5 font-semibold transition ${
                viewTab === "overview"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Overview &amp; Simulator
            </button>
            <button
              type="button"
              onClick={() => setViewTab("inspector")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-semibold transition ${
                viewTab === "inspector"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Code Inspector
              <span className="rounded-full bg-rose-100 px-1.5 py-0.2 font-mono text-[10px] font-bold text-rose-700">
                {scan.findings.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setViewTab("adaption")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-semibold transition ${
                viewTab === "adaption"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
              Adaption AI Patches
            </button>
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-mono text-[11px] font-semibold text-emerald-700 md:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
              {remediation?.telemetry.mode === "live-adaption"
                ? `Adaption Live · ${(remediation.telemetry.latencyMs / 1000).toFixed(1)}s`
                : "Adaption Ready"}
            </span>
            <button
              type="button"
              onClick={handleDownloadReport}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              Export .md
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6">
        {/* Source Selection Bar */}
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSourceMode("presets")}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  sourceMode === "presets"
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                Startup Stack Presets
              </button>
              <button
                type="button"
                onClick={() => setSourceMode("github")}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  sourceMode === "github"
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <FolderGit2 className="h-3.5 w-3.5" />
                Scan Public GitHub Repo
              </button>
              <button
                type="button"
                onClick={() => {
                  setSourceMode("custom");
                  setViewTab("inspector");
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  sourceMode === "custom"
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <Code2 className="h-3.5 w-3.5" />
                Edit / Paste Files
              </button>
            </div>

            <div className="text-xs text-slate-500">
              Active target:{" "}
              <strong className="font-semibold text-slate-900">{scan.projectName}</strong>{" "}
              <span className="font-mono text-slate-400">({scan.sourceLabel})</span>
            </div>
          </div>

          {sourceMode === "presets" && (
            <div className="mt-3.5 grid gap-3 md:grid-cols-3">
              {STACK_PRESETS.map((preset) => {
                const selected = preset.id === activePresetId && scan.sourceType === "preset";
                const score = scoreById.get(preset.id) ?? 0;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset)}
                    className={`rounded-lg border p-3.5 text-left transition ${
                      selected
                        ? "border-emerald-600 bg-emerald-50/40 ring-1 ring-emerald-600/20"
                        : "border-slate-200 bg-slate-50/50 hover:border-slate-300 hover:bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">
                        {preset.name}
                      </span>
                      <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700 tabular-nums">
                        {score}/100
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {preset.summary}
                    </p>
                  </button>
                );
              })}
            </div>
          )}

          {sourceMode === "github" && (
            <div className="mt-3.5 space-y-2.5">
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
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={githubLoading}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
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
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span>Quick try:</span>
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
                    className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-100"
                  >
                    {sample}
                  </button>
                ))}
              </div>
              {githubError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {githubError}
                </div>
              )}
            </div>
          )}

          {sourceMode === "custom" && (
            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span>
                Edit or add config files directly inside the{" "}
                <strong className="text-slate-900">Code Inspector</strong> below, then click{" "}
                <strong className="text-emerald-700">Re-Scan</strong>.
              </span>
              <input
                type="text"
                value={customProjectName}
                onChange={(e) => setCustomProjectName(e.target.value)}
                aria-label="Custom Project Name"
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>
          )}
        </section>

        {/* 4-Column KPI Strip */}
        <ScoreCards scan={scan} />

        {/* Active View Tab Content */}
        {viewTab === "overview" && (
          <div className="space-y-6">
            <TopologyMap
              scan={scan}
              simulateOptimized={simulateOptimized}
              onToggleSimulate={() => setSimulateOptimized((v) => !v)}
            />

            {/* Bottom Summary Row: Executive Diagnosis + Top Findings Quick Links */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-6">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-emerald-600" />
                    <h2 className="text-sm font-bold text-slate-900">
                      Adaption AI Diagnosis
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setViewTab("adaption")}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                  >
                    View Diffs &amp; Q&amp;A
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
                {remediationLoading && !remediation ? (
                  <div className="mt-4 flex items-center gap-2 text-xs text-slate-500">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600" />
                    Synthesizing architecture diagnosis...
                  </div>
                ) : remediation ? (
                  <p className="mt-3 text-sm leading-relaxed text-slate-600">
                    {remediation.executiveDiagnosis}
                  </p>
                ) : null}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-6">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900">
                    Top Critical Violations
                  </h2>
                  <button
                    type="button"
                    onClick={() => setViewTab("inspector")}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-slate-900"
                  >
                    Inspect All {scan.findings.length} in Code
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="mt-3 space-y-2">
                  {scan.findings.slice(0, 3).map((f) => (
                    <div
                      key={f.id}
                      onClick={() => setViewTab("inspector")}
                      className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs hover:bg-slate-100"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${
                            f.severity === "critical" ? "bg-rose-600" : "bg-amber-500"
                          }`}
                        />
                        <span className="truncate font-semibold text-slate-800">
                          {f.title}
                        </span>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] text-slate-500">
                        {f.file}:{f.line}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {viewTab === "inspector" && (
          <FindingsLedger
            findings={scan.findings}
            files={files}
            onFilesChange={setFiles}
            onRescan={handleRescanFiles}
          />
        )}

        {viewTab === "adaption" && (
          <AdaptionPanel
            scan={scan}
            remediation={remediation}
            loading={remediationLoading}
            selectedModel={selectedModel}
            onModelChange={setSelectedModel}
            onRunRemediation={(m) => void runAdaptionRemediation(scan, files, m)}
          />
        )}
      </main>
    </div>
  );
}
