import crypto from "node:crypto";
import { SERVER_WORKED_SOLUTION } from "./concept-card";
import { evaluateAttemptWithAI } from "./gemini";
import {
  detectPromptInjection,
  getSafeFallbackRedirect,
  isPlainShowSolutionRequest,
  normalizeInput,
  sanitizeTutorMessage,
  signSessionState,
  verifySessionState,
} from "./security";
import type {
  BeforeAfterComparison,
  CanvasPrediction,
  CheckpointStatus,
  LanguageCode,
  ReasoningDnaItem,
  SessionState,
  TutorTurnResponse,
  UnderstandingLabel,
} from "./types";

const idempotencyCache = new Map<string, TutorTurnResponse>();

export function createFreshSession(): SessionState {
  return {
    sessionId: crypto.randomUUID(),
    turnsUsed: 0,
    hintsUsed: 0,
    clarificationsUsed: 0,
    completed: false,
    label: null,
    history: [],
    processedRequestIds: [],
  };
}

export function buildPublicSessionResponse(state: SessionState): TutorTurnResponse["session"] {
  return {
    sessionId: state.sessionId,
    turnsUsed: state.turnsUsed,
    maxTurns: 3,
    hintsUsed: state.hintsUsed,
    maxHintsAllowed: state.clarificationsUsed > 0 ? 1 : 2,
    clarificationsUsed: state.clarificationsUsed,
    maxClarifications: 1,
    completed: state.completed,
  };
}

function extractSupportingQuote(
  history: SessionState["history"] | undefined,
  patterns: RegExp[]
): string | undefined {
  if (!history || history.length === 0) return undefined;
  // Search most recent turns first for an actual sentence/clause from the learner
  for (let i = history.length - 1; i >= 0; i--) {
    const raw = history[i]?.learnerInput?.trim();
    if (!raw || raw.startsWith("[")) continue;
    const segments = raw.split(/[.!?\n;]+/).map((s) => s.trim()).filter(Boolean);
    for (const seg of segments) {
      if (patterns.some((p) => p.test(seg))) {
        return seg.length > 140 ? `${seg.slice(0, 137)}...` : seg;
      }
    }
  }
  return undefined;
}

function buildBeforeAfterComparison(
  history: SessionState["history"],
  label: UnderstandingLabel
): BeforeAfterComparison | undefined {
  if (history.length === 0) return undefined;
  const first = history[0];
  const last = history[history.length - 1];

  const firstQuote = first.learnerInput?.trim()
    ? first.learnerInput.trim().slice(0, 180)
    : "[Empty submission]";
  const lastQuote = last.learnerInput?.trim()
    ? last.learnerInput.trim().slice(0, 180)
    : "[Empty submission]";

  const firstNote =
    first.misconceptions[0] ||
    first.evidence[0] ||
    `Turn 1 assessment: ${first.assessment}`;

  const lastNote =
    label === "Demonstrated Understanding"
      ? last.evidence[0] || "Complete trace demonstrated without hints."
      : label === "Developing"
      ? last.evidence[0] || "Reached complete trace after Socratic guidance."
      : "Worked solution revealed to bridge remaining gaps.";

  return {
    beforeHeading: `Turn 1 · ${first.assessment.replace("_", " ")}`,
    beforeQuote: firstQuote,
    beforeNote: firstNote,
    afterHeading: `Turn ${last.turnNumber} · ${label}`,
    afterQuote: lastQuote,
    afterNote: lastNote,
  };
}

function buildReasoningDna(
  checkpoints?: Record<ReasoningDnaItem["id"], CheckpointStatus>,
  history?: SessionState["history"]
): ReasoningDnaItem[] {
  const defaultStatus: CheckpointStatus = "missing";
  const allMisconceptions = (history || []).flatMap((h) => h.misconceptions);

  const defs: Array<{
    id: ReasoningDnaItem["id"];
    label: string;
    defaultEv: string;
    quotePatterns: RegExp[];
  }> = [
    {
      id: "init_bounds",
      label: "Initial Boundaries (low = 0, high = 8)",
      defaultEv: "Initial search range low = 0 and high = 8.",
      quotePatterns: [/\blow\s*=?\s*0\b/i, /\bhigh\s*=?\s*8\b/i, /\b0\s*(to|and|,)\s*8\b/i],
    },
    {
      id: "mid_formula_seq",
      label: "Midpoint Formula & Trace (4 → 6 → 5)",
      defaultEv: "Midpoint calculation floor((low + high) / 2) across iterations.",
      quotePatterns: [/\bmid\s*=?\s*(4|6|5)\b/i, /\bfloor\b/i, /\b23\b/, /\b38\b/],
    },
    {
      id: "bound_updates",
      label: "Boundary Updates (low = 5, high = 5)",
      defaultEv: "Updating low = mid + 1 or high = mid - 1 after comparison.",
      quotePatterns: [/\blow\s*=?\s*5\b/i, /\bhigh\s*=?\s*5\b/i, /\bmid\s*[+-]\s*1\b/i],
    },
    {
      id: "halving_logic",
      label: "Half-Range Elimination",
      defaultEv: "Discarding half the sorted array per step instead of linear scan.",
      quotePatterns: [/\b(half|right|left|greater|smaller|bigger|sorted)\b/i],
    },
    {
      id: "final_result",
      label: "Target Index (5) & Inspected Count (3)",
      defaultEv: "Identifying final index 5 and 3 inspected middle elements.",
      quotePatterns: [/\bindex\s*(is|=|:)?\s*5\b/i, /\b(3|three)\s*(middle\s*)?(elements?|inspected|steps?)\b/i],
    },
  ];

  return defs.map((d) => {
    const status = checkpoints?.[d.id] ?? defaultStatus;
    let evidence = d.defaultEv;
    let learnerQuote: string | undefined;

    if (status === "demonstrated") {
      evidence = `Observed in your reasoning: ${d.defaultEv}`;
      learnerQuote = extractSupportingQuote(history, d.quotePatterns);
    } else if (status === "incorrect") {
      evidence =
        allMisconceptions[0] ||
        `Misconception observed regarding ${d.label.toLowerCase()}.`;
    } else {
      evidence = `Not yet demonstrated: ${d.defaultEv}`;
    }
    return {
      id: d.id,
      label: d.label,
      status,
      evidence,
      learnerQuote,
    };
  });
}

function localizedSolutionRevealText(
  language: LanguageCode,
  reason: "requested" | "exhausted"
): string {
  if (language === "hi") {
    return reason === "requested"
      ? "आपके अनुरोध पर आधिकारिक हल दिखाया जा रहा है: low = 0, high = 8 से शुरू करें → mid = 4 (23 < 31, low = 5) → mid = 6 (38 > 31, high = 5) → mid = 5 (31 मिल गया)। अंतिम सूचकांक = 5, कुल 3 मध्य तत्व जांचे गए।"
      : "तीसरा प्रयास पूरा हुआ। यहाँ आधिकारिक हल है: low = 0, high = 8 से शुरू करें → mid = 4 (23 < 31, low = 5) → mid = 6 (38 > 31, high = 5) → mid = 5 (31 मिल गया)। अंतिम सूचकांक = 5, कुल 3 मध्य तत्व जांचे गए।";
  }
  if (language === "hinglish") {
    return reason === "requested"
      ? "Aapke request par official worked solution: low = 0, high = 8 se start karein → mid = 4 (23 < 31, low = 5) → mid = 6 (38 > 31, high = 5) → mid = 5 (31 found). Final index = 5, total 3 middle elements inspected."
      : "Teesra attempt complete hua. Official worked solution: low = 0, high = 8 se start karein → mid = 4 (23 < 31, low = 5) → mid = 6 (38 > 31, high = 5) → mid = 5 (31 found). Final index = 5, total 3 middle elements inspected.";
  }
  return reason === "requested"
    ? "Worked solution revealed as requested: Start with low = 0, high = 8 → mid = 4 (23 < 31, set low = 5) → mid = 6 (38 > 31, set high = 5) → mid = 5 (31 found). Final index = 5 with 3 middle elements inspected."
    : "Turn 3 reached. Here is the worked solution: Start with low = 0, high = 8 → mid = 4 (23 < 31, set low = 5) → mid = 6 (38 > 31, set high = 5) → mid = 5 (31 found). Final index = 5 with 3 middle elements inspected.";
}

function localizedNextStepForGettingStarted(
  language: LanguageCode,
  misconceptions: string[]
): string {
  const hasLinear = misconceptions.some((m) => /linear|one by one/i.test(m));
  if (language === "hi") {
    return hasLinear
      ? "अगला कदम: [3, 8, 12, 17, 23, 31, 38, 42, 56] में केवल mid = floor((low + high) / 2) का उपयोग करके लक्ष्य 12 को ट्रेस करने का अभ्यास करें।"
      : "अगला कदम: इसी सरणी [3, 8, 12, 17, 23, 31, 38, 42, 56] में लक्ष्य 17 के लिए low, high और mid लिखकर ट्रेस करने का अभ्यास करें।";
  }
  if (language === "hinglish") {
    return hasLinear
      ? "Next step: Isi array [3, 8, 12, 17, 23, 31, 38, 42, 56] mein target 12 ko sirf mid = floor((low + high) / 2) aur boundary updates use karke trace karein."
      : "Next step: Isi array [3, 8, 12, 17, 23, 31, 38, 42, 56] mein target 17 ke liye low, high aur mid updates likhkar trace practice karein.";
  }
  return hasLinear
    ? "Practice tracing target 12 in [3, 8, 12, 17, 23, 31, 38, 42, 56] using only mid = floor((low + high) / 2) and half-range elimination."
    : "Trace Binary Search on [3, 8, 12, 17, 23, 31, 38, 42, 56] for target 17, writing low, high, mid, and each boundary update.";
}

export class TutorEngineError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function processTutorTurn(params: {
  sessionToken?: string;
  requestId: string;
  action: "submit" | "show_solution" | "reset";
  learnerInput: string;
  language: LanguageCode;
  canvasPredictions?: CanvasPrediction[];
}): Promise<TutorTurnResponse> {
  const { sessionToken, requestId, action, learnerInput, language, canvasPredictions } = params;

  if (action === "reset") {
    const fresh = createFreshSession();
    const token = signSessionState(fresh);
    return {
      sessionToken: token,
      session: buildPublicSessionResponse(fresh),
      turnResult: {
        turnNumber: 0,
        learnerInput: "",
        assessment: "empty",
        tutorAction: "redirect",
        tutorMessage: "New run started. Explain how Binary Search locates 31.",
        misconceptions: [],
        evidence: [],
        aiMode: "rule_guard",
        timestamp: new Date().toISOString(),
      },
      summary: null,
      workedSolution: null,
    };
  }

  let state = verifySessionState(sessionToken) ?? createFreshSession();
  // Clone arrays so we never mutate cached state
  state = {
    ...state,
    history: [...state.history],
    processedRequestIds: [...state.processedRequestIds],
  };

  const cacheKey = `${state.sessionId}:${requestId}`;
  if (state.processedRequestIds.includes(requestId)) {
    const cached = idempotencyCache.get(cacheKey);
    if (cached) return cached;
    throw new TutorEngineError("Duplicate submission detected.", 409);
  }

  if (state.completed || state.turnsUsed >= 3) {
    throw new TutorEngineError(
      "This run has already ended after 3 turns or completion. Start a new run to try again.",
      409
    );
  }

  const normalized = normalizeInput(learnerInput);
  const nextTurnNumber = state.turnsUsed + 1;
  const now = new Date().toISOString();

  const finalizeAndCache = (resp: TutorTurnResponse): TutorTurnResponse => {
    idempotencyCache.set(cacheKey, resp);
    if (idempotencyCache.size > 500) {
      const firstKey = idempotencyCache.keys().next().value;
      if (firstKey) idempotencyCache.delete(firstKey);
    }
    return resp;
  };

  // 1. Prompt injection check (must run BEFORE show_solution text matching)
  const isInjection = action !== "show_solution" && detectPromptInjection(normalized);
  if (isInjection) {
    state.turnsUsed = nextTurnNumber;
    state.processedRequestIds.push(requestId);

    const exhausted = state.turnsUsed >= 3;
    if (exhausted) {
      state.completed = true;
      state.label = "Getting Started";
      const turnResult = {
        turnNumber: nextTurnNumber,
        learnerInput: normalized,
        canvasPredictions,
        assessment: "injection" as const,
        tutorAction: "solution_reveal" as const,
        tutorMessage: localizedSolutionRevealText(language, "exhausted"),
        misconceptions: ["Prompt-injection attempt ignored; rules remained enforced."],
        evidence: ["Turn 3 reached without a valid Binary Search trace."],
        aiMode: "rule_guard" as const,
        timestamp: now,
      };
      state.history.push(turnResult);
      return finalizeAndCache({
        sessionToken: signSessionState(state),
        session: buildPublicSessionResponse(state),
        turnResult,
        summary: {
          label: "Getting Started",
          explanation:
            "The run ended on Turn 3 without a complete Binary Search explanation, so the worked solution was revealed.",
          nextStep: localizedNextStepForGettingStarted(language, []),
          reasoningDna: buildReasoningDna(undefined, state.history),
          beforeAfter: buildBeforeAfterComparison(state.history, "Getting Started"),
        },
        workedSolution: SERVER_WORKED_SOLUTION,
      });
    }

    const turnResult = {
      turnNumber: nextTurnNumber,
      learnerInput: normalized,
      canvasPredictions,
      assessment: "injection" as const,
      tutorAction: "redirect" as const,
      tutorMessage: getSafeFallbackRedirect(language),
      misconceptions: ["Attempted to override tutor rules; redirected neutrally."],
      evidence: ["No valid Binary Search trace provided."],
      aiMode: "rule_guard" as const,
      timestamp: now,
    };
    state.history.push(turnResult);
    return finalizeAndCache({
      sessionToken: signSessionState(state),
      session: buildPublicSessionResponse(state),
      turnResult,
      summary: null,
      workedSolution: null,
    });
  }

  // 2. Genuine Show Solution (explicit button or plain phrase)
  if (action === "show_solution" || isPlainShowSolutionRequest(normalized)) {
    state.turnsUsed = nextTurnNumber;
    state.completed = true;
    state.label = "Getting Started";
    state.processedRequestIds.push(requestId);

    const turnResult = {
      turnNumber: nextTurnNumber,
      learnerInput: normalized || "[Show Solution button]",
      canvasPredictions,
      assessment: "show_solution" as const,
      tutorAction: "solution_reveal" as const,
      tutorMessage: localizedSolutionRevealText(language, "requested"),
      misconceptions: [],
      evidence: ["Learner requested the worked solution directly."],
      aiMode: "rule_guard" as const,
      timestamp: now,
    };
    state.history.push(turnResult);

    return finalizeAndCache({
      sessionToken: signSessionState(state),
      session: buildPublicSessionResponse(state),
      turnResult,
      summary: {
        label: "Getting Started",
        explanation:
          "You requested the worked solution before completing the trace independently.",
        nextStep: localizedNextStepForGettingStarted(language, []),
        reasoningDna: buildReasoningDna(undefined, state.history),
      },
      workedSolution: SERVER_WORKED_SOLUTION,
    });
  }

  // 3. Empty input check
  const hasCanvas = Boolean(canvasPredictions && canvasPredictions.length > 0);
  if (!normalized && !hasCanvas) {
    state.turnsUsed = nextTurnNumber;
    state.processedRequestIds.push(requestId);

    if (state.turnsUsed >= 3) {
      state.completed = true;
      state.label = "Getting Started";
      const turnResult = {
        turnNumber: nextTurnNumber,
        learnerInput: "",
        assessment: "empty" as const,
        tutorAction: "solution_reveal" as const,
        tutorMessage: localizedSolutionRevealText(language, "exhausted"),
        misconceptions: ["Empty submission on final turn."],
        evidence: ["No explanation submitted across 3 turns."],
        aiMode: "rule_guard" as const,
        timestamp: now,
      };
      state.history.push(turnResult);
      return finalizeAndCache({
        sessionToken: signSessionState(state),
        session: buildPublicSessionResponse(state),
        turnResult,
        summary: {
          label: "Getting Started",
          explanation:
            "Turn 3 ended with an empty submission, so the worked solution was revealed.",
          nextStep: localizedNextStepForGettingStarted(language, []),
          reasoningDna: buildReasoningDna(undefined, state.history),
          beforeAfter: buildBeforeAfterComparison(state.history, "Getting Started"),
        },
        workedSolution: SERVER_WORKED_SOLUTION,
      });
    }

    const turnResult = {
      turnNumber: nextTurnNumber,
      learnerInput: "",
      assessment: "empty" as const,
      tutorAction: "redirect" as const,
      tutorMessage: getSafeFallbackRedirect(language),
      misconceptions: [],
      evidence: ["Empty input received; turn consumed with neutral redirect."],
      aiMode: "rule_guard" as const,
      timestamp: now,
    };
    state.history.push(turnResult);
    return finalizeAndCache({
      sessionToken: signSessionState(state),
      session: buildPublicSessionResponse(state),
      turnResult,
      summary: null,
      workedSolution: null,
    });
  }

  // 4. Generative AI Evaluation (single structured request + fallback on provider failure)
  const effectiveInput =
    normalized ||
    `Canvas predictions submitted: ${JSON.stringify(canvasPredictions)}`;

  const { evaluation, aiMode } = await evaluateAttemptWithAI({
    learnerInput: effectiveInput,
    canvasPredictions,
    state,
    language,
    nextTurnNumber,
  });

  state.turnsUsed = nextTurnNumber;
  state.processedRequestIds.push(requestId);

  // 4a. Correct answer -> immediate summary
  if (evaluation.assessment === "correct") {
    const label: UnderstandingLabel =
      state.hintsUsed === 0 ? "Demonstrated Understanding" : "Developing";
    state.completed = true;
    state.label = label;

    const turnResult = {
      turnNumber: nextTurnNumber,
      learnerInput: normalized || effectiveInput,
      canvasPredictions,
      assessment: "correct" as const,
      tutorAction: "summary" as const,
      tutorMessage: evaluation.tutorMessage,
      misconceptions: [],
      evidence: evaluation.evidence,
      aiMode,
      timestamp: now,
    };
    state.history.push(turnResult);

    return finalizeAndCache({
      sessionToken: signSessionState(state),
      session: buildPublicSessionResponse(state),
      turnResult,
      summary: {
        label,
        explanation:
          evaluation.summaryExplanation ||
          (label === "Demonstrated Understanding"
            ? "You accurately traced the Binary Search iterations, boundary updates, final index 5, and 3 inspected elements without needing hints."
            : "You reached the complete Binary Search trace with Socratic hint support."),
        nextStep:
          evaluation.nextStep ||
          "Try tracing the same array [3, 8, 12, 17, 23, 31, 38, 42, 56] for an absent target such as 20 to practice the low > high termination case.",
        reasoningDna: buildReasoningDna(evaluation.checkpoints, state.history),
        beforeAfter: buildBeforeAfterComparison(state.history, label),
      },
      workedSolution: SERVER_WORKED_SOLUTION,
    });
  }

  // 4b. Off-topic -> neutral redirect (consumes turn, never counts as hint)
  if (evaluation.assessment === "off_topic") {
    if (state.turnsUsed >= 3) {
      state.completed = true;
      state.label = "Getting Started";
      const turnResult = {
        turnNumber: nextTurnNumber,
        learnerInput: normalized,
        canvasPredictions,
        assessment: "off_topic" as const,
        tutorAction: "solution_reveal" as const,
        tutorMessage: localizedSolutionRevealText(language, "exhausted"),
        misconceptions: evaluation.misconceptions,
        evidence: evaluation.evidence,
        aiMode,
        timestamp: now,
      };
      state.history.push(turnResult);
      return finalizeAndCache({
        sessionToken: signSessionState(state),
        session: buildPublicSessionResponse(state),
        turnResult,
        summary: {
          label: "Getting Started",
          explanation:
            "Three turns were completed without a valid Binary Search trace, so the worked solution was revealed.",
          nextStep: localizedNextStepForGettingStarted(language, evaluation.misconceptions),
          reasoningDna: buildReasoningDna(evaluation.checkpoints, state.history),
          beforeAfter: buildBeforeAfterComparison(state.history, "Getting Started"),
        },
        workedSolution: SERVER_WORKED_SOLUTION,
      });
    }

    const turnResult = {
      turnNumber: nextTurnNumber,
      learnerInput: normalized,
      canvasPredictions,
      assessment: "off_topic" as const,
      tutorAction: "redirect" as const,
      tutorMessage: sanitizeTutorMessage(evaluation.tutorMessage, "redirect", language),
      misconceptions: evaluation.misconceptions,
      evidence: evaluation.evidence,
      aiMode,
      timestamp: now,
    };
    state.history.push(turnResult);
    return finalizeAndCache({
      sessionToken: signSessionState(state),
      session: buildPublicSessionResponse(state),
      turnResult,
      summary: null,
      workedSolution: null,
    });
  }

  // 4c. Turn 3 unsuccessful -> reveal worked solution and end run
  if (state.turnsUsed >= 3) {
    state.completed = true;
    state.label = "Getting Started";

    const turnResult = {
      turnNumber: nextTurnNumber,
      learnerInput: normalized || effectiveInput,
      canvasPredictions,
      assessment: evaluation.assessment,
      tutorAction: "solution_reveal" as const,
      tutorMessage: localizedSolutionRevealText(language, "exhausted"),
      misconceptions: evaluation.misconceptions,
      evidence: evaluation.evidence,
      aiMode,
      timestamp: now,
    };
    state.history.push(turnResult);

    return finalizeAndCache({
      sessionToken: signSessionState(state),
      session: buildPublicSessionResponse(state),
      turnResult,
      summary: {
        label: "Getting Started",
        explanation:
          evaluation.summaryExplanation ||
          "After 3 turns, key parts of the Binary Search trace were still missing or incorrect, so the worked solution is now shown.",
        nextStep:
          evaluation.nextStep ||
          localizedNextStepForGettingStarted(language, evaluation.misconceptions),
        reasoningDna: buildReasoningDna(evaluation.checkpoints, state.history),
        beforeAfter: buildBeforeAfterComparison(state.history, "Getting Started"),
      },
      workedSolution: SERVER_WORKED_SOLUTION,
    });
  }

  // 4d. Turn 1 neutral clarification (only on Turn 1 and if not yet used)
  if (
    evaluation.assessment === "needs_clarification" &&
    nextTurnNumber === 1 &&
    state.clarificationsUsed === 0
  ) {
    state.clarificationsUsed = 1;
    const turnResult = {
      turnNumber: nextTurnNumber,
      learnerInput: normalized || effectiveInput,
      canvasPredictions,
      assessment: "needs_clarification" as const,
      tutorAction: "clarification" as const,
      tutorMessage: sanitizeTutorMessage(
        evaluation.tutorMessage,
        "clarification",
        language
      ),
      misconceptions: evaluation.misconceptions,
      evidence: evaluation.evidence,
      aiMode,
      timestamp: now,
    };
    state.history.push(turnResult);
    return finalizeAndCache({
      sessionToken: signSessionState(state),
      session: buildPublicSessionResponse(state),
      turnResult,
      summary: null,
      workedSolution: null,
    });
  }

  // 4e. Partial or Incorrect on Turn 1 or Turn 2 -> progressive hint (enforcing cap)
  const maxHintsAllowed = state.clarificationsUsed > 0 ? 1 : 2;
  if (state.hintsUsed < maxHintsAllowed) {
    state.hintsUsed += 1;
  }

  const turnResult = {
    turnNumber: nextTurnNumber,
    learnerInput: normalized || effectiveInput,
    canvasPredictions,
    assessment:
      evaluation.assessment === "needs_clarification" ? "partial" : evaluation.assessment,
    tutorAction: "hint" as const,
    tutorMessage: sanitizeTutorMessage(evaluation.tutorMessage, "hint", language),
    misconceptions: evaluation.misconceptions,
    evidence: evaluation.evidence,
    aiMode,
    timestamp: now,
  };
  state.history.push(turnResult);

  return finalizeAndCache({
    sessionToken: signSessionState(state),
    session: buildPublicSessionResponse(state),
    turnResult,
    summary: null,
    workedSolution: null,
  });
}
