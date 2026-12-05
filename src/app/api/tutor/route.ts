import { NextResponse } from "next/server";
import { PUBLIC_CONCEPT_CARD } from "@/lib/concept-card";
import { signSessionState } from "@/lib/security";
import {
  TutorEngineError,
  buildPublicSessionResponse,
  createFreshSession,
  processTutorTurn,
} from "@/lib/tutor-engine";
import { TutorRequestSchema } from "@/lib/types";

export async function GET() {
  const fresh = createFreshSession();
  return NextResponse.json({
    sessionToken: signSessionState(fresh),
    session: buildPublicSessionResponse(fresh),
    conceptCard: PUBLIC_CONCEPT_CARD,
  });
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const parsed = TutorRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request parameters.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const result = await processTutorTurn(parsed.data);
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof TutorEngineError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Unexpected server error while processing your turn." },
      { status: 500 }
    );
  }
}
