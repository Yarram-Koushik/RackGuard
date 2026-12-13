"use client";

import { ReactNode, useState } from "react";
import { Severity } from "@/lib/types";
import { AlertCircle, AlertTriangle, Info, ShieldAlert, ShieldCheck } from "lucide-react";

export type Tone = "neutral" | "positive" | "critical" | "high" | "medium" | "brand";

const TONE_STYLE: Record<Tone, string> = {
  neutral:
    "border-[var(--border-default)] bg-[var(--sev-low-bg)] text-[var(--sev-low-fg)]",
  positive:
    "border-emerald-200 bg-[var(--positive-bg)] text-[var(--positive-fg)]",
  critical:
    "border-red-200 bg-[var(--sev-critical-bg)] text-[var(--sev-critical-fg)]",
  high:
    "border-orange-200 bg-[var(--sev-high-bg)] text-[var(--sev-high-fg)]",
  medium:
    "border-yellow-200 bg-[var(--sev-medium-bg)] text-[var(--sev-medium-fg)]",
  brand:
    "border-blue-200 bg-[var(--brand-tint)] text-[var(--brand-primary)]",
};

const SEVERITY_META: Record<
  Severity,
  { tone: Tone; dot: string; label: string; icon: typeof AlertCircle }
> = {
  critical: {
    tone: "critical",
    dot: "bg-[var(--sev-critical-fg)]",
    label: "Critical",
    icon: ShieldAlert,
  },
  high: {
    tone: "high",
    dot: "bg-[var(--sev-high-fg)]",
    label: "High",
    icon: AlertTriangle,
  },
  medium: {
    tone: "medium",
    dot: "bg-[var(--sev-medium-fg)]",
    label: "Medium",
    icon: AlertCircle,
  },
  low: {
    tone: "neutral",
    dot: "bg-[var(--sev-low-fg)]",
    label: "Low",
    icon: ShieldCheck,
  },
};

export function StatusChip({
  tone = "neutral",
  children,
  className = "",
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[var(--radius-chip)] border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${TONE_STYLE[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function SeverityBadge({ severity }: { severity: Severity }) {
  const meta = SEVERITY_META[severity];
  const Icon = meta.icon;
  return (
    <StatusChip tone={meta.tone} className="min-w-[84px] justify-center">
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{meta.label}</span>
    </StatusChip>
  );
}

export function SeverityDot({ severity }: { severity: Severity }) {
  return (
    <span
      className={`inline-block h-2 w-2 shrink-0 rounded-full ${SEVERITY_META[severity].dot}`}
      aria-label={SEVERITY_META[severity].label}
    />
  );
}

export function SectionHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0">
        <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
          {title}
        </h2>
        <p className="mt-1 max-w-[80ch] text-sm font-normal text-[var(--text-secondary)]">
          {description}
        </p>
      </div>
      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
      )}
    </div>
  );
}

export function InfoPopover({
  label,
  content,
}: {
  label: string;
  content: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        aria-label={label}
        aria-expanded={open}
        className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors duration-150 hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
      >
        <Info className="h-3.5 w-3.5" />
      </button>
      {open && (
        <div
          role="tooltip"
          className="absolute right-0 top-7 z-30 w-64 rounded-[var(--radius-control)] border border-[var(--border-default)] bg-[var(--bg-card)] p-3 text-xs font-normal leading-relaxed text-[var(--text-secondary)] shadow-lg"
        >
          {content}
        </div>
      )}
    </span>
  );
}
