"use client";

import { useState } from "react";
import { AdaptionRemediation, ScanResult } from "@/lib/types";
import {
  ArrowUp,
  Check,
  Clock,
  Copy,
  FileCode2,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { SectionTitle, StatusPill } from "./ui/Primitives";

const QUICK_QUESTIONS = [
  "Rack'Em Migration Plan?",
  "Mandatory DPDP Fixes?",
];

const QUESTION_PROMPTS: Record<string, string> = {
  "Rack'Em Migration Plan?":
    "How do we migrate this stack to Rack'Em Bengaluru / Mumbai with zero downtime?",
  "Mandatory DPDP Fixes?":
    "Which specific changes are mandatory for DPDP Act 2023 compliance?",
};

export function AdaptionPanel({
  scan,
  remediation,
  loading,
  selectedModel,
  onRunRemediation,
  onInspectFile,
}: {
  scan: ScanResult;
  remediation: AdaptionRemediation | null;
  loading: boolean;
  selectedModel: string;
  onRunRemediation: (model?: string) => void;
  onInspectFile: (path: string) => void;
}) {
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [qaHistory, setQaHistory] = useState<
    { q: string; a: string; mode: string; latencyMs: number; model: string }[]
  >([]);

  const handleCopy = async (text: string, idx: number) => {
    await navigator.clipboard.writeText(text);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1800);
  };

  const submitQuestion = async (rawLabel: string) => {
    const trimmed = (QUESTION_PROMPTS[rawLabel] || rawLabel).trim();
    if (!trimmed || asking) return;
    setAsking(true);
    setQuestion("");
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: trimmed,
          scan,
          model: selectedModel,
        }),
      });
      const data = (await res.json()) as {
        answer?: string;
        mode?: string;
        latencyMs?: number;
        model?: string;
      };
      setQaHistory((prev) => [
        {
          q: trimmed,
          a: data.answer || "Could not generate an answer.",
          mode: data.mode || "live-adaption",
          latencyMs: data.latencyMs || 0,
          model: data.model || selectedModel,
        },
        ...prev,
      ]);
    } finally {
      setAsking(false);
    }
  };

  const topFinding = scan.findings[0];
  const rootCauseSummary = topFinding
    ? `${topFinding.ruleId} in ${topFinding.file}:${topFinding.line} — ${topFinding.impact}`
    : "No critical misconfigurations detected in the scanned files.";
  const businessImpactSummary = `Unremediated posture retains ~₹${scan.monthlySavingsInr.toLocaleString("en-IN")}/month (₹${scan.annualSavingsInr.toLocaleString("en-IN")}/year) in avoidable spend and ~${scan.estimatedIndiaRttMs}ms India user latency.`;

  return (
    <section
      id="ai-architect"
      className="min-w-0 max-w-full overflow-hidden rounded-lg border border-slate-200 bg-white p-5 sm:p-6"
    >
      <SectionTitle
        eyebrow="05 · Engineering Intelligence"
        title="RackGuard AI Architect"
        subtitle={`Actionable architecture diagnosis and ready-to-apply diffs synthesized by Adaption AI (${selectedModel}).`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {remediation && (
              <StatusPill
                tone={
                  remediation.telemetry.mode === "live-adaption"
                    ? "emerald"
                    : "warning"
                }
                className="font-mono tabular-nums"
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    remediation.telemetry.mode === "live-adaption"
                      ? "bg-emerald-600"
                      : "bg-amber-500"
                  }`}
                />
                {remediation.telemetry.mode === "live-adaption" ? "Live" : "Fallback"} ·{" "}
                {(remediation.telemetry.latencyMs / 1000).toFixed(1)}s
                {remediation.telemetry.totalTokens
                  ? ` · ${remediation.telemetry.totalTokens.toLocaleString("en-IN")} tok`
                  : ""}
              </StatusPill>
            )}
            <button
              type="button"
              disabled={loading}
              onClick={() => onRunRemediation(selectedModel)}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              Regenerate Analysis
            </button>
          </div>
        }
      />

      {loading && !remediation ? (
        <div className="mt-6 flex items-center justify-center gap-2 rounded-md border border-slate-200 bg-slate-50 py-14 text-sm text-slate-600">
          <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
          Synthesizing architecture diagnosis and unified diffs via {selectedModel}...
        </div>
      ) : remediation ? (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left 5 cols: Diagnosis, Root Cause, Business Impact, Priority Remediation & Follow-up */}
          <div className="min-w-0 space-y-5 lg:col-span-5">
            <div className="rounded-md border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div>
                <div className="text-xs font-semibold text-slate-500">
                  Executive Diagnosis
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-800">
                  {remediation.executiveDiagnosis}
                </p>
              </div>

              <div className="grid gap-3 border-t border-slate-200 pt-3 text-xs sm:grid-cols-2">
                <div>
                  <div className="font-semibold text-slate-700">Primary Root Cause</div>
                  <p className="mt-1 leading-relaxed text-slate-600">
                    {rootCauseSummary}
                  </p>
                </div>
                <div>
                  <div className="font-semibold text-slate-700">Business Impact</div>
                  <p className="mt-1 leading-relaxed text-slate-600">
                    {businessImpactSummary}
                  </p>
                </div>
              </div>
            </div>

            {/* Priority Remediation */}
            <div>
              <div className="mb-2.5 text-xs font-semibold text-slate-700">
                Priority Remediation Sequence
              </div>
              <div className="divide-y divide-slate-200 rounded-md border border-slate-200 bg-white">
                {remediation.priorityPlan.map((item, idx) => (
                  <div key={idx} className="p-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <span className="font-mono text-xs font-semibold text-emerald-700">
                          0{idx + 1}
                        </span>
                        <span className="text-sm font-medium text-slate-900">
                          {item.step}
                        </span>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-600">
                        <Clock className="h-3 w-3 text-slate-400" />
                        {item.effort}
                      </span>
                    </div>
                    <p className="mt-1.5 pl-6 text-xs leading-relaxed text-slate-600">
                      {item.rationale}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Relevant Source Files */}
            <div>
              <div className="mb-2 text-xs font-semibold text-slate-700">
                Relevant Source Files
              </div>
              <div className="flex flex-wrap gap-1.5">
                {scan.scannedFiles.map((f) => (
                  <button
                    key={f.path}
                    type="button"
                    onClick={() => onInspectFile(f.path)}
                    className="inline-flex items-center gap-1.5 rounded border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs text-slate-700 transition-colors hover:border-slate-300 hover:bg-white"
                  >
                    <FileCode2 className="h-3.5 w-3.5 text-slate-400" />
                    {f.path}
                  </button>
                ))}
              </div>
            </div>

            {/* Integrated Architect Query Bar */}
            <div className="space-y-3 rounded-md border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-800">
                  Query Architecture Assistant
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_QUESTIONS.map((label) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => submitQuestion(label)}
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:border-slate-300"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void submitQuestion(question);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="Ask about DPDP compliance, Rack'Em migration, or RDS sizing..."
                  className="h-9 flex-1 rounded-md border border-slate-300 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={asking || !question.trim()}
                  aria-label="Ask RackGuard Architect"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-slate-900 text-white transition-opacity hover:bg-slate-800 disabled:opacity-40"
                >
                  {asking ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ArrowUp className="h-4 w-4" />
                  )}
                </button>
              </form>

              {qaHistory.length > 0 && (
                <div className="max-h-60 space-y-2 overflow-y-auto pt-1">
                  {qaHistory.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded border border-slate-200 bg-white p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">{item.q}</span>
                        <span className="shrink-0 font-mono text-[11px] text-slate-400 tabular-nums">
                          {item.latencyMs}ms
                        </span>
                      </div>
                      <div className="mt-1.5 whitespace-pre-line leading-relaxed text-slate-700">
                        {item.a}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right 7 cols: Proposed Changes (Unified Diffs) */}
          <div className="min-w-0 space-y-4 lg:col-span-7">
            <div className="text-xs font-semibold text-slate-700">
              Proposed Changes &amp; Unified Diffs
            </div>
            {remediation.patches.map((patch, idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-md border border-slate-800 bg-[#0f172a]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900 px-4 py-2.5">
                  <div className="min-w-0">
                    <span className="font-mono text-xs font-semibold text-emerald-400">
                      {patch.file}
                    </span>
                    <span className="ml-2 text-xs text-slate-400">
                      — {patch.description}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(patch.diff, idx)}
                    className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded border border-slate-700 bg-slate-800 px-2.5 text-xs font-medium text-slate-100 transition-colors hover:bg-slate-700"
                  >
                    {copiedIdx === idx ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy Diff
                      </>
                    )}
                  </button>
                </div>

                <pre className="overflow-x-auto py-3 font-mono text-xs leading-6">
                  {patch.diff.split("\n").map((line, lIdx) => {
                    const rowCls = line.startsWith("+")
                      ? "bg-emerald-500/15 text-emerald-300"
                      : line.startsWith("-")
                        ? "bg-red-500/15 text-red-300"
                        : line.startsWith("@@")
                          ? "text-sky-300"
                          : "text-slate-300";
                    return (
                      <div key={lIdx} className={`flex px-4 ${rowCls}`}>
                        <span className="mr-4 w-6 shrink-0 select-none text-right text-slate-500 tabular-nums">
                          {lIdx + 1}
                        </span>
                        <span className="whitespace-pre">{line || " "}</span>
                      </div>
                    );
                  })}
                </pre>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
