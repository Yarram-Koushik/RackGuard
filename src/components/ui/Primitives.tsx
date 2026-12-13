"use client";

import { ReactNode } from "react";
import { Severity } from "@/lib/types";

export type Tone = "neutral" | "emerald" | "critical" | "warning" | "info";

const TONE_BADGE: Record<Tone, string> = {
  neutral: "border-[#262932] bg-[#1c1f26] text-[#9ca3af]",
  emerald: "border-emerald-500/25 bg-emerald-500/10 text-emerald-400",
  critical: "border-red-500/25 bg-red-500/10 text-red-400",
  warning: "border-amber-500/25 bg-amber-500/10 text-amber-400",
  info: "border-blue-500/25 bg-blue-500/10 text-blue-400",
};

const SEVERITY_CONFIG: Record<
  Severity,
  { dot: string; badge: string; label: string }
> = {
  critical: {
    dot: "bg-red-500",
    badge: TONE_BADGE.critical,
    label: "Critical",
  },
  high: {
    dot: "bg-amber-500",
    badge: TONE_BADGE.warning,
    label: "High",
  },
  medium: {
    dot: "bg-blue-400",
    badge: TONE_BADGE.info,
    label: "Medium",
  },
  low: {
    dot: "bg-[#6b7280]",
    badge: TONE_BADGE.neutral,
    label: "Low",
  },
};

export function StatusBadge({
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
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${TONE_BADGE[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function SeverityIndicator({ severity }: { severity: Severity }) {
  const cfg = SEVERITY_CONFIG[severity];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${cfg.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

export function SeverityDot({ severity }: { severity: Severity }) {
  return (
    <span
      className={`h-2 w-2 shrink-0 rounded-full ${SEVERITY_CONFIG[severity].dot}`}
      aria-label={SEVERITY_CONFIG[severity].label}
    />
  );
}

export function SectionHeader({
  level,
  title,
  description,
  rightSlot,
}: {
  level?: string;
  title: string;
  description?: string;
  rightSlot?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <div className="flex items-center gap-2">
          {level && (
            <span className="font-mono text-xs font-medium text-[#6b7280]">
              {level}
            </span>
          )}
          <h2 className="text-base font-semibold tracking-tight text-[#f3f4f6]">
            {title}
          </h2>
        </div>
        {description && (
          <p className="mt-1 text-sm text-[#9ca3af]">{description}</p>
        )}
      </div>
      {rightSlot && <div className="flex items-center gap-2">{rightSlot}</div>}
    </div>
  );
}
