import { generateAdaptionRemediation } from "@/lib/adaption";
import { FileInput, ScanResult } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      scan?: ScanResult;
      files?: FileInput[];
      model?: string;
    };

    if (!body.scan || !Array.isArray(body.files)) {
      return Response.json(
        { error: "Scan result and files payload are required." },
        { status: 400 }
      );
    }

    const remediation = await generateAdaptionRemediation({
      scan: body.scan,
      files: body.files,
      requestedModel: body.model,
    });

    return Response.json(remediation);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to generate remediation.";
    return Response.json({ error: message }, { status: 500 });
  }
}
