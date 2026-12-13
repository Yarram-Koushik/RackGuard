import { load as parseYaml } from "js-yaml";
import {
  CostLineItem,
  FileInput,
  Finding,
  FindingCategory,
  ScanResult,
  Severity,
  TopologyEdge,
  TopologyNode,
} from "./types";

const USD_TO_INR = 86.5;

const REGION_META: Record<
  string,
  { label: string; isIndia: boolean; rttMs: number }
> = {
  "ap-south-1": { label: "AWS Mumbai (ap-south-1)", isIndia: true, rttMs: 22 },
  "ap-south-2": { label: "AWS Hyderabad (ap-south-2)", isIndia: true, rttMs: 24 },
  "asia-south1": { label: "GCP Mumbai (asia-south1)", isIndia: true, rttMs: 23 },
  "asia-south2": { label: "GCP Delhi (asia-south2)", isIndia: true, rttMs: 20 },
  centralindia: { label: "Azure Pune (centralindia)", isIndia: true, rttMs: 25 },
  southindia: { label: "Azure Chennai (southindia)", isIndia: true, rttMs: 26 },
  "ap-southeast-1": { label: "Singapore (ap-southeast-1)", isIndia: false, rttMs: 68 },
  "us-east-1": { label: "US East Virginia (us-east-1)", isIndia: false, rttMs: 215 },
  "us-east-2": { label: "US East Ohio (us-east-2)", isIndia: false, rttMs: 225 },
  "us-west-1": { label: "US West N.Cal (us-west-1)", isIndia: false, rttMs: 248 },
  "us-west-2": { label: "US West Oregon (us-west-2)", isIndia: false, rttMs: 245 },
  "eu-west-1": { label: "EU Ireland (eu-west-1)", isIndia: false, rttMs: 158 },
  "eu-central-1": { label: "EU Frankfurt (eu-central-1)", isIndia: false, rttMs: 148 },
};

const SEVERITY_PENALTY: Record<Severity, number> = {
  critical: 26,
  high: 16,
  medium: 9,
  low: 4,
};

function findMatchingLines(
  content: string,
  regex: RegExp
): { line: number; text: string; match: RegExpMatchArray }[] {
  const lines = content.split(/\r?\n/);
  const hits: { line: number; text: string; match: RegExpMatchArray }[] = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(regex);
    if (m) {
      hits.push({ line: i + 1, text: lines[i].trim(), match: m });
    }
  }
  return hits;
}

function classifyFileKind(path: string): string {
  const lower = path.toLowerCase();
  if (lower.endsWith(".tf") || lower.endsWith(".hcl")) return "Terraform";
  if (lower.includes("docker-compose") || lower.includes("compose.")) return "Docker Compose";
  if (lower.includes("dockerfile")) return "Dockerfile";
  if (lower.includes(".env")) return "Env Config";
  if (lower.endsWith("package.json")) return "Node Manifest";
  if (lower.endsWith(".ts") || lower.endsWith(".tsx") || lower.endsWith(".js")) return "TypeScript/JS";
  if (lower.endsWith(".py")) return "Python";
  if (lower.endsWith(".yml") || lower.endsWith(".yaml")) return "YAML Config";
  return "Config/Code";
}

function parseComposeServices(files: FileInput[]): string[] {
  const services: string[] = [];
  for (const f of files) {
    if (!/compose.*\.(ya?ml)$/i.test(f.path)) continue;
    try {
      const doc = parseYaml(f.content) as { services?: Record<string, unknown> } | null;
      if (doc && typeof doc === "object" && doc.services) {
        services.push(...Object.keys(doc.services));
      }
    } catch {
      // Fall back gracefully when partial YAML snippets are pasted.
    }
  }
  return services;
}

export function analyzeStack(params: {
  projectName: string;
  sourceType: "preset" | "paste" | "github";
  sourceLabel: string;
  files: FileInput[];
}): ScanResult {
  const { projectName, sourceType, sourceLabel, files } = params;
  const findings: Finding[] = [];
  const costBreakdown: CostLineItem[] = [];
  const ruleSeq = new Map<string, number>();

  const addFinding = (item: Omit<Finding, "id">) => {
    const nextIdx = (ruleSeq.get(item.ruleId) ?? 0) + 1;
    ruleSeq.set(item.ruleId, nextIdx);
    const isExampleOrTest = /(\.example|\.sample|example|sample|test)/i.test(item.file);
    const confidence: "High" | "Medium" | "Low" =
      item.confidence ?? (isExampleOrTest ? "Low" : "High");
    findings.push({
      id: `${item.ruleId}-${nextIdx}`,
      confidence,
      isPlaceholder: item.isPlaceholder ?? (isExampleOrTest && item.ruleId === "RG-SEC-001"),
      ...item,
    });
  };

  let detectedRegion = "ap-south-1 (Assumed)";
  let detectedRegionKey = "ap-south-1";
  let hasForeignRegion = false;
  let hasForeignTelemetry = false;
  let hasExposedDb = false;
  let hasPiiLeak = false;
  let hasNatTrap = false;
  let hasOversizedDb = false;
  let hasUncachedS3 = false;
  let hasDirectForeignLlm = false;
  let hasCdn = false;

  const regionKeys = Object.keys(REGION_META);
  const regionRegex = new RegExp(`\\b(${regionKeys.join("|")})\\b`, "i");

  for (const file of files) {
    const content = file.content;

    // 1. Region & Data Residency detection
    const regionHits = findMatchingLines(content, regionRegex);
    for (const hit of regionHits) {
      const reg = hit.match[1].toLowerCase();
      const meta = REGION_META[reg];
      if (meta) {
        detectedRegionKey = reg;
        detectedRegion = meta.label;
        if (!meta.isIndia) {
          hasForeignRegion = true;
          addFinding({
            ruleId: "RG-DPDP-001",
            title: `Non-India compute/storage region (${reg})`,
            category: "dpdp-compliance",
            severity: "critical",
            file: file.path,
            line: hit.line,
            snippet: hit.text,
            impact: `Indian user traffic incurs ~${meta.rttMs}ms RTT (vs ~22ms in Mumbai/Bengaluru) and cross-border personal data transfer exposure.`,
            monthlyInrImpact: 0,
            dpdpClause: "DPDP Act 2023 §16 (Cross-Border Data Transfers)",
            fixSummary:
              "Pin primary workloads & databases to ap-south-1 (Mumbai), ap-south-2 (Hyderabad), or a Rack'Em Bengaluru/India node.",
          });
        }
        break;
      }
    }

    // 2. Indian PII logging / telemetry leakage
    const piiLogHits = findMatchingLines(
      content,
      /(console\.(log|info|debug)|logger\.\w+|sendDefaultPii\s*:\s*true).*(aadhaar|pan\b|upi|vpa|phone|mobile|kyc|sendDefaultPii)/i
    );
    const piiVarHits = findMatchingLines(
      content,
      /\b(aadhaar|panCard|panNumber|upiVpa|studentPhone)\b/i
    );
    const logContext = /(console\.|logger\.|Sentry\.init)/i.test(content);
    if (piiLogHits.length > 0 || (logContext && piiVarHits.length > 0)) {
      const hit = piiLogHits[0] || piiVarHits[0];
      hasPiiLeak = true;
      addFinding({
        ruleId: "RG-DPDP-002",
        title: "Unredacted Indian PII (Aadhaar/PAN/UPI/Phone) in logs or telemetry",
        category: "dpdp-compliance",
        severity: "critical",
        file: file.path,
        line: hit.line,
        snippet: hit.text,
        impact:
          "Raw Aadhaar, PAN, UPI VPA, or mobile numbers written to logs/APM violate data minimization and risk statutory penalties.",
        monthlyInrImpact: 0,
        dpdpClause: "DPDP Act 2023 §8(5) (Reasonable Security Safeguards)",
        fixSummary:
          "Wrap loggers with deterministic PII redaction middleware masking Aadhaar (XXXX-XXXX-1234), PAN, UPI VPAs, and +91 phone numbers.",
      });
    }

    // 3. Foreign telemetry sinks
    const telemetryHits = findMatchingLines(
      content,
      /(datadoghq\.com|ingest\.us\.sentry\.io|mixpanel\.com|segment\.io)/i
    );
    if (telemetryHits.length > 0) {
      hasForeignTelemetry = true;
      const hit = telemetryHits[0];
      addFinding({
        ruleId: "RG-DPDP-003",
        title: "US/EU third-party telemetry sink receiving production payloads",
        category: "dpdp-compliance",
        severity: "high",
        file: file.path,
        line: hit.line,
        snippet: hit.text,
        impact:
          "Application traces and error payloads stream outside India by default, complicating DPDP consent & residency audits.",
        monthlyInrImpact: 2600,
        dpdpClause: "DPDP Act 2023 §16 & §8(5)",
        fixSummary:
          "Disable sendDefaultPii, scrub payloads before export, or route logs to self-hosted OpenTelemetry/Grafana in India.",
      });
    }

    // 4. NAT Gateway USD-to-INR Egress Trap
    const natHits = findMatchingLines(
      content,
      /(aws_nat_gateway|enable_nat_gateway\s*=\s*true|nat_gateway)/i
    );
    if (natHits.length > 0) {
      hasNatTrap = true;
      const hit = natHits[0];
      const monthlyUsd = 78; // $32.40 base + ~1TB processed @ $0.045/GB
      const currentInr = Math.round(monthlyUsd * USD_TO_INR);
      const optimizedInr = 0;
      costBreakdown.push({
        resource: "NAT Gateway & Processed GB",
        currentSetup: "Managed AWS NAT Gateway (~1 TB/mo)",
        currentMonthlyUsd: monthlyUsd,
        currentMonthlyInr: currentInr,
        optimizedSetup: "VPC Gateway Endpoints + Rack'Em Flat-Bandwidth",
        optimizedMonthlyInr: optimizedInr,
        monthlySavingsInr: currentInr - optimizedInr,
      });
      addFinding({
        ruleId: "RG-COST-001",
        title: "NAT Gateway per-hour + per-GB USD egress trap",
        category: "cost-egress",
        severity: "high",
        file: file.path,
        line: hit.line,
        snippet: hit.text,
        impact: `NAT Gateways bill ~$32.40/mo idle plus $0.045/GB processed (~₹${currentInr.toLocaleString("en-IN")}/mo at ₹${USD_TO_INR}/$).`,
        monthlyInrImpact: currentInr,
        fixSummary:
          "Use free S3/DynamoDB VPC Gateway Endpoints or consolidate public-egress workloads onto flat-bandwidth Indian VPS nodes.",
      });
    }

    // 5. Oversized Managed RDS / DB Instance
    const dbHits = findMatchingLines(
      content,
      /(db\.(r6g|m6i|m5|r5)\.(large|xlarge|2xlarge)|multi_az\s*=\s*true)/i
    );
    if (dbHits.length > 0 && !hasOversizedDb) {
      hasOversizedDb = true;
      const hit = dbHits[0];
      const isXlarge = /xlarge/i.test(content);
      const isMultiAz = /multi_az\s*=\s*true/i.test(content);
      const monthlyUsd = (isXlarge ? 340 : 185) * (isMultiAz ? 1.85 : 1);
      const currentInr = Math.round(monthlyUsd * USD_TO_INR);
      const optimizedInr = isXlarge ? 5200 : 2800;
      costBreakdown.push({
        resource: "Primary Relational Database",
        currentSetup: `${isXlarge ? "db.xlarge" : "db.large"}${isMultiAz ? " Multi-AZ" : ""} Managed RDS`,
        currentMonthlyUsd: Math.round(monthlyUsd),
        currentMonthlyInr: currentInr,
        optimizedSetup: "Right-sized Managed Postgres (ap-south-1 / Rack'Em NVMe)",
        optimizedMonthlyInr: optimizedInr,
        monthlySavingsInr: currentInr - optimizedInr,
      });
      addFinding({
        ruleId: "RG-COST-002",
        title: "Overprovisioned RDS instance / Multi-AZ USD multiplier",
        category: "cost-egress",
        severity: "high",
        file: file.path,
        line: hit.line,
        snippet: hit.text,
        impact: `Estimated ₹${currentInr.toLocaleString("en-IN")}/mo in USD billing; over-spec'd for early/mid traffic and 3-4x pricier than Indian NVMe Postgres.`,
        monthlyInrImpact: currentInr - optimizedInr,
        fixSummary:
          "Right-size to single-AZ + automated point-in-time snapshots or migrate to Mumbai/Bengaluru NVMe Postgres with PgBouncer pooling.",
      });
    }

    // 6. Uncached S3 bucket egress
    const s3Hits = findMatchingLines(content, /aws_s3_bucket/i);
    if (/cloudfront|cloudflare/i.test(content)) hasCdn = true;
    if (s3Hits.length > 0 && !hasCdn && !hasUncachedS3) {
      hasUncachedS3 = true;
      const hit = s3Hits[0];
      const monthlyUsd = 115;
      const currentInr = Math.round(monthlyUsd * USD_TO_INR);
      const optimizedInr = 1650;
      costBreakdown.push({
        resource: "Object Storage & Video Egress",
        currentSetup: "Direct S3 Public Egress (~1.2 TB/mo @ $0.09/GB)",
        currentMonthlyUsd: monthlyUsd,
        currentMonthlyInr: currentInr,
        optimizedSetup: "Cloudflare R2 / India Edge CDN (Zero Egress)",
        optimizedMonthlyInr: optimizedInr,
        monthlySavingsInr: currentInr - optimizedInr,
      });
      addFinding({
        ruleId: "RG-COST-003",
        title: "Direct S3 egress without India edge CDN / zero-egress storage",
        category: "cost-egress",
        severity: "high",
        file: file.path,
        line: hit.line,
        snippet: hit.text,
        impact: `Direct S3 data transfer to Indian ISPs costs ~$0.09–$0.109/GB (~₹${currentInr.toLocaleString("en-IN")}/mo) and stalls Tier-2/3 playback.`,
        monthlyInrImpact: currentInr - optimizedInr,
        fixSummary:
          "Front object storage with an India-PoP CDN (Cloudflare / CloudFront India) or migrate static media to zero-egress R2.",
      });
    }

    // 7. Direct Foreign LLM calls without semantic cache / regional gateway
    const llmHits = findMatchingLines(content, /api\.openai\.com/i);
    if (llmHits.length > 0 && !hasDirectForeignLlm) {
      hasDirectForeignLlm = true;
      const hit = llmHits[0];
      const monthlyUsd = 95;
      const currentInr = Math.round(monthlyUsd * USD_TO_INR);
      const optimizedInr = 3400;
      costBreakdown.push({
        resource: "LLM Inference & Token Spend",
        currentSetup: "Uncached Direct Foreign GPT-4o API",
        currentMonthlyUsd: monthlyUsd,
        currentMonthlyInr: currentInr,
        optimizedSetup: "Adaption AI Flash Routing + Redis Prompt Cache",
        optimizedMonthlyInr: optimizedInr,
        monthlySavingsInr: currentInr - optimizedInr,
      });
      addFinding({
        ruleId: "RG-COST-004",
        title: "Uncached direct OpenAI API calls without prompt/semantic caching",
        category: "cost-egress",
        severity: "medium",
        file: file.path,
        line: hit.line,
        snippet: hit.text,
        impact:
          "Repeated student/user queries pay full foreign token rates in USD with no caching or PII scrubbing.",
        monthlyInrImpact: currentInr - optimizedInr,
        fixSummary:
          "Route fast queries through Adaption AI (e.g. gemma-4-26b-a4b-it / glm-5.3-flash) behind a Redis cache.",
      });
    }

    // 8. Hardcoded secrets
    const secretHits = findMatchingLines(
      content,
      /(RAZORPAY_SECRET|JWT_SECRET|AWS_SECRET_ACCESS_KEY|OPENAI_API_KEY|DATABASE_URL)\s*[:=]\s*["']?([A-Za-z0-9_:@./-]{12,})/i
    );
    for (const hit of secretHits) {
      if (/example|your_|changeme|placeholder|\$\{/i.test(hit.text)) continue;
      const isSampleFile = /(\.example|\.sample|example|sample|test)/i.test(file.path);
      addFinding({
        ruleId: "RG-SEC-001",
        title: isSampleFile
          ? "Credential pattern in example/template file (Likely placeholder)"
          : "Hardcoded credential or connection string in repo config",
        category: "security-reliability",
        severity: isSampleFile ? "low" : "critical",
        file: file.path,
        line: hit.line,
        snippet: hit.text.replace(/([:=]\s*["']?[A-Za-z0-9_:@./-]{6})[A-Za-z0-9_:@./-]+/, "$1••••••••"),
        impact: isSampleFile
          ? "Likely placeholder in template file; verify real production secrets are never committed."
          : "Committed secrets allow immediate account/database takeover if pushed to a public or shared repository.",
        monthlyInrImpact: 0,
        dpdpClause: "DPDP Act 2023 §8(5) (Secret & Credential Safeguards)",
        confidence: isSampleFile ? "Low" : "High",
        isPlaceholder: isSampleFile,
        fixSummary: isSampleFile
          ? "Confirm this template uses dummy values only and document runtime secret injection."
          : "Rotate the credential immediately and inject secrets via runtime Secret Manager / Vercel / Docker secrets.",
      });
    }

    // 9. Exposed DB/Cache ports & 0.0.0.0/0 CIDR
    const portHits = findMatchingLines(
      content,
      /(0\.0\.0\.0\/0|"(5432|6379|27017|3306):(5432|6379|27017|3306)")/
    );
    if (portHits.length > 0) {
      hasExposedDb = true;
      const hit = portHits[0];
      addFinding({
        ruleId: "RG-SEC-002",
        title: "Database or Redis port publicly exposed to 0.0.0.0/0",
        category: "security-reliability",
        severity: "critical",
        file: file.path,
        line: hit.line,
        snippet: hit.text,
        impact:
          "Publicly bound Postgres/Redis ports are scanned within minutes by automated credential-stuffing & ransomware bots.",
        monthlyInrImpact: 0,
        dpdpClause: "DPDP Act 2023 §8(5) (Prevent Unauthorized Access)",
        fixSummary:
          "Bind database/Redis to internal Docker network or private VPC subnet only (127.0.0.1 / private SG).",
      });
    }

    // 10. Unpinned :latest Docker image or privileged container
    const latestHits = findMatchingLines(content, /image:\s*\S+:latest\b/i);
    if (latestHits.length > 0) {
      addFinding({
        ruleId: "RG-SEC-003",
        title: "Unpinned :latest container tag compromises reproducible deploys",
        category: "security-reliability",
        severity: "medium",
        file: file.path,
        line: latestHits[0].line,
        snippet: latestHits[0].text,
        impact:
          "Floating :latest tags cause silent breaking runtime updates during autoscaling or container restarts.",
        monthlyInrImpact: 0,
        dpdpClause: "Supply-Chain & Runtime Integrity",
        fixSummary: "Pin immutable version tags (e.g., node:22.12-alpine, redis:7.4-alpine).",
      });
    }

    const privHits = findMatchingLines(content, /privileged:\s*true/i);
    if (privHits.length > 0) {
      addFinding({
        ruleId: "RG-SEC-004",
        title: "Container running with privileged: true",
        category: "security-reliability",
        severity: "high",
        file: file.path,
        line: privHits[0].line,
        snippet: privHits[0].text,
        impact:
          "Privileged containers disable Linux namespace isolation and allow host escape on compromise.",
        monthlyInrImpact: 0,
        dpdpClause: "DPDP Act 2023 §8(5) (Container Isolation)",
        fixSummary: "Remove privileged: true, run as non-root user, and drop unnecessary capabilities.",
      });
    }

    // 11. Dockerfile running without non-root USER
    if (/dockerfile/i.test(file.path) && !/\bUSER\s+\w+/i.test(content)) {
      addFinding({
        ruleId: "RG-SEC-005",
        title: "Dockerfile missing non-root USER directive",
        category: "security-reliability",
        severity: "medium",
        file: file.path,
        line: 1,
        snippet: content.split(/\r?\n/)[0]?.trim() || "FROM ...",
        impact:
          "Processes default to UID 0 (root) inside the container, increasing blast radius of RCE bugs.",
        monthlyInrImpact: 0,
        dpdpClause: "Least-Privilege Container Execution",
        fixSummary: "Switch to `USER node` (or dedicated app user) and `node:22-alpine` slim base.",
      });
    }
  }

  // Baseline compute cost line item so every scan shows a meaningful INR comparison
  const composeServices = parseComposeServices(files);
  const serviceCount = Math.max(1, composeServices.length || files.length);
  const baseComputeUsd = 45 + serviceCount * 18;
  const baseComputeInr = Math.round(baseComputeUsd * USD_TO_INR);
  const optimizedComputeInr = Math.round(baseComputeInr * 0.54);
  costBreakdown.unshift({
    resource: `App Compute (${serviceCount} service${serviceCount > 1 ? "s" : ""})`,
    currentSetup: hasForeignRegion
      ? `Foreign Cloud Compute (${detectedRegionKey})`
      : "Standard Cloud Compute",
    currentMonthlyUsd: baseComputeUsd,
    currentMonthlyInr: baseComputeInr,
    optimizedSetup: "Rack'Em India NVMe VPS / Right-sized Mumbai Cluster",
    optimizedMonthlyInr: optimizedComputeInr,
    monthlySavingsInr: baseComputeInr - optimizedComputeInr,
  });

  // Latency finding if foreign region detected
  const estimatedIndiaRttMs = REGION_META[detectedRegionKey]?.rttMs ?? 28;
  const optimizedIndiaRttMs = 22;
  if (hasForeignRegion) {
    addFinding({
      ruleId: "RG-LAT-001",
      title: `High India User RTT (~${estimatedIndiaRttMs}ms vs ~${optimizedIndiaRttMs}ms local)`,
      category: "india-latency",
      severity: estimatedIndiaRttMs > 180 ? "high" : "medium",
      file: files[0]?.path || "infra",
      line: 1,
      snippet: `Detected region: ${detectedRegion}`,
      impact: `TLS + API round-trips from Bengaluru/Mumbai/Delhi take ~${estimatedIndiaRttMs}ms, hurting checkout & mobile UX on 4G/5G.`,
      monthlyInrImpact: 0,
      fixSummary:
        "Co-locate API + database in Mumbai/Bengaluru/Hyderabad and terminate TLS at an Indian edge PoP.",
    });
  }

  // Category scores
  const catPenalty = (cat: FindingCategory) =>
    findings
      .filter((f) => f.category === cat)
      .reduce((acc, f) => acc + SEVERITY_PENALTY[f.severity], 0);

  const dpdp = Math.max(8, 100 - catPenalty("dpdp-compliance"));
  const costEfficiency = Math.max(12, 100 - catPenalty("cost-egress"));
  const latency = hasForeignRegion
    ? Math.max(15, 100 - Math.round((estimatedIndiaRttMs - 22) * 0.36))
    : 94;
  const security = Math.max(10, 100 - catPenalty("security-reliability"));

  const overallScore = Math.round(
    dpdp * 0.3 + costEfficiency * 0.25 + latency * 0.2 + security * 0.25
  );

  const totalCurrentMonthlyInr = costBreakdown.reduce(
    (s, c) => s + c.currentMonthlyInr,
    0
  );
  const totalOptimizedMonthlyInr = costBreakdown.reduce(
    (s, c) => s + c.optimizedMonthlyInr,
    0
  );
  const monthlySavingsInr = Math.max(
    0,
    totalCurrentMonthlyInr - totalOptimizedMonthlyInr
  );

  // Build Topology Graph
  const nodes: TopologyNode[] = [
    {
      id: "users",
      label: "India Users (BLR/MUM/DEL)",
      kind: "users",
      region: "India 4G/5G",
      status: "healthy",
    },
    {
      id: "compute",
      label:
        composeServices.length > 0
          ? `App (${composeServices.slice(0, 2).join(", ")})`
          : "App Compute Cluster",
      kind: "compute",
      region: detectedRegionKey,
      status: hasForeignRegion ? "critical" : "healthy",
      latencyMs: estimatedIndiaRttMs,
    },
    {
      id: "database",
      label: hasOversizedDb ? "Managed RDS (Postgres)" : "Primary DB / Cache",
      kind: "database",
      region: detectedRegionKey,
      status: hasExposedDb ? "critical" : hasOversizedDb ? "warning" : "healthy",
    },
  ];

  const edges: TopologyEdge[] = [
    {
      from: "users",
      to: "compute",
      label: hasForeignRegion
        ? `~${estimatedIndiaRttMs}ms cross-ocean RTT`
        : `~${estimatedIndiaRttMs}ms India RTT`,
      status: hasForeignRegion ? "critical" : "healthy",
    },
    {
      from: "compute",
      to: "database",
      label: hasExposedDb ? "0.0.0.0/0 exposed" : hasNatTrap ? "NAT egress tax" : "Private link",
      status: hasExposedDb ? "critical" : hasNatTrap ? "warning" : "healthy",
    },
  ];

  if (hasForeignTelemetry || hasPiiLeak || hasDirectForeignLlm) {
    nodes.push({
      id: "external",
      label: hasDirectForeignLlm
        ? "Foreign AI / Telemetry"
        : "US/EU Observability",
      kind: "external",
      region: "us-east / global",
      status: hasPiiLeak ? "critical" : "warning",
    });
    edges.push({
      from: "compute",
      to: "external",
      label: hasPiiLeak ? "Unmasked Indian PII leak" : "Cross-border payload",
      status: hasPiiLeak ? "critical" : "warning",
    });
  }

  // Sort findings by severity
  const sevRank: Record<Severity, number> = {
    critical: 0,
    high: 1,
    medium: 2,
    low: 3,
  };
  findings.sort((a, b) => sevRank[a.severity] - sevRank[b.severity]);

  return {
    projectName,
    sourceType,
    sourceLabel,
    scannedFiles: files.map((f) => ({
      path: f.path,
      lines: f.content.split(/\r?\n/).length,
      kind: classifyFileKind(f.path),
    })),
    overallScore,
    scores: { dpdp, costEfficiency, latency, security },
    detectedRegion,
    estimatedIndiaRttMs,
    optimizedIndiaRttMs,
    totalCurrentMonthlyInr,
    totalOptimizedMonthlyInr,
    monthlySavingsInr,
    annualSavingsInr: monthlySavingsInr * 12,
    costBreakdown,
    findings,
    topology: { nodes, edges },
    scannedAt: new Date().toISOString(),
  };
}
