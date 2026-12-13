"use client";

import { useState } from "react";
import { AdaptionRemediation, ScanResult } from "@/lib/types";
import { ArrowUp, Check, Copy, Loader2, RefreshCw } from "lucide-react";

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
    <aside className="flex flex-col justify-between rounded-lg border border-[#27272a] bg-[#111113]">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[#27272a] px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#10b981]" />
          <h2 className="text-[13px] font-semibold text-[#fafafa]">
            Adaption AI Architect
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {remediation && (
            <span className="hidden font-mono text-[11px] text-[#a1a1aa] tabular-nums sm:inline">
              {remediation.telemetry.mode === "live-adaption" ? "LIVE" : "FALLBACK"} ·{" "}
              {(remediation.telemetry.latencyMs / 1000).toFixed(1)}s
              {remediation.telemetry.totalTokens
                ? ` · ${remediation.telemetry.totalTokens.toLocaleString("en-IN")} tok`
                : ""}
            </span>
          )}
          <button
            type="button"
            disabled={loading}
            onClick={() => onRunRemediation(selectedModel)}
            className="inline-flex items-center gap-1 rounded-md border border-[#27272a] bg-[#18181b] px-2.5 py-1 text-[11px] font-medium text-[#fafafa] transition-colors hover:border-[#3f3f46] disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <RefreshCw className="h-3 w-3" />
            )}
            Regenerate
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 space-y-5 p-4">
        {loading && !remediation ? (
          <div className="flex items-center justify-center gap-2 py-14 text-xs text-[#a1a1aa]">
            <Loader2 className="h-4 w-4 animate-spin text-[#10b981]" />
            Synthesizing patches with {selectedModel}...
          </div>
        ) : remediation ? (
          <>
            {/* Executive Diagnosis */}
            <div>
              <div className="text-[11px] font-medium uppercase tracking-wider text-[#71717a]">
                Executive Diagnosis
              </div>
              <p className="mt-2 text-[13px] leading-relaxed text-[#e4e4e7]">
                {remediation.executiveDiagnosis}
              </p>
            </div>

            {/* Priority Remediation Steps */}
            <div>
              <div className="text-[11px] font-medium uppercase tracking-wider text-[#71717a]">
                Priority Remediation
              </div>
              <div className="mt-2 space-y-1.5">
                {remediation.priorityPlan.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-start justify-between gap-2 rounded-md border border-[#27272a] bg-[#18181b] px-3 py-2 text-xs"
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      <span className="font-mono text-[11px] font-semibold text-[#10b981]">
                        0{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="font-medium text-[#fafafa]">{item.step}</div>
                        <div className="mt-0.5 text-[11px] text-[#a1a1aa]">
                          {item.rationale}
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-[#71717a]">
                      {item.effort}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Unified Diffs */}
            <div className="space-y-3">
              {remediation.patches.map((patch, idx) => (
                <div
                  key={idx}
                  className="overflow-hidden rounded-md border border-[#27272a] bg-[#09090b]"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-[#27272a] bg-[#18181b] px-3 py-2">
                    <span className="truncate font-mono text-xs text-[#e4e4e7]">
                      {patch.file}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(patch.diff, idx)}
                      className="inline-flex shrink-0 items-center gap-1 rounded border border-[#27272a] bg-[#111113] px-2 py-0.5 text-[11px] text-[#fafafa] hover:border-[#3f3f46]"
                    >
                      {copiedIdx === idx ? (
                        <>
                          <Check className="h-3 w-3 text-[#10b981]" />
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
                  <pre className="overflow-x-auto py-2 font-mono text-[12px] leading-5">
                    {patch.diff.split("\n").map((line, lIdx) => {
                      const rowCls = line.startsWith("+")
                        ? "bg-[#10b981]/10 text-[#6ee7b7]"
                        : line.startsWith("-")
                          ? "bg-[#ef4444]/10 text-[#fca5a5]"
                          : line.startsWith("@@")
                            ? "text-[#71717a]"
                            : "text-[#a1a1aa]";
                      return (
                        <div key={lIdx} className={`flex px-3 ${rowCls}`}>
                          <span className="mr-3 w-5 select-none text-right text-[#52525b] tabular-nums">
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
          </>
        ) : null}
      </div>

      {/* Pinned Q&A Bar */}
      <div className="border-t border-[#27272a] bg-[#0e0e10] p-4 space-y-2.5">
        {qaHistory.length > 0 && (
          <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
            {qaHistory.map((item, idx) => (
              <div
                key={idx}
                className="rounded-md border border-[#27272a] bg-[#111113] p-2.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-[#fafafa]">{item.q}</span>
                  <span className="shrink-0 font-mono text-[10px] text-[#71717a]">
                    {item.latencyMs}ms
                  </span>
                </div>
                <div className="mt-1.5 whitespace-pre-line leading-relaxed text-[#a1a1aa]">
                  {item.a}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-1.5">
          {QUICK_QUESTIONS.map((label) => (
            <button
              key={label}
              type="button"
              onClick={() => submitQuestion(label)}
              className="rounded-md border border-[#27272a] bg-[#18181b] px-2 py-1 text-[11px] text-[#d4d4d8] transition-colors hover:border-[#3f3f46] hover:text-[#fafafa]"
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
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask RackGuard Architect..."
            className="flex-1 rounded-md border border-[#27272a] bg-[#09090b] px-3 py-1.5 text-xs text-[#fafafa] placeholder:text-[#71717a] focus:border-[#fafafa] focus:outline-none"
          />
          <button
            type="submit"
            disabled={asking || !question.trim()}
            aria-label="Ask RackGuard Architect"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#fafafa] text-[#09090b] transition-opacity hover:opacity-90 disabled:opacity-40"
          >
            {asking ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ArrowUp className="h-3.5 w-3.5" />
            )}
          </button>
        </form>
      </div>
    </aside>
  );
}
