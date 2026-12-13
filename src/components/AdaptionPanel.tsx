"use client";

import { ReactNode, useState } from "react";
import { AdaptionRemediation, ScanResult } from "@/lib/types";
import { ArrowUp, Check, Copy, Loader2, RefreshCw } from "lucide-react";
import { InfoPopover, SectionHeader, StatusChip } from "./ui/Primitives";

const QUICK_QUESTIONS = [
  "Rack'Em migration plan?",
  "Mandatory DPDP fixes?",
];

const QUESTION_PROMPTS: Record<string, string> = {
  "Rack'Em migration plan?":
    "How do we migrate this stack to Rack'Em Bengaluru / Mumbai with zero downtime?",
  "Mandatory DPDP fixes?":
    "Which specific changes are mandatory for DPDP Act 2023 compliance?",
};

function splitLeadSentence(text: string): { lead: string; rest: string } {
  const idx = text.indexOf(". ");
  if (idx > 0) {
    return { lead: text.slice(0, idx + 1), rest: text.slice(idx + 2) };
  }
  return { lead: text, rest: "" };
}

interface ParsedDiffRow {
  kind: "header" | "hunk" | "add" | "del" | "ctx";
  oldNo: string;
  newNo: string;
  text: string;
}

function parseUnifiedDiffRows(diff: string): ParsedDiffRow[] {
  const rawLines = diff.split(/\r?\n/);
  const rows: ParsedDiffRow[] = [];
  let oldCursor = 1;
  let newCursor = 1;

  for (const line of rawLines) {
    if (line.startsWith("--- ") || line.startsWith("+++ ")) {
      rows.push({ kind: "header", oldNo: "", newNo: "", text: line });
      continue;
    }
    const hunkMatch = line.match(/^@@\s+-(\d+)(?:,\d+)?\s+\+(\d+)(?:,\d+)?\s+@@/);
    if (hunkMatch) {
      oldCursor = Math.max(1, Number(hunkMatch[1]));
      newCursor = Math.max(1, Number(hunkMatch[2]));
      rows.push({ kind: "hunk", oldNo: "...", newNo: "...", text: line });
      continue;
    }
    if (line.startsWith("+")) {
      rows.push({ kind: "add", oldNo: "", newNo: String(newCursor++), text: line });
    } else if (line.startsWith("-")) {
      rows.push({ kind: "del", oldNo: String(oldCursor++), newNo: "", text: line });
    } else {
      rows.push({
        kind: "ctx",
        oldNo: String(oldCursor++),
        newNo: String(newCursor++),
        text: line,
      });
    }
  }
  return rows;
}

function highlightHclLine(text: string): ReactNode {
  const commentIdx = text.indexOf("#");
  const codePart = commentIdx >= 0 ? text.slice(0, commentIdx) : text;
  const commentPart = commentIdx >= 0 ? text.slice(commentIdx) : "";

  const m = codePart.match(/^([+\-\s]*)(resource|provider|variable|output|ingress|egress)?(.*)$/);
  if (!m) return text;
  return (
    <>
      <span>{m[1]}</span>
      {m[2] && <span className="text-sky-300">{m[2]}</span>}
      <span>{m[3]}</span>
      {commentPart && <span className="text-slate-400">{commentPart}</span>}
    </>
  );
}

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
  const [activePatchIdx, setActivePatchIdx] = useState(0);
  const [copied, setCopied] = useState(false);
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [qaHistory, setQaHistory] = useState<
    { q: string; a: string; latencyMs: number }[]
  >([]);

  const patches = remediation?.patches || [];
  const currentPatch = patches[activePatchIdx] || patches[0] || null;
  const diffRows = currentPatch ? parseUnifiedDiffRows(currentPatch.diff) : [];

  const handleCopy = async () => {
    if (!currentPatch) return;
    await navigator.clipboard.writeText(currentPatch.diff);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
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
      const data = (await res.json()) as { answer?: string; latencyMs?: number };
      setQaHistory((prev) => [
        {
          q: trimmed,
          a: data.answer || "Could not generate an answer.",
          latencyMs: data.latencyMs || 0,
        },
        ...prev,
      ]);
    } finally {
      setAsking(false);
    }
  };

  const topFinding = scan.findings[0];
  const rootCauseText = topFinding
    ? `${topFinding.ruleId} in ${topFinding.file}:${topFinding.line} — ${topFinding.impact}`
    : "No critical misconfigurations detected in scanned files.";
  const businessImpactText =
    scan.findings.length > 0
      ? `Current topology introduces cross-border DPDP Act §16 / §8(5) compliance exposure and avoidable spend reflected in the Executive Overview.`
      : "Current baseline satisfies domestic residency and hardening checks.";

  const diag = remediation
    ? splitLeadSentence(remediation.executiveDiagnosis)
    : { lead: "", rest: "" };

  return (
    <section id="ai-architect" className="space-y-4">
      <SectionHeader
        title="AI Architect"
        description="Diagnosis, root cause, priority remediation sequence, and validated patch suggestions."
        actions={
          <div className="flex items-center gap-3">
            {remediation && (
              <div className="flex items-center gap-1 text-xs text-[var(--text-secondary)]">
                <span>
                  Generated just now · {(remediation.telemetry.latencyMs / 1000).toFixed(1)} s
                </span>
                <InfoPopover
                  label="AI generation telemetry"
                  content={`Source: ${
                    remediation.telemetry.mode === "live-adaption"
                      ? "Adaption AI live inference"
                      : "Deterministic rule fallback"
                  }${
                    remediation.telemetry.totalTokens
                      ? ` · ${remediation.telemetry.totalTokens.toLocaleString("en-IN")} tokens`
                      : ""
                  }.`}
                />
              </div>
            )}
            <button
              type="button"
              disabled={loading}
              onClick={() => onRunRemediation(selectedModel)}
              className="inline-flex h-10 items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--bg-card)] px-3.5 text-sm font-medium text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--border-strong)] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              Regenerate
            </button>
          </div>
        }
      />

      {loading && !remediation ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-96 animate-pulse rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--bg-card)] lg:col-span-5" />
          <div className="h-96 animate-pulse rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--bg-card)] lg:col-span-7" />
        </div>
      ) : remediation ? (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Left 5 cols: Diagnosis + Root Cause / Business Impact + Vertical Stepper + Q&A */}
          <div className="min-w-0 max-w-[65ch] space-y-6 lg:col-span-5">
            {/* Executive Diagnosis */}
            <div className="rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Executive diagnosis
                </h3>
                <StatusChip tone="neutral">
                  Confidence: {remediation.confidence || "High"}
                </StatusChip>
              </div>

              <p className="text-[15px] leading-6 text-[var(--text-secondary)]">
                <strong className="font-semibold text-[var(--text-primary)]">
                  {diag.lead}
                </strong>{" "}
                {diag.rest}
              </p>

              {/* Assumptions */}
              {remediation.assumptions && remediation.assumptions.length > 0 && (
                <div className="border-t border-[var(--border-default)] pt-3 text-xs text-[var(--text-secondary)]">
                  <span className="font-semibold text-[var(--text-primary)]">
                    Assumptions:{" "}
                  </span>
                  {remediation.assumptions.join(" ")}
                </div>
              )}

              {/* Root Cause & Business Impact */}
              <div className="grid gap-4 border-t border-[var(--border-default)] pt-4 text-sm sm:grid-cols-2">
                <div>
                  <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                    Root cause
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {rootCauseText}
                  </p>
                </div>
                <div>
                  <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                    Business impact
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {businessImpactText}
                  </p>
                </div>
              </div>
            </div>

            {/* Priority Remediation Vertical Stepper */}
            <div className="rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--bg-card)] p-6">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Priority remediation
              </h3>
              <ol className="mt-4 space-y-5">
                {remediation.priorityPlan.map((item, idx) => {
                  const isLast = idx === remediation.priorityPlan.length - 1;
                  return (
                    <li key={idx} className="relative flex gap-3.5">
                      {!isLast && (
                        <span
                          aria-hidden="true"
                          className="absolute left-3.5 top-7 h-[calc(100%-8px)] w-px bg-[var(--border-default)]"
                        />
                      )}
                      <span className="relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--brand-primary)] bg-[var(--brand-tint)] text-xs font-semibold text-[var(--brand-primary)] tabular-nums">
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[var(--text-primary)]">
                            {item.step}
                          </span>
                          <span className="rounded-[var(--radius-chip)] border border-[var(--border-default)] px-2 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
                            Est. {item.effort.replace(/\s*\(AI est\.\)/i, "")}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                          {item.rationale}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>

            {/* Integrated Architect Query Assistant */}
            <div className="rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Ask Architect
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_QUESTIONS.map((label) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => submitQuestion(label)}
                      className="rounded-[var(--radius-chip)] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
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
                  placeholder="Ask about DPDP clauses or migration sequencing..."
                  className="h-10 flex-1 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--bg-card)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]/20"
                />
                <button
                  type="submit"
                  disabled={asking || !question.trim()}
                  aria-label="Submit question"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-[var(--brand-primary)] text-white transition-colors hover:bg-[var(--brand-hover)] disabled:opacity-40"
                >
                  {asking ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ArrowUp className="h-4 w-4" />
                  )}
                </button>
              </form>

              {qaHistory.length > 0 && (
                <div className="max-h-60 space-y-2.5 overflow-y-auto pt-1">
                  {qaHistory.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--text-primary)]">
                          {item.q}
                        </span>
                        <span className="shrink-0 text-[var(--text-muted)] tabular-nums">
                          {(item.latencyMs / 1000).toFixed(1)} s
                        </span>
                      </div>
                      <div className="mt-1.5 whitespace-pre-line leading-relaxed text-[var(--text-secondary)]">
                        {item.a}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right 7 cols: Sticky Validated Diff Panel */}
          <div className="min-w-0 space-y-3 lg:sticky lg:top-[72px] lg:col-span-7">
            {currentPatch && (
              <p className="text-sm text-[var(--text-secondary)]">
                {currentPatch.description}
              </p>
            )}

            <div className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-default)] bg-[var(--code-surface)]">
              {/* Diff Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {patches.map((p, idx) => {
                    const active = idx === activePatchIdx;
                    return (
                      <button
                        key={`${p.file}-${idx}`}
                        type="button"
                        onClick={() => {
                          setActivePatchIdx(idx);
                          setCopied(false);
                        }}
                        className={`inline-flex h-8 items-center rounded-[var(--radius-chip)] px-3 font-mono text-xs transition-colors ${
                          active
                            ? "bg-[var(--brand-primary)] text-white"
                            : "text-slate-300 hover:bg-slate-800"
                        }`}
                      >
                        {p.file}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-chip)] border border-slate-700 px-3 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy diff</span>
                    </>
                  )}
                </button>
              </div>

              {/* Dual Old/New Line-Number Gutters */}
              <pre className="max-h-[540px] overflow-auto py-3 font-mono text-xs leading-6">
                {diffRows.map((row, rIdx) => {
                  const rowCls =
                    row.kind === "header" || row.kind === "hunk"
                      ? "text-slate-400"
                      : row.kind === "add"
                        ? "bg-[var(--diff-add-bg)] text-emerald-200"
                        : row.kind === "del"
                          ? "bg-[var(--diff-del-bg)] text-red-200"
                          : "text-slate-300";
                  return (
                    <div key={rIdx} className={`flex px-4 ${rowCls}`}>
                      <span className="w-8 shrink-0 select-none text-right text-slate-500 tabular-nums">
                        {row.oldNo}
                      </span>
                      <span className="mr-4 w-8 shrink-0 select-none text-right text-slate-500 tabular-nums">
                        {row.newNo}
                      </span>
                      <span className="whitespace-pre">
                        {row.kind === "header" || row.kind === "hunk"
                          ? row.text
                          : highlightHclLine(row.text)}
                      </span>
                    </div>
                  );
                })}
              </pre>

              {/* Mandatory AI Review Notice */}
              <div className="border-t border-slate-800 bg-slate-950/60 px-4 py-2.5 text-xs text-slate-400">
                AI-generated suggestion. Review before applying.
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
