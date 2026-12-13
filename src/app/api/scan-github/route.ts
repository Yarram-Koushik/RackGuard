import { analyzeStack } from "@/lib/analyzer";
import { fetchGitHubInfraFiles } from "@/lib/github";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { repoUrl?: string };
    const repoUrl = body.repoUrl?.trim();
    if (!repoUrl) {
      return Response.json({ error: "Repository URL is required." }, { status: 400 });
    }

    const fetched = await fetchGitHubInfraFiles(repoUrl);
    const scan = analyzeStack({
      projectName: `${fetched.owner}/${fetched.repo}`,
      sourceType: "github",
      sourceLabel: `github.com/${fetched.owner}/${fetched.repo} (${fetched.defaultBranch})`,
      files: fetched.files,
    });

    return Response.json({ files: fetched.files, scan });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to scan GitHub repository.";
    return Response.json({ error: message }, { status: 400 });
  }
}
