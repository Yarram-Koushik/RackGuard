"use client";

import { useState } from "react";
import { AdaptionRemediation, ScanResult } from "@/lib/types";
import { ArrowUp, Check, Copy, Loader2, RefreshCw } from "lucide-react";
import { SectionHeader, StatusBadge } from "./ui/Primitives";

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
}: {
  scan: ScanResult;
  remediation: AdaptionRemediation | null;
  loading: boolean;
  selectedModel: string;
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
    <section
      id="ai-architect"
      className="rounded-lg border border-[#262932] bg-[#16181d] p-5"
    >
      <SectionHeader
        level="05"
        title="Adaption AI Architect & Remediation"
        description={`Grounded synthesis of deterministic findings into copyable patches via ${selectedModel}.`}
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            {remediation && (
              <StatusBadge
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
                      ? "bg-emerald-400"
                      : "bg-amber-400"
                  }`}
                />
                {remediation.telemetry.mode === "live-adaption" ? "Live" : "Fallback"}{" "}
                · {(remediation.telemetry.latencyMs / 1000).toFixed(1)}s
                {remediation.telemetry.totalTokens
                  ? ` · ${remediation.telemetry.totalTokens.toLocaleString("en-IN")} tok`
                  : ""}
              </StatusBadge>
            )}
            <button
              type="button"
              disabled={loading}
              onClick={() => onRunRemediation(selectedModel)}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#262932] bg-[#1c1f26] px-3 text-xs font-medium text-[#f3f4f6] transition-colors hover:border-[#353945] disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              Regenerate
            </button>
          </div>
        }
      />

      {loading && !remediation ? (
        <div className="mt-6 flex items-center justify-center gap-2 rounded-md border border-[#262932] bg-[#111215] py-14 text-sm text-[#9ca3af]">
          <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
          Generating remediation plan and diffs with {selectedModel}...
        </div>
      ) : remediation ? (
        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left 5 cols: Diagnosis + Priority Remediation + Ask Architect */}
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-md border border-[#262932] bg-[#111215] p-4">
              <div className="text-xs font-medium text-[#9ca3af]">
                Executive Diagnosis
              </div>
              <p className="mt-2 text-[13px] leading-relaxed text-[#e5e7eb]">
                {remediation.executiveDiagnosis}
              </p>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-[#9ca3af]">
                Priority Remediation Sequence
              </div>
              {remediation.priorityPlan.map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-md border border-[#262932] bg-[#111215] p-3.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <span className="font-mono text-xs font-semibold text-emerald-400">
                        0{idx + 1}
                      </span>
                      <span className="text-[13px] font-medium text-[#f3f4f6]">
                        {item.step}
                      </span>
                    </div>
                    <span className="shrink-0 rounded border border-[#262932] bg-[#1c1f26] px-2 py-0.5 font-mono text-[11px] text-[#9ca3af]">
                      {item.effort}
                    </span>
                  </div>
                  <p className="mt-1.5 pl-6 text-xs leading-relaxed text-[#9ca3af]">
                    {item.rationale}
                  </p>
                </div>
              ))}
            </div>

            {/* Interactive Architect Q&A */}
            <div className="space-y-3 rounded-md border border-[#262932] bg-[#111215] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#f3f4f6]">
                  Ask RackGuard Architect
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_QUESTIONS.map((label) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => submitQuestion(label)}
                      className="rounded border border-[#262932] bg-[#1c1f26] px-2 py-1 text-[11px] text-[#d1d5db] transition-colors hover:border-[#353945] hover:text-[#f3f4f6]"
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
                  placeholder="Ask about DPDP clauses, RDS sizing, or migration..."
                  className="h-9 flex-1 rounded-md border border-[#262932] bg-[#0b0c0e] px-3 text-xs text-[#f3f4f6] placeholder:text-[#6b7280] focus:border-[#f3f4f6] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={asking || !question.trim()}
                  aria-label="Send question"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#f3f4f6] text-[#0b0c0e] transition-opacity hover:opacity-90 disabled:opacity-40"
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
                      className="rounded border border-[#262932] bg-[#0b0c0e] p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[#f3f4f6]">{item.q}</span>
                        <span className="shrink-0 font-mono text-[11px] text-[#6b7280] tabular-nums">
                          {item.latencyMs}ms
                        </span>
                      </div>
                      <div className="mt-1.5 whitespace-pre-line leading-relaxed text-[#9ca3af]">
                        {item.a}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right 7 cols: Full-width Diffs */}
          <div className="space-y-4 lg:col-span-7">
            <div className="text-xs font-medium text-[#9ca3af]">
              Recommended Infrastructure &amp; Application Patches
            </div>
            {remediation.patches.map((patch, idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-md border border-[#262932] bg-[#0b0c0e]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262932] bg-[#111215] px-4 py-2.5">
                  <div className="min-w-0">
                    <span className="font-mono text-xs font-semibold text-emerald-400">
                      {patch.file}
                    </span>
                    <span className="ml-2 text-xs text-[#9ca3af]">
                      — {patch.description}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(patch.diff, idx)}
                    className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded border border-[#262932] bg-[#1c1f26] px-2.5 text-xs font-medium text-[#f3f4f6] transition-colors hover:border-[#353945]"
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
                      ? "bg-emerald-500/10 text-emerald-300"
                      : line.startsWith("-")
                        ? "bg-red-500/10 text-red-300"
                        : line.startsWith("@@")
                          ? "text-blue-400"
                          : "text-[#9ca3af]";
                    return (
                      <div key={lIdx} className={`flex px-4 ${rowCls}`}>
                        <span className="mr-4 w-6 shrink-0 select-none text-right text-[#6b7280] tabular-nums">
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
