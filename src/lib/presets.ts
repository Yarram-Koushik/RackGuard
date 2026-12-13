import { FileInput } from "./types";

export interface StackPreset {
  id: string;
  name: string;
  tag: string;
  summary: string;
  files: FileInput[];
}

export const STACK_PRESETS: StackPreset[] = [
  {
    id: "fintech-upi",
    name: "PaySetu UPI Gateway",
    tag: "FinTech · High DPDP Risk",
    summary:
      "Node/Docker UPI settlement service in us-east-1 with NAT egress, unmasked PAN/Aadhaar logs, and exposed Redis.",
    files: [
      {
        path: "infra/main.tf",
        content: `provider "aws" {
  region = "us-east-1"
}

resource "aws_nat_gateway" "app_nat" {
  allocation_id = aws_eip.nat.id
  subnet_id     = aws_subnet.public.id
}

resource "aws_db_instance" "ledger_db" {
  identifier        = "paysetu-ledger"
  engine            = "postgres"
  instance_class    = "db.r6g.large"
  allocated_storage = 200
  multi_az          = true
}

resource "aws_security_group" "db_sg" {
  ingress {
    from_port   = 5432
    to_port     = 5432
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }
}`,
      },
      {
        path: "docker-compose.yml",
        content: `version: "3.9"
services:
  upi-api:
    image: node:latest
    privileged: true
    ports:
      - "8080:8080"
    environment:
      - AWS_REGION=us-east-1
      - DD_SITE=datadoghq.com
      - RAZORPAY_SECRET=rzp_live_9876543210abcdef123456
  redis-cache:
    image: redis:latest
    ports:
      - "6379:6379"
  postgres:
    image: postgres:15
    ports:
      - "5432:5432"`,
      },
      {
        path: "src/kyc-logger.ts",
        content: `import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: "https://public@o12345.ingest.us.sentry.io/99",
  sendDefaultPii: true,
});

export function auditKycPayload(user: {
  name: string;
  aadhaar: string;
  pan: string;
  upiVpa: string;
  phone: string;
}) {
  console.log("KYC verification payload:", {
    aadhaar: user.aadhaar,
    pan: user.pan,
    upi: user.upiVpa,
    mobile: user.phone,
  });
  return { verified: true };
}`,
      },
    ],
  },
  {
    id: "edtech-video",
    name: "VidyaStream AI",
    tag: "EdTech · Heavy Egress",
    summary:
      "Lecture streaming & AI doubt-solver hosted in us-west-2 serving Indian Tier-2/3 students with uncached S3 egress.",
    files: [
      {
        path: "terraform/storage.tf",
        content: `provider "aws" {
  region = "us-west-2"
}

resource "aws_s3_bucket" "lecture_videos" {
  bucket = "vidyastream-lectures-prod"
}

resource "aws_nat_gateway" "stream_nat" {
  allocation_id = aws_eip.nat.id
  subnet_id     = aws_subnet.public.id
}`,
      },
      {
        path: "docker-compose.yml",
        content: `services:
  web:
    image: ghcr.io/vidyastream/web:latest
    ports:
      - "3000:3000"
    environment:
      - OPENAI_API_URL=https://api.openai.com/v1
      - AWS_REGION=us-west-2
  worker:
    image: python:3.12-slim
    command: python worker.py`,
      },
      {
        path: "src/doubt-solver.ts",
        content: `export async function askDoubt(studentPhone: string, question: string) {
  console.log("Student doubt request from phone:", studentPhone, question);
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    body: JSON.stringify({ model: "gpt-4o", messages: [{ role: "user", content: question }] }),
  });
  return res.json();
}`,
      },
    ],
  },
  {
    id: "quickcommerce-api",
    name: "JaldiCart Core API",
    tag: "D2C · Overprovisioned",
    summary:
      "10-minute delivery API in eu-central-1 with oversized db.m6i.xlarge RDS, unpinned images, and hardcoded JWT key.",
    files: [
      {
        path: "infra/database.tf",
        content: `provider "aws" {
  region = "eu-central-1"
}

resource "aws_db_instance" "orders" {
  identifier     = "jaldicart-orders"
  engine         = "postgres"
  instance_class = "db.m6i.xlarge"
  multi_az       = true
}`,
      },
      {
        path: ".env.example",
        content: `NODE_ENV=production
AWS_REGION=eu-central-1
JWT_SECRET=jaldicart_prod_super_secret_key_2026_do_not_share
DATABASE_URL=postgres://admin:ProdPass12345@orders.eu-central-1.rds.amazonaws.com:5432/jaldicart`,
      },
      {
        path: "Dockerfile",
        content: `FROM node:20
WORKDIR /app
COPY . .
RUN npm install
CMD ["npm", "start"]`,
      },
    ],
  },
];
