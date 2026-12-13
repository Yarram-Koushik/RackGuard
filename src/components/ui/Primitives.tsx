"use client";

import { ReactNode } from "react";
import { Severity } from "@/lib/types";

export type Tone = "neutral" | "emerald" | "critical" | "warning" | "info";

const TONE_CLASSES: Record<Tone, string> = {
  neutral: "border-slate-200 bg-slate-100 text-slate-700",
  emerald: "border-emerald-200 bg-emerald-50 text-emerald-700",
  critical: "border-red-200 bg-red-50 text-red-700",
  warning: "border-amber-200 bg-amber-50 text-amber-800",
  info: "border-sky-200 bg-sky-50 text-sky-800",
};

const SEVERITY_META: Record<
  Severity,
  { dot: string; badge: string; label: string }
> = {
  critical: {
    dot: "bg-red-600",
    badge: TONE_CLASSES.critical,
    label: "Critical",
  },
  high: {
    dot: "bg-amber-500",
    badge: TONE_CLASSES.warning,
    label: "High",
  },
  medium: {
    dot: "bg-sky-500",
    badge: TONE_CLASSES.info,
    label: "Medium",
  },
  low: {
    dot: "bg-slate-400",
    badge: TONE_CLASSES.neutral,
    label: "Low",
  },
};

export function StatusPill({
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
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function SeverityBadge({ severity }: { severity: Severity }) {
  const meta = SEVERITY_META[severity];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${meta.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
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

export function SectionTitle({
  eyebrow,
  title,
  subtitle,
  actions,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <div className="font-mono text-xs font-medium text-slate-500">{eyebrow}</div>
        <h2 className="mt-0.5 text-lg font-semibold tracking-tight text-slate-900">
          {title}
        </h2>
        {subtitle && (
          <p className="mt-1 max-w-3xl text-sm text-slate-600">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
