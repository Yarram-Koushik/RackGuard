import { FileInput } from "./types";

const TARGET_FILE_PATTERNS = [
  /(^|\/)(docker-)?compose(\.[a-z0-9-]+)?\.(ya?ml)$/i,
  /(^|\/)dockerfile(\.[a-z0-9-]+)?$/i,
  /\.tf$/i,
  /\.env\.example$/i,
  /^package\.json$/i,
  /^next\.config\.(ts|js|mjs)$/i,
  /(logger|sentry|telemetry|kyc|auth|db|database|openai|ai|payment|upi).*\.(ts|tsx|js|py)$/i,
];

export function parseGitHubRepoUrl(input: string): { owner: string; repo: string } | null {
  const cleaned = input.trim().replace(/\.git$/, "").replace(/\/+$/, "");
  const match = cleaned.match(/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)/i);
  if (match) {
    return { owner: match[1], repo: match[2] };
  }
  const shortMatch = cleaned.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/);
  if (shortMatch) {
    return { owner: shortMatch[1], repo: shortMatch[2] };
  }
  return null;
}

export async function fetchGitHubInfraFiles(repoUrl: string): Promise<{
  owner: string;
  repo: string;
  defaultBranch: string;
  files: FileInput[];
}> {
  const parsed = parseGitHubRepoUrl(repoUrl);
  if (!parsed) {
    throw new Error("Enter a valid public GitHub URL like https://github.com/owner/repo");
  }

  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "RackGuard-Scanner/1.0",
  };

  const repoRes = await fetch(
    `https://api.github.com/repos/${parsed.owner}/${parsed.repo}`,
    { headers, cache: "no-store" }
  );
  if (!repoRes.ok) {
    throw new Error(
      repoRes.status === 404
        ? "Public repository not found on GitHub."
        : `GitHub API returned ${repoRes.status}. Try pasting config files directly.`
    );
  }
  const repoMeta = (await repoRes.json()) as { default_branch?: string };
  const branch = repoMeta.default_branch || "main";

  const treeRes = await fetch(
    `https://api.github.com/repos/${parsed.owner}/${parsed.repo}/git/trees/${branch}?recursive=1`,
    { headers, cache: "no-store" }
  );
  if (!treeRes.ok) {
    throw new Error(`Could not list repository tree (${treeRes.status}).`);
  }
  const treeData = (await treeRes.json()) as {
    tree?: { path: string; type: string; size?: number }[];
  };

  const blobs = (treeData.tree || []).filter(
    (item) =>
      item.type === "blob" &&
      (item.size ?? 0) < 60000 &&
      !item.path.includes("node_modules/") &&
      !item.path.startsWith(".next/") &&
      !item.path.startsWith(".github/")
  );

  const matched = blobs.filter((b) =>
    TARGET_FILE_PATTERNS.some((rx) => rx.test(b.path))
  );

  const fallbackConfig =
    matched.length > 0
      ? matched.slice(0, 8)
      : blobs
          .filter((b) => /\.(ya?ml|json|tf|ts|js|py)$/i.test(b.path))
          .slice(0, 6);

  if (fallbackConfig.length === 0) {
    throw new Error("No scannable config or source files found in this repository.");
  }

  const files: FileInput[] = await Promise.all(
    fallbackConfig.map(async (item) => {
      const rawUrl = `https://raw.githubusercontent.com/${parsed.owner}/${parsed.repo}/${branch}/${item.path}`;
      const r = await fetch(rawUrl, { cache: "no-store" });
      const content = r.ok ? await r.text() : "";
      return { path: item.path, content: content.slice(0, 14000) };
    })
  );

  return {
    owner: parsed.owner,
    repo: parsed.repo,
    defaultBranch: branch,
    files: files.filter((f) => f.content.trim().length > 0),
  };
}
