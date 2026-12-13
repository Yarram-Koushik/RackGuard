# RackGuard — India Cloud FinOps, Latency & DPDP Compliance Workbench

Built for **Rack It Up 2026** (Theme: **Developer Tools & Infra** · Sponsor Track: **Best Use of Adaption**).

## What RackGuard Does
Indian engineering teams frequently deploy global Terraform/Docker defaults (`us-east-1`, `eu-central-1`) that create **~150–245ms RTT** for Indian users, trigger **USD-to-INR cloud bill shock** (NAT Gateways, uncached S3 egress, oversized Multi-AZ RDS), and leak unredacted Indian PII (**Aadhaar, PAN, UPI VPA, phone numbers**) under India's **DPDP Act 2023 (§8(5) & §16)**.

RackGuard combines a **deterministic static analyzer** with **Adaption AI** synthesis:
- **Zero-Login Workbench**: Test immediately with 3 realistic Indian startup stacks (*PaySetu UPI Gateway*, *VidyaStream AI*, *JaldiCart Core API*), paste/edit multi-file configs, or scan any **public GitHub repository URL** live via GitHub's REST API.
- **Deterministic Line-Level Rules (`src/lib/analyzer.ts`)**: Flags DPDP residency/PII leaks, NAT/S3/RDS INR waste, India RTT bottlenecks, and container/port security issues with exact `file:line` provenance.
- **Interactive Topology & Fix Simulator**: Toggle between current cross-border topology and simulated India-first / Rack'Em NVMe architecture.
- **Adaption AI Patch Architect (`/api/remediate` & `/api/ask`)**: Uses `https://api.prod.adaptionlabs.ai/api/v1/chat/completions` (`gemma-4-26b-a4b-it`, `qwen3.8-27b`, `deepseek-v4-flash`) to generate copyable unified diffs and answer migration questions with live latency/token telemetry.

## Environment Variables
Copy `.env.example` to `.env.local` (never commit `.env.local`):

```bash
ADAPTION_API_KEY=your_adaption_api_key_here
ADAPTION_BASE_URL=https://api.prod.adaptionlabs.ai/api/v1
ADAPTION_DEFAULT_MODEL=gemma-4-26b-a4b-it
```

## Local Development
```bash
npm install
npm run dev
```

## Deploying to Vercel
1. Push this repository to a public GitHub repo (`.gitignore` excludes `.env*` and `node_modules`).
2. Import the repo in Vercel and add `ADAPTION_API_KEY` (plus `ADAPTION_BASE_URL` and `ADAPTION_DEFAULT_MODEL`) under **Project Settings → Environment Variables**.
3. Deploy — zero extra build configuration required.
