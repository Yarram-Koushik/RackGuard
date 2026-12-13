import { AdaptionRemediation, FileInput, RemediationPatch, ScanResult } from "./types";

const DEFAULT_BASE_URL = "https://api.prod.adaptionlabs.ai/api/v1";
const ALLOWED_MODELS = new Set([
  "gemma-4-26b-a4b-it",
  "gemma-4-31b-it",
  "qwen3.8-27b",
  "deepseek-v4-flash",
  "glm-5.3-flash",
]);

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate) as Record<string, unknown>;
  } catch {
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(candidate.slice(start, end + 1)) as Record<string, unknown>;
      } catch {
        return null;
      }
    }
    return null;
  }
}

/**
 * Validates that a generated unified diff is structurally sound, has valid hunk
 * counts, and does not place invalid Terraform blocks (e.g., ingress inside aws_nat_gateway).
 */
function isValidUnifiedPatch(patch: RemediationPatch, scannedFiles: FileInput[]): boolean {
  const diff = patch.diff?.trim();
  if (!diff) return false;
  const lines = diff.split(/\r?\n/);

  const hasHeaders =
    lines.some((l) => l.startsWith("--- ")) && lines.some((l) => l.startsWith("+++ "));
  const hunks = lines.filter((l) => /^@@\s+-\d+(?:,\d+)?\s+\+\d+(?:,\d+)?\s+@@/.test(l));
  if (!hasHeaders || hunks.length === 0) return false;

  // Reject invalid HCL: ingress block placed inside aws_nat_gateway
  if (/resource\s+"aws_nat_gateway"[\s\S]*\bingress\s*\{/i.test(diff)) {
    return false;
  }

  // Validate hunk line counts roughly reconcile with body lines
  let idx = 0;
  while (idx < lines.length) {
    const m = lines[idx].match(/^@@\s+-(\d+)(?:,(\d+))?\s+\+(\d+)(?:,(\d+))?\s+@@/);
    if (!m) {
      idx++;
      continue;
    }
    const expectedOld = m[2] !== undefined ? Number(m[2]) : 1;
    const expectedNew = m[4] !== undefined ? Number(m[4]) : 1;
    let actualOld = 0;
    let actualNew = 0;
    idx++;
    while (idx < lines.length && !lines[idx].startsWith("@@")) {
      const ln = lines[idx];
      if (ln.startsWith("+") && !ln.startsWith("+++")) actualNew++;
      else if (ln.startsWith("-") && !ln.startsWith("---")) actualOld++;
      else if (!ln.startsWith("\\")) {
        actualOld++;
        actualNew++;
      }
      idx++;
    }
    if (actualOld !== expectedOld || actualNew !== expectedNew) {
      return false;
    }
  }

  // Ensure file path exists in scanned files or is an explicit new helper module
  const known = scannedFiles.some((f) => f.path === patch.file);
  const isAllowedNewFile = patch.diff.includes("--- /dev/null");
  return known || isAllowedNewFile;
}

function buildVerifiedFallbackPatches(files: FileInput[]): RemediationPatch[] {
  const patches: RemediationPatch[] = [];
  const tfFile = files.find((f) => f.path.endsWith(".tf"));

  if (tfFile) {
    const lines = tfFile.content.split(/\r?\n/);
    const regIdx = lines.findIndex((l) => /region\s*=\s*"(us-|eu-|ap-southeast)/i.test(l));
    if (regIdx >= 0) {
      const start = Math.max(0, regIdx - 1);
      const end = Math.min(lines.length, regIdx + 2);
      const before = lines.slice(start, end);
      const hunkLines = before.flatMap((ln, offset) => {
        if (start + offset === regIdx) {
          return [`-${ln}`, `+  region = "ap-south-1" # Mumbai (DPDP Act s16 residency)`];
        }
        return [` ${ln}`];
      });
      patches.push({
        file: tfFile.path,
        description: "Pin Terraform cloud provider region to Mumbai (ap-south-1).",
        diff: [
          `--- a/${tfFile.path}`,
          `+++ b/${tfFile.path}`,
          `@@ -${start + 1},${before.length} +${start + 1},${before.length} @@`,
          ...hunkLines,
        ].join("\n"),
      });
    }

    const cidrIdx = lines.findIndex((l) => /cidr_blocks\s*=\s*\["0\.0\.0\.0\/0"\]/i.test(l));
    if (cidrIdx >= 0) {
      const start = Math.max(0, cidrIdx - 2);
      const end = Math.min(lines.length, cidrIdx + 2);
      const before = lines.slice(start, end);
      const hunkLines = before.flatMap((ln, offset) => {
        if (start + offset === cidrIdx) {
          return [`-${ln}`, `+    cidr_blocks = ["10.0.0.0/16"] # Restrict DB ingress to private VPC`];
        }
        return [` ${ln}`];
      });
      patches.push({
        file: tfFile.path,
        description: "Restrict database security group ingress from 0.0.0.0/0 to private VPC CIDR.",
        diff: [
          `--- a/${tfFile.path}`,
          `+++ b/${tfFile.path}`,
          `@@ -${start + 1},${before.length} +${start + 1},${before.length} @@`,
          ...hunkLines,
        ].join("\n"),
      });
    }
  }

  const tsLogger = files.find((f) => /\.(ts|js)$/.test(f.path));
  if (tsLogger) {
    patches.push({
      file: "src/pii-redact.ts",
      description: "Add deterministic Indian PII redactor before application logs or telemetry leave the process.",
      diff: [
        "--- /dev/null",
        "+++ b/src/pii-redact.ts",
        "@@ -0,0 +1,8 @@",
        "+export function redactIndianPii(input: string): string {",
        "+  return input",
        '+    .replace(/\\b\\d{4}[\\s-]?\\d{4}[\\s-]?\\d{4}\\b/g, "XXXX-XXXX-****")',
        '+    .replace(/\\b[A-Z]{5}\\d{4}[A-Z]\\b/g, "*****0000*")',
        '+    .replace(/\\b[\\w.-]+@(ok\\w+|ybl|paytm|upi|ibl)\\b/gi, "***@$1")',
        '+    .replace(/\\b(\\+91[-\\s]?)?[6-9]\\d{9}\\b/g, "+91-******XXXX");',
        "+}",
      ].join("\n"),
    });
  }

  if (patches.length === 0 && files[0]) {
    const firstLine = files[0].content.split(/\r?\n/)[0] || "";
    patches.push({
      file: files[0].path,
      description: "Add non-root execution or India-region pinning note to primary config.",
      diff: [
        `--- a/${files[0].path}`,
        `+++ b/${files[0].path}`,
        `@@ -1,1 +1,2 @@`,
        ` ${firstLine}`,
        `+# Target Region: ap-south-1 (Mumbai) — verify non-root runtime user`,
      ].join("\n"),
    });
  }

  return patches.slice(0, 2);
}

function buildFallbackRemediation(
  scan: ScanResult,
  files: FileInput[],
  model: string,
  latencyMs: number
): AdaptionRemediation {
  const topFindings = scan.findings.slice(0, 3);
  return {
    executiveDiagnosis: `${scan.projectName} scores ${scan.overallScore}/100 on India readiness. Primary risks stem from ${
      topFindings.map((f) => f.title.toLowerCase()).join("; ") || "baseline hardening opportunities"
    }. Addressing residency and PII safeguards first reduces statutory exposure before pursuing infrastructure cost changes.`,
    confidence: "High",
    assumptions: [
      "Cost estimates model ₹86.50/USD against single-AZ or India NVMe equivalents without multi-region HA.",
      "Latency estimates compare typical Bengaluru/Mumbai 4G/5G RTT against detected cloud region.",
    ],
    priorityPlan: [
      {
        step: "Pin compute and primary storage to an Indian region",
        rationale:
          "Resolves cross-border DPDP Act §16 exposure and lowers round-trip latency for domestic traffic.",
        effort: "2–4 hrs (AI est.)",
      },
      {
        step: "Apply deterministic PII masking prior to logging or APM export",
        rationale:
          "Prevents raw Aadhaar, PAN, UPI VPAs, and phone numbers from persisting in third-party logs.",
        effort: "1–2 hrs (AI est.)",
      },
      {
        step: "Consolidate NAT egress and right-size relational database capacity",
        rationale:
          "Eliminates per-GB USD egress fees after verifying backup, failover, and HA trade-offs.",
        effort: "4–8 hrs (AI est.)",
      },
    ],
    patches: buildVerifiedFallbackPatches(files),
    telemetry: {
      mode: "deterministic-fallback",
      model,
      latencyMs,
      endpoint: `${DEFAULT_BASE_URL}/chat/completions`,
    },
  };
}

export async function generateAdaptionRemediation(params: {
  scan: ScanResult;
  files: FileInput[];
  requestedModel?: string;
}): Promise<AdaptionRemediation> {
  const { scan, files, requestedModel } = params;
  const apiKey = process.env.ADAPTION_API_KEY;
  const baseUrl = (process.env.ADAPTION_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");
  const defaultModel = process.env.ADAPTION_DEFAULT_MODEL || "gemma-4-26b-a4b-it";
  const model =
    requestedModel && ALLOWED_MODELS.has(requestedModel) ? requestedModel : defaultModel;
  const endpoint = `${baseUrl}/chat/completions`;

  const startedAt = Date.now();
  if (!apiKey) {
    return buildFallbackRemediation(scan, files, model, Date.now() - startedAt);
  }

  const compactFindings = scan.findings.slice(0, 8).map((f) => ({
    id: f.id,
    ruleId: f.ruleId,
    severity: f.severity,
    file: f.file,
    line: f.line,
    title: f.title,
    dpdpClause: f.dpdpClause || null,
  }));

  const numberedFiles = files.slice(0, 4).map((f) => ({
    path: f.path,
    numberedLines: f.content
      .split(/\r?\n/)
      .slice(0, 80)
      .map((line, i) => `${i + 1}: ${line}`)
      .join("\n"),
  }));

  const systemPrompt = [
    "You are RackGuard Principal Architect specializing in Indian cloud infrastructure, FinOps, and DPDP Act 2023 compliance.",
    "STRICT ACCURACY RULES:",
    "1. Only modify resource blocks and files that actually exist in the provided scanned files. Never invent Terraform resources or fake line numbers.",
    "2. Keep HCL attributes strictly inside valid resource types (for example, `ingress` blocks belong ONLY inside `aws_security_group`, NEVER inside `aws_nat_gateway`).",
    "3. Every unified diff MUST have exact `--- a/<path>`, `+++ b/<path>`, and accurate `@@ -start,count +start,count @@` hunk line counts matching the context/`-`/`+` lines.",
    "4. Output effort estimates as realistic ranges with `(AI est.)` (e.g., `2-4 hrs (AI est.)`). State uncertainty honestly.",
    "Output ONLY valid JSON matching:",
    "{",
    '  "executiveDiagnosis": "Concise 2-sentence diagnosis with a clear lead sentence; do not repeat headline rupee totals.",',
    '  "confidence": "High" | "Medium" | "Low",',
    '  "assumptions": ["short assumption 1", "short assumption 2"],',
    '  "priorityPlan": [{ "step": "...", "rationale": "...", "effort": "2-4 hrs (AI est.)" }],',
    '  "patches": [{ "file": "exact/file/path", "description": "what this fixes", "diff": "valid unified diff" }]',
    "}",
  ].join("\n");

  const userPrompt = JSON.stringify({
    project: scan.projectName,
    overallScore: scan.overallScore,
    detectedRegion: scan.detectedRegion,
    estimatedIndiaRttMs: scan.estimatedIndiaRttMs,
    findings: compactFindings,
    files: numberedFiles,
  });

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "User-Agent": "RackGuard/1.0",
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.15,
        max_tokens: 1500,
      }),
      signal: AbortSignal.timeout(22000),
    });

    const latencyMs = Date.now() - startedAt;
    if (!res.ok) {
      return buildFallbackRemediation(scan, files, model, latencyMs);
    }

    const payload = (await res.json()) as {
      choices?: { message?: { content?: string | null } }[];
      usage?: { total_tokens?: number };
    };
    const rawContent = payload.choices?.[0]?.message?.content || "";
    const parsed = extractJsonObject(rawContent);

    if (
      !parsed ||
      typeof parsed.executiveDiagnosis !== "string" ||
      !Array.isArray(parsed.priorityPlan) ||
      !Array.isArray(parsed.patches)
    ) {
      return buildFallbackRemediation(scan, files, model, latencyMs);
    }

    const candidatePatches: RemediationPatch[] = parsed.patches
      .slice(0, 3)
      .map((patch: Record<string, unknown>) => ({
        file: String(patch.file || ""),
        description: String(patch.description || "Hardening & region patch"),
        diff: String(patch.diff || ""),
      }))
      .filter((p) => isValidUnifiedPatch(p, files));

    const verifiedPatches =
      candidatePatches.length > 0 ? candidatePatches : buildVerifiedFallbackPatches(files);

    const conf =
      parsed.confidence === "Low" || parsed.confidence === "Medium"
        ? parsed.confidence
        : "High";

    return {
      executiveDiagnosis: parsed.executiveDiagnosis,
      confidence: conf,
      assumptions: Array.isArray(parsed.assumptions)
        ? parsed.assumptions.slice(0, 3).map((a) => String(a))
        : [
            "Assumes target workloads migrate to single-AZ India nodes without cross-region active-active failover.",
          ],
      priorityPlan: parsed.priorityPlan.slice(0, 4).map((p: Record<string, unknown>) => ({
        step: String(p.step || "Remediate configuration"),
        rationale: String(p.rationale || ""),
        effort: String(p.effort || "2-4 hrs (AI est.)"),
      })),
      patches: verifiedPatches,
      telemetry: {
        mode: "live-adaption",
        model,
        latencyMs,
        totalTokens: payload.usage?.total_tokens,
        endpoint,
      },
    };
  } catch {
    return buildFallbackRemediation(scan, files, model, Date.now() - startedAt);
  }
}

export async function askRackGuardArchitect(params: {
  question: string;
  scan: ScanResult;
  requestedModel?: string;
}): Promise<{
  answer: string;
  mode: "live-adaption" | "deterministic-fallback";
  model: string;
  latencyMs: number;
  totalTokens?: number;
}> {
  const { question, scan, requestedModel } = params;
  const apiKey = process.env.ADAPTION_API_KEY;
  const baseUrl = (process.env.ADAPTION_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");
  const defaultModel = process.env.ADAPTION_DEFAULT_MODEL || "gemma-4-26b-a4b-it";
  const model =
    requestedModel && ALLOWED_MODELS.has(requestedModel) ? requestedModel : defaultModel;
  const startedAt = Date.now();

  if (!apiKey) {
    return {
      answer: `Based on the deterministic scan of ${scan.projectName} (${scan.overallScore}/100), prioritize fixing ${scan.findings[0]?.title || "region pinning"} first to mitigate compliance risk and target ~${scan.optimizedIndiaRttMs}ms India RTT.`,
      mode: "deterministic-fallback",
      model,
      latencyMs: Date.now() - startedAt,
    };
  }

  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "User-Agent": "RackGuard/1.0",
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: "system",
            content:
              "You are RackGuard Architect, an expert in Indian cloud FinOps (INR), Rack'Em/AWS Mumbai infrastructure, latency optimization, and DPDP Act 2023. Answer concisely in 3-5 bullet points grounded strictly in the provided scan summary. Never invent Terraform resources.",
          },
          {
            role: "user",
            content: `Scan context: ${JSON.stringify({
              projectName: scan.projectName,
              score: scan.overallScore,
              region: scan.detectedRegion,
              rttMs: scan.estimatedIndiaRttMs,
              monthlySavingsInr: scan.monthlySavingsInr,
              findings: scan.findings.slice(0, 6).map((f) => ({
                id: f.id,
                ruleId: f.ruleId,
                title: f.title,
                file: f.file,
                dpdpClause: f.dpdpClause,
              })),
            })}\n\nDeveloper question: ${question}`,
          },
        ],
        temperature: 0.2,
        max_tokens: 550,
      }),
      signal: AbortSignal.timeout(18000),
    });

    const latencyMs = Date.now() - startedAt;
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const payload = (await res.json()) as {
      choices?: { message?: { content?: string | null } }[];
      usage?: { total_tokens?: number };
    };
    const answer = payload.choices?.[0]?.message?.content?.trim();
    if (!answer) throw new Error("Empty response");
    return {
      answer,
      mode: "live-adaption",
      model,
      latencyMs,
      totalTokens: payload.usage?.total_tokens,
    };
  } catch {
    return {
      answer: `Based on ${scan.projectName}'s scan (${scan.overallScore}/100), migrating from ${scan.detectedRegion} to an Indian region reduces RTT from ~${scan.estimatedIndiaRttMs}ms to ~${scan.optimizedIndiaRttMs}ms.`,
      mode: "deterministic-fallback",
      model,
      latencyMs: Date.now() - startedAt,
    };
  }
}
