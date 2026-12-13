export type Severity = "critical" | "high" | "medium" | "low";

export type FindingCategory =
  | "dpdp-compliance"
  | "cost-egress"
  | "india-latency"
  | "security-reliability";

export interface FileInput {
  path: string;
  content: string;
}

export interface Finding {
  id: string;
  ruleId: string;
  title: string;
  category: FindingCategory;
  severity: Severity;
  file: string;
  line: number;
  snippet: string;
  impact: string;
  monthlyInrImpact: number;
  dpdpClause?: string;
  fixSummary: string;
  confidence?: "High" | "Medium" | "Low";
  isPlaceholder?: boolean;
}

export interface CostLineItem {
  resource: string;
  currentSetup: string;
  currentMonthlyUsd: number;
  currentMonthlyInr: number;
  optimizedSetup: string;
  optimizedMonthlyInr: number;
  monthlySavingsInr: number;
}

export interface TopologyNode {
  id: string;
  label: string;
  kind: "users" | "edge" | "compute" | "database" | "external";
  region: string;
  status: "healthy" | "warning" | "critical";
  latencyMs?: number;
}

export interface TopologyEdge {
  from: string;
  to: string;
  label: string;
  status: "healthy" | "warning" | "critical";
}

export interface ScanResult {
  projectName: string;
  sourceType: "preset" | "paste" | "github";
  sourceLabel: string;
  scannedFiles: { path: string; lines: number; kind: string }[];
  overallScore: number;
  scores: {
    dpdp: number;
    costEfficiency: number;
    latency: number;
    security: number;
  };
  detectedRegion: string;
  estimatedIndiaRttMs: number;
  optimizedIndiaRttMs: number;
  totalCurrentMonthlyInr: number;
  totalOptimizedMonthlyInr: number;
  monthlySavingsInr: number;
  annualSavingsInr: number;
  costBreakdown: CostLineItem[];
  findings: Finding[];
  topology: {
    nodes: TopologyNode[];
    edges: TopologyEdge[];
  };
  scannedAt: string;
}

export interface RemediationPatch {
  file: string;
  description: string;
  diff: string;
}

export interface AdaptionRemediation {
  executiveDiagnosis: string;
  confidence?: "High" | "Medium" | "Low";
  assumptions?: string[];
  priorityPlan: {
    step: string;
    rationale: string;
    effort: string;
  }[];
  patches: RemediationPatch[];
  telemetry: {
    mode: "live-adaption" | "deterministic-fallback";
    model: string;
    latencyMs: number;
    totalTokens?: number;
    endpoint: string;
  };
}
