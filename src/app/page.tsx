import { MindTraceWorkspace } from "@/components/MindTraceWorkspace";
import { signSessionState } from "@/lib/security";
import { buildPublicSessionResponse, createFreshSession } from "@/lib/tutor-engine";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const initial = createFreshSession();
  const initialToken = signSessionState(initial);
  const initialSession = buildPublicSessionResponse(initial);

  return (
    <MindTraceWorkspace
      initialSessionToken={initialToken}
      initialSession={initialSession}
    />
  );
}
