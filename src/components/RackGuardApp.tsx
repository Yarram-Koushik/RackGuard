"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { analyzeStack } from "@/lib/analyzer";
import { STACK_PRESETS, StackPreset } from "@/lib/presets";
import { AdaptionRemediation, FileInput, ScanResult } from "@/lib/types";
import {
  Activity,
  Code2,
  Cpu,
  Download,
  FileCode2,
  FolderGit2,
  IndianRupee,
  Layers,
  LayoutDashboard,
  Loader2,
  Menu,
  Play,
  ShieldCheck,
  X,
} from "lucide-react";
import { ScoreCards } from "./ScoreCards";
import { TopologyMap } from "./TopologyMap";
import { FindingsLedger } from "./FindingsLedger";
import { AdaptionPanel } from "./AdaptionPanel";
import { StatusPill } from "./ui/Primitives";

type SourceMode = "presets" | "github" | "editor";
type NavSection = "overview" | "architecture" | "finops" | "findings" | "ai-architect";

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

const NAV_ITEMS: { id: NavSection; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "overview", label: "Executive Overview", icon: LayoutDashboard },
  { id: "architecture", label: "Architecture & Latency", icon: Activity },
  { id: "finops", label: "USD-to-INR FinOps", icon: IndianRupee },
  { id: "findings", label: "Findings Ledger", icon: ShieldCheck },
  { id: "ai-architect", label: "AI Architect", icon: Cpu },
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
  const [sourceMode, setSourceMode] = useState<SourceMode>("presets");
  const [activeNav, setActiveNav] = useState<NavSection>("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [activePresetId, setActivePresetId] = useState<string>(INITIAL_PRESET.id);
  const [files, setFiles] = useState<FileInput[]>(INITIAL_PRESET.files);
  const [selectedFile, setSelectedFile] = useState<string>(
    INITIAL_PRESET.files[0]?.path || ""
  );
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
    setSelectedFile(preset.files[0]?.path || "");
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
      setSelectedFile(data.files[0]?.path || "");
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
        sourceMode === "editor"
          ? customProjectName.trim() || "Custom Stack"
          : scan.projectName,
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

  const jumpToSection = (section: NavSection) => {
    setActiveNav(section);
    setMobileMenuOpen(false);
    const el = document.getElementById(section);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const totalLines = scan.scannedFiles.reduce((s, f) => s + f.lines, 0);

  const railContent = (
    <div className="flex h-full flex-col justify-between text-slate-200">
      <div className="space-y-6 overflow-y-auto pr-1">
        {/* Brand Identity */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-slate-800 text-emerald-400">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-semibold tracking-tight text-white">
                RackGuard
              </div>
              <div className="text-[11px] text-slate-400">
                FinOps &amp; DPDP Intelligence
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-700 text-slate-400 lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Workspace Navigation */}
        <div>
          <div className="mb-2 px-2 text-[11px] font-medium text-slate-400">
            Workspace Navigation
          </div>
          <nav className="space-y-0.5" aria-label="Workspace sections">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => jumpToSection(item.id)}
                  className={`flex h-8 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-[13px] font-medium transition-colors ${
                    active
                      ? "bg-slate-800 text-white"
                      : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-100"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? "text-emerald-400" : "text-slate-500"
                    }`}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-slate-800" />

        {/* Audit Target Sources */}
        <div className="space-y-3">
          <div className="px-2 text-[11px] font-medium text-slate-400">
            Audit Target Sources
          </div>
          <div className="grid grid-cols-3 rounded-md border border-slate-800 bg-slate-950 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setSourceMode("presets")}
              className={`flex h-7 items-center justify-center gap-1 rounded font-medium transition-colors ${
                sourceMode === "presets"
                  ? "bg-slate-800 text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Layers className="h-3 w-3" />
              Presets
            </button>
            <button
              type="button"
              onClick={() => setSourceMode("github")}
              className={`flex h-7 items-center justify-center gap-1 rounded font-medium transition-colors ${
                sourceMode === "github"
                  ? "bg-slate-800 text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <FolderGit2 className="h-3 w-3" />
              GitHub
            </button>
            <button
              type="button"
              onClick={() => {
                setSourceMode("editor");
                jumpToSection("findings");
              }}
              className={`flex h-7 items-center justify-center gap-1 rounded font-medium transition-colors ${
                sourceMode === "editor"
                  ? "bg-slate-800 text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Code2 className="h-3 w-3" />
              Custom
            </button>
          </div>

          <div className="space-y-1">
            {STACK_PRESETS.map((preset) => {
              const active =
                preset.id === activePresetId && scan.sourceType === "preset";
              const score = scoreById.get(preset.id) ?? 0;
              const dot =
                score >= 75
                  ? "bg-emerald-400"
                  : score >= 45
                    ? "bg-amber-400"
                    : "bg-red-400";
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setSourceMode("presets");
                    handleSelectPreset(preset);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full rounded-md px-2.5 py-2 text-left transition-colors ${
                    active
                      ? "bg-slate-800 text-white"
                      : "text-slate-400 hover:bg-slate-800/50 hover:text-slate-100"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-xs font-medium">
                      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
                      {preset.name}
                    </span>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                      {score}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scanned Files */}
        <div>
          <div className="mb-2 flex items-center justify-between px-2 text-[11px] font-medium text-slate-400">
            <span>Scanned Files</span>
            <span className="font-mono tabular-nums">{totalLines} ln</span>
          </div>
          <div className="space-y-0.5">
            {scan.scannedFiles.map((f) => (
              <button
                key={f.path}
                type="button"
                onClick={() => {
                  setSelectedFile(f.path);
                  jumpToSection("findings");
                }}
                className="flex h-7 w-full items-center justify-between gap-2 rounded px-2 text-left font-mono text-xs text-slate-400 transition-colors hover:bg-slate-800/60 hover:text-slate-100"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <FileCode2 className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                  <span className="truncate">{f.path}</span>
                </span>
                <span className="shrink-0 text-[11px] text-slate-500 tabular-nums">
                  {f.lines}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom AI Connection Status */}
      <div className="mt-4 border-t border-slate-800 pt-3">
        <div className="flex items-center justify-between text-xs">
          <span className="flex items-center gap-2 text-slate-300">
            <span
              className={`h-2 w-2 rounded-full ${
                remediation?.telemetry.mode === "live-adaption"
                  ? "bg-emerald-400"
                  : "bg-amber-400"
              }`}
            />
            Adaption AI
          </span>
          <span className="font-mono text-[11px] text-slate-400">
            {remediation?.telemetry.mode === "live-adaption" ? "Connected" : "Ready"}
          </span>
        </div>
        <div className="mt-1 truncate font-mono text-[11px] text-slate-500">
          {selectedModel}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#f5f6f8] text-slate-900">
      {/* Deep Navy/Charcoal Navigation Rail */}
      <aside className="hidden w-[256px] shrink-0 bg-[#0f172a] p-4 lg:sticky lg:top-0 lg:block lg:h-screen">
        {railContent}
      </aside>

      {/* Mobile / Tablet Slide-Over Rail */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-50 h-full w-[264px] bg-[#0f172a] p-4">
            {railContent}
          </aside>
        </div>
      )}

      {/* Warm Off-White Main Intelligence Workspace */}
      <div className="flex min-w-0 flex-1 flex-col overflow-x-hidden">
        {/* Compact White Header */}
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="mx-auto flex min-h-14 max-w-[1360px] flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-4 w-4" />
              </button>

              <nav
                aria-label="Breadcrumb"
                className="flex min-w-0 items-center gap-2 text-xs"
              >
                <span className="hidden text-slate-400 sm:inline">Workspace</span>
                <span className="hidden text-slate-300 sm:inline">/</span>
                <span className="truncate font-semibold text-slate-900">
                  {scan.projectName}
                </span>
                <span className="text-slate-300">/</span>
                <span className="text-slate-500">Audit</span>
              </nav>

              <span className="hidden md:inline-flex">
                <StatusPill tone="neutral" className="font-mono">
                  {scan.detectedRegion} · {scan.estimatedIndiaRttMs}ms
                </StatusPill>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedModel}
                onChange={(e) => {
                  const m = e.target.value;
                  setSelectedModel(m);
                  void runAdaptionRemediation(scan, files, m);
                }}
                aria-label="Select Adaption AI Model"
                className="h-8 rounded-md border border-slate-300 bg-white px-2.5 font-mono text-xs text-slate-800 focus:border-slate-900 focus:outline-none"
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
                className={`inline-flex h-8 items-center gap-2 rounded-md border px-3 text-xs font-medium transition-colors ${
                  simulateOptimized
                    ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <span
                  className={`inline-flex h-3.5 w-6 items-center rounded-full p-0.5 transition-colors ${
                    simulateOptimized ? "bg-emerald-600" : "bg-slate-300"
                  }`}
                >
                  <span
                    className={`h-2.5 w-2.5 rounded-full bg-white transition-transform ${
                      simulateOptimized ? "translate-x-2.5" : "translate-x-0"
                    }`}
                  />
                </span>
                <span className="whitespace-nowrap">India-First Simulation</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadReport}
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-slate-900 px-3 text-xs font-medium text-white transition-colors hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export .md</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Workspace Canvas */}
        <main className="mx-auto w-full min-w-0 max-w-[1360px] flex-1 space-y-8 overflow-x-hidden px-4 py-6 sm:px-6 lg:px-8">
          {/* Contextual GitHub Repo Scanner */}
          {sourceMode === "github" && (
            <section className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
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
                  className="h-9 flex-1 rounded-md border border-slate-300 bg-white px-3 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={githubLoading}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-slate-900 px-4 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {githubLoading ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Scanning Repository...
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
                <span>Sample repositories:</span>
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
                    className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-700 hover:border-slate-300 hover:bg-slate-100"
                  >
                    {sample}
                  </button>
                ))}
              </div>

              {githubError && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {githubError}
                </div>
              )}
            </section>
          )}

          {sourceMode === "editor" && (
            <section className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3">
              <span className="text-xs text-slate-600">
                Custom stack editing active — use{" "}
                <strong className="font-semibold text-slate-900">
                  Inspect Source Files
                </strong>{" "}
                in the Findings Ledger below to edit configs and re-scan.
              </span>
              <input
                type="text"
                value={customProjectName}
                onChange={(e) => setCustomProjectName(e.target.value)}
                aria-label="Custom Project Name"
                className="h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </section>
          )}

          {/* 1. Executive Intelligence Overview */}
          <ScoreCards scan={scan} />

          {/* 2 & 3. Architecture Canvas + Financial Intelligence */}
          <TopologyMap
            scan={scan}
            simulateOptimized={simulateOptimized}
            onToggleSimulate={() => setSimulateOptimized((v) => !v)}
          />

          {/* 4. Compliance & Findings Ledger */}
          <FindingsLedger
            findings={scan.findings}
            files={files}
            selectedFile={selectedFile}
            onSelectFile={setSelectedFile}
            onFilesChange={setFiles}
            onRescan={handleRescanFiles}
          />

          {/* 5. First-Class AI Architect */}
          <AdaptionPanel
            scan={scan}
            remediation={remediation}
            loading={remediationLoading}
            selectedModel={selectedModel}
            onRunRemediation={(m) => void runAdaptionRemediation(scan, files, m)}
            onInspectFile={(path) => {
              setSelectedFile(path);
              jumpToSection("findings");
            }}
          />
        </main>
      </div>
    </div>
  );
}
