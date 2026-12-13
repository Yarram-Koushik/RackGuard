import { askRackGuardArchitect } from "@/lib/adaption";
import { ScanResult } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      question?: string;
      scan?: ScanResult;
      model?: string;
    };

    if (!body.question?.trim() || !body.scan) {
      return Response.json(
        { error: "Question and scan context are required." },
        { status: 400 }
      );
    }

    const reply = await askRackGuardArchitect({
      question: body.question.trim(),
      scan: body.scan,
      requestedModel: body.model,
    });

    return Response.json(reply);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to answer question.";
    return Response.json({ error: message }, { status: 500 });
  }
}
