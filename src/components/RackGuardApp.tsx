"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { analyzeStack } from "@/lib/analyzer";
import { STACK_PRESETS, StackPreset } from "@/lib/presets";
import { AdaptionRemediation, FileInput, ScanResult } from "@/lib/types";
import {
  Activity,
  ChevronDown,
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
  Settings,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import { ScoreCards } from "./ScoreCards";
import { TopologyMap } from "./TopologyMap";
import { FindingsLedger } from "./FindingsLedger";
import { AdaptionPanel } from "./AdaptionPanel";
import { InfoPopover, StatusChip } from "./ui/Primitives";

type SourceMode = "presets" | "github" | "custom";
type NavSection = "overview" | "architecture" | "finops" | "findings" | "ai-architect";

const INITIAL_PRESET = STACK_PRESETS[0];
const INITIAL_SCAN = analyzeStack({
  projectName: INITIAL_PRESET.name,
  sourceType: "preset",
  sourceLabel: `Preset · ${INITIAL_PRESET.name}`,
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
  { id: "gemma-4-26b-a4b-it", label: "Fast synthesis (default)" },
  { id: "qwen3.8-27b", label: "Code & diff precision" },
  { id: "deepseek-v4-flash", label: "High-context reasoning" },
];

const NAV_ITEMS: { id: NavSection; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "overview", label: "Executive overview", icon: LayoutDashboard },
  { id: "architecture", label: "Architecture & latency", icon: Activity },
  { id: "finops", label: "USD-to-INR FinOps", icon: IndianRupee },
  { id: "findings", label: "Findings ledger", icon: ShieldCheck },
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
    `- **India Readiness Index:** ${scan.overallScore}/100 (DPDP: ${scan.scores.dpdp}, Cost: ${scan.scores.costEfficiency}, Latency: ${scan.scores.latency}, Security: ${scan.scores.security})`,
    `- **Detected Region:** ${scan.detectedRegion} (~${scan.estimatedIndiaRttMs} ms India RTT -> ~${scan.optimizedIndiaRttMs} ms optimized)`,
    `- **Estimated Monthly Spend:** ₹${scan.totalCurrentMonthlyInr.toLocaleString("en-IN")}/mo -> ₹${scan.totalOptimizedMonthlyInr.toLocaleString("en-IN")}/mo (Savings: ₹${scan.monthlySavingsInr.toLocaleString("en-IN")}/mo | ₹${scan.annualSavingsInr.toLocaleString("en-IN")}/yr)`,
    ``,
    `## Findings (${scan.findings.length})`,
    ...scan.findings.map(
      (f) =>
        `- **[${f.severity.toUpperCase()}] ${f.id} (${f.ruleId}) — ${f.title}** (\`${f.file}:${f.line}\` · Confidence: ${f.confidence || "High"})\n  - Impact: ${f.impact}\n  - Fix: ${f.fixSummary}`
    ),
  ];

  if (remediation) {
    lines.push(
      ``,
      `## AI Architect Diagnosis`,
      remediation.executiveDiagnosis,
      ``,
      `## Proposed Patches`
    );
    for (const p of remediation.patches) {
      lines.push(`### ${p.file}`, p.description, "```diff", p.diff, "```");
    }
  }

  return lines.join("\n");
}

function buildCsvReport(scan: ScanResult): string {
  const escape = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const header = [
    "Finding ID",
    "Rule ID",
    "Severity",
    "Confidence",
    "Title",
    "File",
    "Line",
    "Clause",
    "Monthly Savings INR",
    "Remediation",
  ].join(",");
  const rows = scan.findings.map((f) =>
    [
      escape(f.id),
      escape(f.ruleId),
      escape(f.severity),
      escape(f.confidence || "High"),
      escape(f.title),
      escape(f.file),
      escape(f.line),
      escape(f.dpdpClause || ""),
      escape(f.monthlyInrImpact),
      escape(f.fixSummary),
    ].join(",")
  );
  return [header, ...rows].join("\n");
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
  const [scanLoading, setScanLoading] = useState(false);
  const [simulateOptimized, setSimulateOptimized] = useState(false);
  const [focusedFindingId, setFocusedFindingId] = useState<string | null>(null);

  const [repoUrl, setRepoUrl] = useState(
    "https://github.com/fastapi/full-stack-fastapi-template"
  );
  const [githubError, setGithubError] = useState<string | null>(null);

  const [customProjectName, setCustomProjectName] = useState("Custom Indian Stack");
  const [customFiles, setCustomFiles] = useState<FileInput[]>([
    {
      path: "infra/main.tf",
      content: `provider "aws" {\n  region = "ap-south-1"\n}\n\nresource "aws_db_instance" "app_db" {\n  engine         = "postgres"\n  instance_class = "db.t4g.medium"\n}\n`,
    },
    {
      path: "docker-compose.yml",
      content: `services:\n  api:\n    image: node:22-alpine\n    ports:\n      - "3000:3000"\n`,
    },
  ]);
  const [activeCustomIdx, setActiveCustomIdx] = useState(0);

  const [selectedModel, setSelectedModel] = useState("gemma-4-26b-a4b-it");
  const [remediation, setRemediation] = useState<AdaptionRemediation | null>(null);
  const [remediationLoading, setRemediationLoading] = useState(true);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const reqSeqRef = useRef(0);

  const scoreById = useMemo(
    () => new Map(PRESET_SCORES.map((item) => [item.id, item.score])),
    []
  );

  // Scroll-spy via IntersectionObserver + top-of-page fallback
  useEffect(() => {
    const sectionIds: NavSection[] = [
      "overview",
      "architecture",
      "finops",
      "findings",
      "ai-architect",
    ];
    const observer = new IntersectionObserver(
      (entries) => {
        if (window.scrollY < 120) {
          setActiveNav("overview");
          return;
        }
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target?.id) {
          const id = visible[0].target.id as NavSection;
          setActiveNav(id);
        }
      },
      { rootMargin: "-90px 0px -55% 0px", threshold: [0.05, 0.2] }
    );

    for (const id of sectionIds) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }

    const onScroll = () => {
      if (window.scrollY < 100) setActiveNav("overview");
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, [scan.scannedAt]);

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
      // Handled inside API fallback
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
      .catch(() => {})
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
    setSourceMode("presets");
    setActivePresetId(preset.id);
    setFiles(preset.files);
    setSelectedFile(preset.files[0]?.path || "");
    setFocusedFindingId(null);
    setGithubError(null);
    const nextScan = analyzeStack({
      projectName: preset.name,
      sourceType: "preset",
      sourceLabel: `Preset · ${preset.name}`,
      files: preset.files,
    });
    setScan(nextScan);
    void runAdaptionRemediation(nextScan, preset.files);
  };

  const handleScanGithub = async (targetUrl?: string) => {
    const url = (targetUrl ?? repoUrl).trim();
    if (!url) return;
    setScanLoading(true);
    setGithubError(null);
    setFocusedFindingId(null);
    setRemediation(null);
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
      setScanLoading(false);
    }
  };

  const handleScanCustom = () => {
    const nonEmpty = customFiles.filter((f) => f.content.trim().length > 0);
    if (nonEmpty.length === 0) return;
    setFocusedFindingId(null);
    setFiles(nonEmpty);
    setSelectedFile(nonEmpty[0]?.path || "");
    const nextScan = analyzeStack({
      projectName: customProjectName.trim() || "Custom Stack",
      sourceType: "paste",
      sourceLabel: `Custom · ${nonEmpty.length} file(s)`,
      files: nonEmpty,
    });
    setScan(nextScan);
    void runAdaptionRemediation(nextScan, nonEmpty);
  };

  const handleRescanInspectorFiles = () => {
    const nonEmpty = files.filter((f) => f.content.trim().length > 0);
    if (nonEmpty.length === 0) return;
    setFocusedFindingId(null);
    const nextScan = analyzeStack({
      projectName: scan.projectName,
      sourceType: "paste",
      sourceLabel: `Edited · ${nonEmpty.length} file(s)`,
      files: nonEmpty,
    });
    setScan(nextScan);
    void runAdaptionRemediation(nextScan, nonEmpty);
  };

  const handleUploadCustomFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    const loaded: FileInput[] = [];
    for (const file of Array.from(fileList)) {
      const content = await file.text();
      loaded.push({ path: file.name, content: content.slice(0, 15000) });
    }
    const merged = [...customFiles, ...loaded];
    setCustomFiles(merged);
    setActiveCustomIdx(merged.length - 1);
    e.target.value = "";
  };

  const handleExport = (format: "md" | "csv" | "pdf") => {
    setExportOpen(false);
    const slug = scan.projectName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    if (format === "pdf") {
      window.print();
      return;
    }
    const content =
      format === "md" ? buildMarkdownReport(scan, remediation) : buildCsvReport(scan);
    const mime =
      format === "md" ? "text/markdown;charset=utf-8" : "text/csv;charset=utf-8";
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slug}-rackguard-audit.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const jumpToSection = (section: NavSection) => {
    setActiveNav(section);
    setMobileMenuOpen(false);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `#${section}`);
    }
    const el = document.getElementById(section);
    if (el) {
      const top = el.getBoundingClientRect().top + window.scrollY - 76;
      window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    }
  };

  const totalLines = scan.scannedFiles.reduce((s, f) => s + f.lines, 0);

  const renderSidebarContent = (iconOnly: boolean) => (
    <div className="flex h-full flex-col justify-between text-[var(--sidebar-text)]">
      <div className="space-y-6 overflow-y-auto">
        {/* Brand */}
        <div className="flex items-center justify-between px-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-white/10 text-white">
              <ShieldCheck className="h-4 w-4" />
            </div>
            {!iconOnly && (
              <div>
                <div className="text-sm font-semibold text-white">RackGuard</div>
                <div className="text-xs text-[var(--sidebar-text)]">
                  FinOps &amp; DPDP Audit
                </div>
              </div>
            )}
          </div>
          {mobileMenuOpen && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation drawer"
              className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-control)] text-[var(--sidebar-text)] hover:text-white md:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Workspace Navigation */}
        <div>
          {!iconOnly && (
            <div className="mb-2 px-3 text-xs font-medium text-[var(--sidebar-text)]">
              Workspace
            </div>
          )}
          <nav className="space-y-1" aria-label="Audit sections">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => jumpToSection(item.id)}
                  title={item.label}
                  className={`flex h-10 w-full items-center gap-3 rounded-r-[var(--radius-control)] px-3 text-left text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] ${
                    active
                      ? "border-l-2 border-[var(--brand-primary)] bg-[var(--sidebar-active-bg)] text-[var(--sidebar-text-active)]"
                      : "border-l-2 border-transparent text-[var(--sidebar-text)] hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {!iconOnly && <span>{item.label}</span>}
                </button>
              );
            })}
          </nav>
        </div>

        {!iconOnly && (
          <>
            <div className="border-t border-white/10" />

            {/* Projects List */}
            <div>
              <div className="mb-2 px-3 text-xs font-medium text-[var(--sidebar-text)]">
                Projects
              </div>
              <div className="space-y-1">
                {STACK_PRESETS.map((preset) => {
                  const active =
                    preset.id === activePresetId && scan.sourceType === "preset";
                  const score = scoreById.get(preset.id) ?? 0;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        handleSelectPreset(preset);
                        setMobileMenuOpen(false);
                      }}
                      className={`flex h-10 w-full items-center justify-between gap-2 rounded-r-[var(--radius-control)] px-3 text-left text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] ${
                        active
                          ? "border-l-2 border-[var(--brand-primary)] bg-[var(--sidebar-active-bg)] text-white"
                          : "border-l-2 border-transparent text-[var(--sidebar-text)] hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      <span className="truncate">{preset.name}</span>
                      <span className="tabular-nums">{score}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scanned Files */}
            <div>
              <div className="mb-2 flex items-center justify-between px-3 text-xs font-medium text-[var(--sidebar-text)]">
                <span>Scanned files</span>
                <span className="tabular-nums">{totalLines} lines</span>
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
                    className="flex h-9 w-full items-center justify-between gap-2 rounded-[var(--radius-chip)] px-3 text-left font-mono text-xs text-[var(--sidebar-text)] transition-colors hover:bg-white/5 hover:text-white"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <FileCode2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{f.path}</span>
                    </span>
                    <span className="shrink-0 tabular-nums">{f.lines}</span>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </div>

      {/* AI Connection Status (no raw model ID) */}
      <div className="mt-4 border-t border-white/10 pt-3 px-2">
        <div className="flex items-center justify-between text-xs">
          <span className="flex items-center gap-2 text-white">
            <span
              className={`h-2 w-2 rounded-full ${
                remediation?.telemetry.mode === "live-adaption"
                  ? "bg-emerald-400"
                  : "bg-amber-400"
              }`}
            />
            {!iconOnly && <span>AI Architect</span>}
          </span>
          {!iconOnly && (
            <span className="text-[var(--sidebar-text)]">
              {remediation?.telemetry.mode === "live-adaption" ? "Connected" : "Ready"}
            </span>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)]">
      {/* Desktop Sidebar (264px >=1024px) */}
      <aside className="hidden w-[264px] shrink-0 bg-[var(--sidebar-bg)] p-4 lg:sticky lg:top-0 lg:block lg:h-screen">
        {renderSidebarContent(false)}
      </aside>

      {/* Tablet Icon Rail (768px..1023px) */}
      <aside className="hidden w-[72px] shrink-0 bg-[var(--sidebar-bg)] p-3 md:sticky md:top-0 md:block md:h-screen lg:hidden">
        {renderSidebarContent(true)}
      </aside>

      {/* Mobile Drawer (<768px) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 h-full w-[264px] bg-[var(--sidebar-bg)] p-4">
            {renderSidebarContent(false)}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Top Bar (56px, white, bottom border) */}
        <header className="sticky top-0 z-30 h-14 border-b border-[var(--border-default)] bg-[var(--bg-card)]">
          <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between gap-3 px-4 sm:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--bg-card)] text-[var(--text-primary)] md:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>

              <nav
                aria-label="Breadcrumb"
                className="flex min-w-0 items-center gap-2 text-sm"
              >
                <span className="hidden text-[var(--text-muted)] sm:inline">
                  Workspace
                </span>
                <span className="hidden text-[var(--text-muted)] sm:inline">/</span>
                <span className="truncate font-semibold text-[var(--text-primary)]">
                  {scan.projectName}
                </span>
                <span className="hidden text-[var(--text-muted)] sm:inline">/</span>
                <span className="hidden text-[var(--text-secondary)] sm:inline">
                  Audit
                </span>
              </nav>

              <span className="hidden md:inline-flex">
                <StatusChip tone="neutral">
                  Showing results for: {scan.sourceLabel}
                </StatusChip>
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {simulateOptimized && (
                <StatusChip tone="brand" className="hidden sm:inline-flex">
                  Simulation on
                </StatusChip>
              )}

              {/* India-First Simulation Toggle (40px height, 8px radius) */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  role="switch"
                  aria-checked={simulateOptimized}
                  onClick={() => setSimulateOptimized((v) => !v)}
                  className={`inline-flex h-10 items-center gap-2 rounded-[var(--radius-control)] border px-3 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] ${
                    simulateOptimized
                      ? "border-[var(--brand-primary)] bg-[var(--brand-tint)] text-[var(--brand-primary)]"
                      : "border-[var(--border-default)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  <span
                    className={`inline-flex h-4 w-7 items-center rounded-full p-0.5 transition-colors ${
                      simulateOptimized
                        ? "bg-[var(--brand-primary)]"
                        : "bg-[var(--border-strong)]"
                    }`}
                  >
                    <span
                      className={`h-3 w-3 rounded-full bg-white transition-transform ${
                        simulateOptimized ? "translate-x-3" : "translate-x-0"
                      }`}
                    />
                  </span>
                  <span className="hidden whitespace-nowrap sm:inline">
                    India-First Simulation
                  </span>
                </button>
                <span className="hidden sm:inline-flex">
                  <InfoPopover
                    label="About India-First Simulation"
                    content="Previews projected architecture placement, DPDP residency status, and domestic latency if all workloads migrate to Mumbai (ap-south-1) or Bengaluru NVMe nodes."
                  />
                </span>
              </div>

              {/* Settings Popover (Model Selection moved out of bar) */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setSettingsOpen((v) => !v);
                    setExportOpen(false);
                  }}
                  aria-label="Audit engine settings"
                  aria-expanded={settingsOpen}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--bg-card)] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
                >
                  <Settings className="h-4 w-4" />
                </button>

                {settingsOpen && (
                  <div className="absolute right-0 top-12 z-40 w-64 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--bg-card)] p-4 shadow-lg">
                    <div className="text-xs font-semibold text-[var(--text-primary)]">
                      AI Architect Synthesis Mode
                    </div>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      Choose reasoning profile for remediation diffs.
                    </p>
                    <div className="mt-3 space-y-1.5">
                      {MODELS.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setSelectedModel(m.id);
                            setSettingsOpen(false);
                            void runAdaptionRemediation(scan, files, m.id);
                          }}
                          className={`flex h-9 w-full items-center justify-between rounded-[var(--radius-chip)] border px-3 text-xs font-medium transition-colors ${
                            selectedModel === m.id
                              ? "border-[var(--brand-primary)] bg-[var(--brand-tint)] text-[var(--brand-primary)]"
                              : "border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                          }`}
                        >
                          <span>{m.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Primary Export Report Dropdown (40px height, 8px radius, cobalt) */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setExportOpen((v) => !v);
                    setSettingsOpen(false);
                  }}
                  aria-expanded={exportOpen}
                  className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-control)] bg-[var(--brand-primary)] px-4 text-sm font-medium text-white transition-colors duration-150 hover:bg-[var(--brand-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] focus-visible:ring-offset-2"
                >
                  <Download className="h-4 w-4" />
                  <span className="hidden sm:inline">Export report</span>
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>

                {exportOpen && (
                  <div className="absolute right-0 top-12 z-40 w-44 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--bg-card)] py-1 shadow-lg">
                    <button
                      type="button"
                      onClick={() => handleExport("pdf")}
                      className="flex h-10 w-full items-center px-3.5 text-left text-sm text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                    >
                      PDF (Print view)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExport("md")}
                      className="flex h-10 w-full items-center px-3.5 text-left text-sm text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                    >
                      Markdown (.md)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExport("csv")}
                      className="flex h-10 w-full items-center px-3.5 text-left text-sm text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                    >
                      CSV (.csv)
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Main Workspace Content (max-width 1280, padding 32, section gap 32) */}
        <main className="mx-auto w-full min-w-0 max-w-[1280px] flex-1 space-y-8 p-4 sm:p-8">
          {/* 5.1 Single Audit Target Card */}
          <section
            aria-label="Audit target"
            className="rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--bg-card)] p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                  Audit target
                </h1>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  Select a sample stack, scan a public GitHub repository, or paste custom infrastructure configurations.
                </p>
              </div>

              {/* Segmented Control */}
              <div
                role="tablist"
                aria-label="Audit source type"
                className="inline-flex h-10 items-center rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-1 text-sm font-medium"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={sourceMode === "presets"}
                  onClick={() => setSourceMode("presets")}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-chip)] px-3 transition-colors duration-150 ${
                    sourceMode === "presets"
                      ? "bg-[var(--brand-primary)] text-white"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  Presets
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={sourceMode === "github"}
                  onClick={() => setSourceMode("github")}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-chip)] px-3 transition-colors duration-150 ${
                    sourceMode === "github"
                      ? "bg-[var(--brand-primary)] text-white"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <FolderGit2 className="h-3.5 w-3.5" />
                  GitHub
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={sourceMode === "custom"}
                  onClick={() => setSourceMode("custom")}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-chip)] px-3 transition-colors duration-150 ${
                    sourceMode === "custom"
                      ? "bg-[var(--brand-primary)] text-white"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Code2 className="h-3.5 w-3.5" />
                  Custom
                </button>
              </div>
            </div>

            {sourceMode === "presets" && (
              <div className="mt-5 grid gap-4 md:grid-cols-3">
                {STACK_PRESETS.map((preset) => {
                  const selected =
                    preset.id === activePresetId && scan.sourceType === "preset";
                  const score = scoreById.get(preset.id) ?? 0;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectPreset(preset)}
                      className={`rounded-[var(--radius-control)] p-4 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] ${
                        selected
                          ? "border-2 border-[var(--brand-primary)] bg-[var(--brand-tint)]"
                          : "border border-[var(--border-default)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[var(--text-primary)]">
                          {preset.name}
                        </span>
                        <span className="text-xs font-semibold text-[var(--text-secondary)] tabular-nums">
                          {score}/100
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                        {preset.summary}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}

            {sourceMode === "github" && (
              <div className="mt-5 space-y-3">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleScanGithub();
                  }}
                  className="flex flex-col gap-3 sm:flex-row"
                >
                  <input
                    type="url"
                    value={repoUrl}
                    onChange={(e) => setRepoUrl(e.target.value)}
                    placeholder="https://github.com/owner/repo"
                    aria-label="Public GitHub repository URL"
                    className="h-11 flex-1 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--bg-card)] px-3.5 font-mono text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]/20"
                  />
                  <button
                    type="submit"
                    disabled={scanLoading}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-[var(--radius-control)] bg-[var(--brand-primary)] px-5 text-sm font-medium text-white transition-colors duration-150 hover:bg-[var(--brand-hover)] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
                  >
                    {scanLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Scanning...
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4" />
                        Scan repository
                      </>
                    )}
                  </button>
                </form>

                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                  <span>Sample repositories (click to fill):</span>
                  {[
                    "fastapi/full-stack-fastapi-template",
                    "vercel/next-learn",
                    "n8n-io/self-hosted-ai-starter-kit",
                  ].map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => setRepoUrl(`https://github.com/${sample}`)}
                      className="inline-flex h-8 items-center rounded-[var(--radius-chip)] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3 font-mono text-xs text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)]"
                    >
                      {sample}
                    </button>
                  ))}
                </div>

                {githubError && (
                  <div className="rounded-[var(--radius-control)] border border-red-200 bg-[var(--sev-critical-bg)] px-3.5 py-2.5 text-sm text-[var(--sev-critical-fg)]">
                    {githubError}
                  </div>
                )}
              </div>
            )}

            {sourceMode === "custom" && (
              <div className="mt-5 space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <input
                    type="text"
                    value={customProjectName}
                    onChange={(e) => setCustomProjectName(e.target.value)}
                    aria-label="Custom project name"
                    placeholder="Project name"
                    className="h-11 w-full rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--bg-card)] px-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]/20 sm:max-w-xs"
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-4 text-sm font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)]">
                      <Upload className="h-4 w-4 text-[var(--text-secondary)]" />
                      <span>Upload config</span>
                      <input
                        type="file"
                        multiple
                        accept=".tf,.yml,.yaml,.ts,.js,.py,.json,.env,.example,Dockerfile"
                        onChange={handleUploadCustomFile}
                        className="sr-only"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={handleScanCustom}
                      className="inline-flex h-11 items-center gap-2 rounded-[var(--radius-control)] bg-[var(--brand-primary)] px-5 text-sm font-medium text-white transition-colors hover:bg-[var(--brand-hover)]"
                    >
                      <Play className="h-4 w-4" />
                      Scan custom files
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {customFiles.map((cf, idx) => (
                    <button
                      key={`${cf.path}-${idx}`}
                      type="button"
                      onClick={() => setActiveCustomIdx(idx)}
                      className={`inline-flex h-8 items-center rounded-[var(--radius-chip)] border px-3 font-mono text-xs transition-colors ${
                        idx === activeCustomIdx
                          ? "border-[var(--brand-primary)] bg-[var(--brand-tint)] text-[var(--brand-primary)]"
                          : "border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                      }`}
                    >
                      {cf.path}
                    </button>
                  ))}
                </div>

                <textarea
                  rows={6}
                  value={customFiles[activeCustomIdx]?.content || ""}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCustomFiles((prev) =>
                      prev.map((item, i) =>
                        i === activeCustomIdx ? { ...item, content: val } : item
                      )
                    );
                  }}
                  aria-label="Custom infrastructure configuration editor"
                  spellCheck={false}
                  className="w-full rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--code-surface)] p-4 font-mono text-xs leading-6 text-slate-100 focus:border-[var(--brand-primary)] focus:outline-none"
                />
              </div>
            )}
          </section>

          {/* 5.2 Executive Overview */}
          <ScoreCards scan={scan} loading={scanLoading} />

          {/* 5.3 & 5.4 Architecture & USD-to-INR FinOps */}
          <TopologyMap
            scan={scan}
            loading={scanLoading}
            simulateOptimized={simulateOptimized}
            onToggleSimulate={() => setSimulateOptimized((v) => !v)}
            onSelectFinding={(findingId) => {
              setFocusedFindingId(findingId);
              jumpToSection("findings");
            }}
          />

          {/* 5.5 Findings Ledger */}
          <FindingsLedger
            findings={scan.findings}
            files={files}
            estimatedIndiaRttMs={scan.estimatedIndiaRttMs}
            optimizedIndiaRttMs={scan.optimizedIndiaRttMs}
            selectedFile={selectedFile}
            focusedFindingId={focusedFindingId}
            onSelectFile={setSelectedFile}
            onFilesChange={setFiles}
            onRescan={handleRescanInspectorFiles}
            loading={scanLoading}
          />

          {/* 5.6 AI Architect */}
          <AdaptionPanel
            scan={scan}
            remediation={remediation}
            loading={remediationLoading || scanLoading}
            selectedModel={selectedModel}
            onRunRemediation={(m) => void runAdaptionRemediation(scan, files, m)}
          />
        </main>
      </div>
    </div>
  );
}
