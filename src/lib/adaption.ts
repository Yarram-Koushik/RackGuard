import { AdaptionRemediation, FileInput, ScanResult } from "./types";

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

function buildFallbackRemediation(
  scan: ScanResult,
  model: string,
  latencyMs: number
): AdaptionRemediation {
  const topFindings = scan.findings.slice(0, 3);
  return {
    executiveDiagnosis: `${scan.projectName} scored ${scan.overallScore}/100 for India production readiness. Primary gaps are ${
      topFindings.map((f) => f.title).join("; ") || "minor hardening improvements"
    }. Applying the patches below saves ~₹${scan.monthlySavingsInr.toLocaleString("en-IN")}/month and cuts India RTT from ~${scan.estimatedIndiaRttMs}ms to ~${scan.optimizedIndiaRttMs}ms.`,
    priorityPlan: [
      {
        step: "Pin compute & database to an Indian region",
        rationale:
          "Eliminates cross-border DPDP Act §16 exposure and drops user round-trip latency by ~85%.",
        effort: "20 mins",
      },
      {
        step: "Deploy deterministic PII log redaction",
        rationale:
          "Masks Aadhaar, PAN, UPI VPAs, and phone numbers before logs leave the container.",
        effort: "15 mins",
      },
      {
        step: "Replace NAT Gateway & oversized RDS with Indian NVMe nodes",
        rationale:
          "Removes per-GB USD egress charges and avoids 3-4x USD-to-INR managed RDS markup.",
        effort: "45 mins",
      },
    ],
    patches: [
      {
        file: "infra/main.tf",
        description: "Pin region to Mumbai (ap-south-1) and lock Postgres ingress to private VPC.",
        diff: `--- a/infra/main.tf
+++ b/infra/main.tf
@@ -1,5 +1,5 @@
 provider "aws" {
-  region = "${scan.detectedRegion.includes("us-") ? "us-east-1" : "eu-central-1"}"
+  region = "ap-south-1" # Mumbai (DPDP India residency + ~22ms RTT)
 }
 
 resource "aws_security_group" "db_sg" {
   ingress {
     from_port   = 5432
     to_port     = 5432
     protocol    = "tcp"
-    cidr_blocks = ["0.0.0.0/0"]
+    cidr_blocks = ["10.0.0.0/16"] # Private VPC only
   }
 }`,
      },
      {
        file: "src/pii-redact.ts",
        description: "DPDP §8(5) deterministic redactor for Aadhaar, PAN, UPI VPA, and Indian phone numbers.",
        diff: `--- /dev/null
+++ b/src/pii-redact.ts
@@ -0,0 +1,11 @@
+export function redactIndianPii(input: string): string {
+  return input
+    .replace(/\\b\\d{4}[\\s-]?\\d{4}[\\s-]?\\d{4}\\b/g, "XXXX-XXXX-****") // Aadhaar
+    .replace(/\\b[A-Z]{5}\\d{4}[A-Z]\\b/g, "*****0000*") // PAN
+    .replace(/\\b[\\w.-]+@(ok\\w+|ybl|paytm|upi|ibl)\\b/gi, "***@$1") // UPI VPA
+    .replace(/\\b(\\+91[-\\s]?)?[6-9]\\d{9}\\b/g, "+91-******XXXX");
+}`,
      },
    ],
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
    return buildFallbackRemediation(scan, model, Date.now() - startedAt);
  }

  const compactFindings = scan.findings.slice(0, 8).map((f) => ({
    ruleId: f.ruleId,
    severity: f.severity,
    file: f.file,
    line: f.line,
    title: f.title,
    dpdpClause: f.dpdpClause || null,
    monthlyInrImpact: f.monthlyInrImpact,
  }));

  const compactFiles = files.slice(0, 4).map((f) => ({
    path: f.path,
    content: f.content.slice(0, 1800),
  }));

  const systemPrompt = [
    "You are RackGuard Principal Architect, specialized in Indian cloud infrastructure, FinOps (INR optimization, Rack'Em/India regions), and India DPDP Act 2023 compliance.",
    "Given deterministic static-analysis findings and source snippets, output ONLY valid JSON matching this exact schema:",
    "{",
    '  "executiveDiagnosis": "2-3 crisp sentences summarizing risk, INR savings, and India latency gain",',
    '  "priorityPlan": [{ "step": "...", "rationale": "...", "effort": "15 mins" }],',
    '  "patches": [{ "file": "path/to/file", "description": "what this fixes", "diff": "unified diff with ---/+++/@@ lines" }]',
    "}",
    "Provide 3 priorityPlan items and 2 concrete unified diff patches directly referencing the scanned files. No markdown wrapper outside JSON.",
  ].join("\n");

  const userPrompt = JSON.stringify({
    project: scan.projectName,
    overallScore: scan.overallScore,
    detectedRegion: scan.detectedRegion,
    estimatedIndiaRttMs: scan.estimatedIndiaRttMs,
    monthlySavingsInr: scan.monthlySavingsInr,
    findings: compactFindings,
    files: compactFiles,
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
        temperature: 0.2,
        max_tokens: 1400,
      }),
      signal: AbortSignal.timeout(22000),
    });

    const latencyMs = Date.now() - startedAt;
    if (!res.ok) {
      return buildFallbackRemediation(scan, model, latencyMs);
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
      return buildFallbackRemediation(scan, model, latencyMs);
    }

    return {
      executiveDiagnosis: parsed.executiveDiagnosis,
      priorityPlan: parsed.priorityPlan.slice(0, 4).map((p: Record<string, unknown>) => ({
        step: String(p.step || "Remediate configuration"),
        rationale: String(p.rationale || ""),
        effort: String(p.effort || "15 mins"),
      })),
      patches: parsed.patches.slice(0, 3).map((patch: Record<string, unknown>) => ({
        file: String(patch.file || "infra/main.tf"),
        description: String(patch.description || "Hardening & region patch"),
        diff: String(patch.diff || ""),
      })),
      telemetry: {
        mode: "live-adaption",
        model,
        latencyMs,
        totalTokens: payload.usage?.total_tokens,
        endpoint,
      },
    };
  } catch {
    return buildFallbackRemediation(scan, model, Date.now() - startedAt);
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
      answer: `Based on the deterministic scan of ${scan.projectName} (${scan.overallScore}/100), prioritize fixing ${scan.findings[0]?.title || "region pinning"} first to save ~₹${scan.monthlySavingsInr.toLocaleString("en-IN")}/mo and achieve ~${scan.optimizedIndiaRttMs}ms India RTT.`,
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
              "You are RackGuard Architect, an expert in Indian cloud FinOps (INR), Rack'Em/AWS Mumbai infrastructure, latency optimization, and DPDP Act 2023. Answer concisely in 3-5 bullet points grounded strictly in the provided scan summary.",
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
                ruleId: f.ruleId,
                title: f.title,
                file: f.file,
                dpdpClause: f.dpdpClause,
              })),
            })}\n\nDeveloper question: ${question}`,
          },
        ],
        temperature: 0.25,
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
      answer: `Based on ${scan.projectName}'s scan (${scan.overallScore}/100), migrating from ${scan.detectedRegion} to an Indian region cuts RTT from ${scan.estimatedIndiaRttMs}ms to ~${scan.optimizedIndiaRttMs}ms and saves ~₹${scan.monthlySavingsInr.toLocaleString("en-IN")}/month.`,
      mode: "deterministic-fallback",
      model,
      latencyMs: Date.now() - startedAt,
    };
  }
}
