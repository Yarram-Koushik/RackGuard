"use client";

import { useState } from "react";
import { AdaptionRemediation, FileInput, ScanResult } from "@/lib/types";
import {
  Check,
  Copy,
  Cpu,
  Loader2,
  Send,
  Sparkles,
  Terminal,
} from "lucide-react";

const MODELS = [
  { id: "gemma-4-26b-a4b-it", label: "Gemma 4 26B (Fast)" },
  { id: "qwen3.8-27b", label: "Qwen 3.8 27B (Code/Diffs)" },
  { id: "deepseek-v4-flash", label: "DeepSeek V4 Flash" },
];

const QUICK_QUESTIONS = [
  "How do we migrate this stack to Rack'Em Bengaluru / Mumbai with zero downtime?",
  "Which specific changes are mandatory for DPDP Act 2023 compliance?",
];

export function AdaptionPanel({
  scan,
  files,
  remediation,
  loading,
  selectedModel,
  onModelChange,
  onRunRemediation,
}: {
  scan: ScanResult;
  files: FileInput[];
  remediation: AdaptionRemediation | null;
  loading: boolean;
  selectedModel: string;
  onModelChange: (model: string) => void;
  onRunRemediation: (model?: string) => void;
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

  const submitQuestion = async (qText: string) => {
    const trimmed = qText.trim();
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

  return (
    <div className="rounded-xl border border-cyan-500/30 bg-[#0b1323]/95 p-5 shadow-lg shadow-cyan-950/20">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-500/40 bg-cyan-500/15 text-cyan-300">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-white">
                Adaption AI Remediation & Patch Architect
              </h2>
              {remediation && (
                <span
                  className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                    remediation.telemetry.mode === "live-adaption"
                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                      : "border-amber-500/40 bg-amber-500/15 text-amber-300"
                  }`}
                >
                  {remediation.telemetry.mode === "live-adaption"
                    ? `Live Adaption · ${remediation.telemetry.latencyMs}ms`
                    : "Deterministic Fallback"}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              Synthesizes verified static findings + {files.length} repo files into copyable unified diffs via{" "}
              <span className="font-mono text-cyan-300">api.prod.adaptionlabs.ai</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedModel}
            onChange={(e) => onModelChange(e.target.value)}
            aria-label="Select Adaption AI Model"
            className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
          >
            {MODELS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={loading}
            onClick={() => onRunRemediation(selectedModel)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Synthesizing Patches...
              </>
            ) : (
              <>
                <Cpu className="h-3.5 w-3.5" />
                {remediation ? "Regenerate with Adaption" : "Generate Patches"}
              </>
            )}
          </button>
        </div>
      </div>

      {/* Remediation Content */}
      {loading && !remediation ? (
        <div className="flex items-center justify-center gap-2.5 py-12 text-sm text-cyan-200">
          <Loader2 className="h-4 w-4 animate-spin" />
          Running Adaption AI ({selectedModel}) on verified findings...
        </div>
      ) : remediation ? (
        <div className="mt-4 space-y-5">
          {/* Diagnosis + Telemetry */}
          <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
              <span className="font-semibold uppercase tracking-wider text-cyan-300">
                Executive Architecture Diagnosis
              </span>
              <span className="font-mono">
                model={remediation.telemetry.model}
                {remediation.telemetry.totalTokens
                  ? ` · tokens=${remediation.telemetry.totalTokens}`
                  : ""}
              </span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-200">
              {remediation.executiveDiagnosis}
            </p>
          </div>

          {/* 3-Step Migration Plan */}
          <div className="grid gap-3 md:grid-cols-3">
            {remediation.priorityPlan.map((item, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-slate-800 bg-slate-950/60 p-3.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-bold text-cyan-400">
                    STEP 0{idx + 1}
                  </span>
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                    {item.effort}
                  </span>
                </div>
                <div className="mt-1.5 text-xs font-semibold text-white">
                  {item.step}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  {item.rationale}
                </p>
              </div>
            ))}
          </div>

          {/* Unified Diff Patches */}
          <div className="space-y-3">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
              <Terminal className="h-3.5 w-3.5 text-emerald-400" />
              Ready-to-Apply Infrastructure & Code Patches
            </h3>
            {remediation.patches.map((patch, idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-lg border border-slate-800 bg-[#060911]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/70 px-3.5 py-2">
                  <div>
                    <span className="font-mono text-xs font-semibold text-emerald-300">
                      {patch.file}
                    </span>
                    <span className="ml-2 text-xs text-slate-400">
                      — {patch.description}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(patch.diff, idx)}
                    className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] text-slate-200 hover:bg-slate-700"
                  >
                    {copiedIdx === idx ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        Copy Diff
                      </>
                    )}
                  </button>
                </div>
                <pre className="overflow-x-auto p-3.5 font-mono text-xs leading-relaxed">
                  {patch.diff.split("\n").map((line, lIdx) => {
                    const cls = line.startsWith("+")
                      ? "text-emerald-300 bg-emerald-500/10 block"
                      : line.startsWith("-")
                        ? "text-rose-300 bg-rose-500/10 block"
                        : line.startsWith("@@")
                          ? "text-cyan-300 block"
                          : "text-slate-400 block";
                    return (
                      <span key={lIdx} className={cls}>
                        {line || " "}
                      </span>
                    );
                  })}
                </pre>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Interactive Architect Q&A */}
      <div className="mt-6 border-t border-slate-800/80 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-200">
            Ask RackGuard Architect (Adaption AI grounded in your scan)
          </span>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_QUESTIONS.map((q, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => submitQuestion(q)}
                className="rounded-md border border-slate-700/80 bg-slate-900/70 px-2 py-1 text-[11px] text-slate-300 hover:border-cyan-500/40 hover:text-cyan-200"
              >
                {idx === 0 ? "Rack'Em Migration Plan?" : "Mandatory DPDP Fixes?"}
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitQuestion(question);
          }}
          className="mt-2.5 flex gap-2"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about DPDP Act clauses, INR cost tradeoffs, or Terraform migration..."
            className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={asking || !question.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3.5 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50"
          >
            {asking ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            Ask
          </button>
        </form>

        {qaHistory.length > 0 && (
          <div className="mt-3 space-y-2.5">
            {qaHistory.map((item, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-cyan-300">Q: {item.q}</span>
                  <span className="font-mono text-[10px] text-slate-500">
                    {item.mode} · {item.model} · {item.latencyMs}ms
                  </span>
                </div>
                <div className="mt-1.5 whitespace-pre-line leading-relaxed text-slate-200">
                  {item.a}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
