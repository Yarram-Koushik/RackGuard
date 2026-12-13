"use client";

import { useState } from "react";
import { AdaptionRemediation, ScanResult } from "@/lib/types";
import { ArrowUp, Check, Copy, Loader2, RefreshCw, Sparkles } from "lucide-react";

const MODELS = [
  { id: "gemma-4-26b-a4b-it", label: "gemma-4-26b-a4b-it (Fast)" },
  { id: "qwen3.8-27b", label: "qwen3.8-27b (Code & Diffs)" },
  { id: "deepseek-v4-flash", label: "deepseek-v4-flash" },
];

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
  onModelChange,
  onRunRemediation,
}: {
  scan: ScanResult;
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

  return (
    <div className="space-y-6">
      {/* Control Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-emerald-400">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                Adaption AI Remediation &amp; Patch Architect
              </h2>
              {remediation && (
                <span
                  className={`rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                    remediation.telemetry.mode === "live-adaption"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-amber-200 bg-amber-50 text-amber-700"
                  }`}
                >
                  {remediation.telemetry.mode === "live-adaption"
                    ? `LIVE · ${(remediation.telemetry.latencyMs / 1000).toFixed(1)}s${
                        remediation.telemetry.totalTokens
                          ? ` · ${remediation.telemetry.totalTokens.toLocaleString("en-IN")} tok`
                          : ""
                      }`
                    : "FALLBACK"}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Verified deterministic findings synthesized into unified git diffs via{" "}
              <span className="font-mono text-slate-700">api.prod.adaptionlabs.ai</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedModel}
            onChange={(e) => {
              const m = e.target.value;
              onModelChange(m);
              onRunRemediation(m);
            }}
            aria-label="Select Adaption AI Model"
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs text-slate-800 focus:border-slate-900 focus:outline-none"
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
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Synthesizing...
              </>
            ) : (
              <>
                <RefreshCw className="h-3.5 w-3.5" />
                Regenerate Patches
              </>
            )}
          </button>
        </div>
      </div>

      {/* Diagnosis + Plan + Architect Q&A */}
      {loading && !remediation ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-16 text-sm text-slate-600">
          <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
          Synthesizing verified fixes with Adaption AI ({selectedModel})...
        </div>
      ) : remediation ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left 7 cols: Unified Diffs */}
          <div className="space-y-4 lg:col-span-7">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Executive Architecture Diagnosis
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">
                {remediation.executiveDiagnosis}
              </p>
            </div>

            {remediation.patches.map((patch, idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-xl border border-slate-200 bg-[#0f172a] shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900 px-4 py-2.5">
                  <div>
                    <span className="font-mono text-xs font-bold text-emerald-400">
                      {patch.file}
                    </span>
                    <span className="ml-2 text-xs text-slate-400">
                      — {patch.description}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(patch.diff, idx)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-100 hover:bg-slate-700"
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
                        ? "bg-rose-500/15 text-rose-300"
                        : line.startsWith("@@")
                          ? "text-sky-300"
                          : "text-slate-300";
                    return (
                      <div key={lIdx} className={`flex px-4 ${rowCls}`}>
                        <span className="mr-4 w-5 shrink-0 select-none text-right text-slate-500 tabular-nums">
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

          {/* Right 5 cols: Priority Plan + Interactive Architect Q&A */}
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Priority Migration Plan
              </div>
              <div className="mt-3 space-y-2.5">
                {remediation.priorityPlan.map((item, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-3"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-bold text-emerald-700">
                        STEP 0{idx + 1}
                      </span>
                      <span className="rounded bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600 border border-slate-200">
                        {item.effort}
                      </span>
                    </div>
                    <div className="mt-1 text-xs font-bold text-slate-900">
                      {item.step}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {item.rationale}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Ask RackGuard Architect
                </h3>
                <p className="text-xs text-slate-500">
                  Ask follow-up questions grounded in your scan via Adaption AI
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {QUICK_QUESTIONS.map((label) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => submitQuestion(label)}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-100"
                  >
                    {label}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void submitQuestion(question);
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="Ask about DPDP clauses, Rack'Em migration..."
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={asking || !question.trim()}
                  aria-label="Ask RackGuard Architect"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-40"
                >
                  {asking ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ArrowUp className="h-4 w-4" />
                  )}
                </button>
              </form>

              {qaHistory.length > 0 && (
                <div className="max-h-72 space-y-2.5 overflow-y-auto pt-1">
                  {qaHistory.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900">{item.q}</span>
                        <span className="shrink-0 font-mono text-[10px] text-slate-500">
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
        </div>
      ) : null}
    </div>
  );
}
