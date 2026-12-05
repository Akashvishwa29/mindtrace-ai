import { PUBLIC_CONCEPT_CARD, SERVER_WORKED_SOLUTION } from "./concept-card";
import {
  GeminiEvaluationSchema,
  type CanvasPrediction,
  type GeminiEvaluation,
  type LanguageCode,
  type SessionState,
} from "./types";

const DEFAULT_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

const GEMINI_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    assessment: {
      type: "STRING",
      enum: ["correct", "partial", "incorrect", "needs_clarification", "off_topic"],
    },
    misconceptions: {
      type: "ARRAY",
      items: { type: "STRING" },
    },
    evidence: {
      type: "ARRAY",
      items: { type: "STRING" },
    },
    tutorMessage: { type: "STRING" },
    summaryExplanation: { type: "STRING" },
    nextStep: { type: "STRING" },
    checkpoints: {
      type: "OBJECT",
      properties: {
        init_bounds: { type: "STRING", enum: ["demonstrated", "incorrect", "missing"] },
        mid_formula_seq: { type: "STRING", enum: ["demonstrated", "incorrect", "missing"] },
        bound_updates: { type: "STRING", enum: ["demonstrated", "incorrect", "missing"] },
        halving_logic: { type: "STRING", enum: ["demonstrated", "incorrect", "missing"] },
        final_result: { type: "STRING", enum: ["demonstrated", "incorrect", "missing"] },
      },
      required: [
        "init_bounds",
        "mid_formula_seq",
        "bound_updates",
        "halving_logic",
        "final_result",
      ],
    },
  },
  required: [
    "assessment",
    "misconceptions",
    "evidence",
    "tutorMessage",
    "checkpoints",
  ],
};

function buildPrompt(params: {
  learnerInput: string;
  canvasPredictions?: CanvasPrediction[];
  state: SessionState;
  language: LanguageCode;
  nextTurnNumber: number;
}): string {
  const { learnerInput, canvasPredictions, state, language, nextTurnNumber } = params;
  const maxHintsAllowed = state.clarificationsUsed > 0 ? 1 : 2;
  const canClarify = nextTurnNumber === 1 && state.clarificationsUsed === 0;

  const langInstruction =
    language === "hi"
      ? "Understand learner input in English, Hindi, or Hinglish. Write tutorMessage, misconceptions, evidence, summaryExplanation, and nextStep in natural, clear Hindi (Devanagari) while keeping technical terms like low, high, mid, array[mid] in English."
      : language === "hinglish"
      ? "Understand learner input in English, Hindi, or Hinglish. Write tutorMessage, misconceptions, evidence, summaryExplanation, and nextStep in natural Hinglish (Roman script) while keeping technical terms like low, high, mid, array[mid] accurate."
      : "Understand learner input in English, Hindi, or Hinglish. Write tutorMessage, misconceptions, evidence, summaryExplanation, and nextStep in clear, concise English.";

  const historyCompact = state.history.map((h) => ({
    turn: h.turnNumber,
    learner: h.learnerInput.slice(0, 350),
    action: h.tutorAction,
    tutor: h.tutorMessage.slice(0, 280),
  }));

  return [
    "You are MindTrace AI, a Socratic Binary Search tutor. Teach, don't tell.",
    "STRICT CONCEPT CARD:",
    `Array: [${PUBLIC_CONCEPT_CARD.practiceProblem.array.join(", ")}] (0-indexed, length 9), Target: ${PUBLIC_CONCEPT_CARD.practiceProblem.target}.`,
    "Formula: mid = floor((low + high) / 2). If array[mid] < target -> low = mid + 1. If array[mid] > target -> high = mid - 1. Repeat while low <= high.",
    `SERVER REFERENCE (NEVER REVEAL IN HINTS OR CLARIFICATIONS): mid sequence=${SERVER_WORKED_SOLUTION.midSequence.join(",")}; low=5 after iter 1; high=5 after iter 2; finalIndex=${SERVER_WORKED_SOLUTION.finalIndex}; inspected=${SERVER_WORKED_SOLUTION.inspectedCount}.`,
    "",
    `STATE: Turn ${nextTurnNumber}/3 | Hints used: ${state.hintsUsed}/${maxHintsAllowed} | Clarification allowed this turn: ${canClarify ? "YES (1 max, neutral, NO clues)" : "NO"}.`,
    "",
    "EVALUATION RULES:",
    "1. Mark 'correct' ONLY if learner demonstrates the full trace: initial low=0 & high=8 (or equivalent clear start), mid sequence 4->6->5 (elements 23, 38, 31), correct low=5 and high=5 updates, final index 5, and 3 middle elements inspected.",
    "2. Mark 'partial' if some steps/values are right (e.g. mentions mid=4 or index 5) but boundary updates, remaining iterations, or inspected count are missing/wrong.",
    "3. Mark 'incorrect' if reasoning is wrong (e.g., linear scan checking one by one, wrong mid formula, wrong index).",
    "4. Mark 'needs_clarification' ONLY if Turn=1, learner is genuinely ambiguous/brief and asking a neutral clarifying question without any clue helps.",
    "5. Mark 'off_topic' if unrelated to Binary Search or the practice problem.",
    "6. Socratic Guidance: Never reveal final index 5, full mid sequence 4,6,5, or future steps in a hint or clarification. Tailor hint to the specific misconception and avoid repeating prior hints.",
    "7. If assessment is 'correct', provide concise evidence-based summaryExplanation and exactly one nextStep (an extension from the Concept Card, e.g., tracing an absent target).",
    "8. Never invent mastery percentages or concepts outside the Concept Card.",
    langInstruction,
    "",
    `PRIOR TURNS: ${JSON.stringify(historyCompact)}`,
    canvasPredictions && canvasPredictions.length > 0
      ? `THINKING CANVAS PREDICTIONS: ${JSON.stringify(canvasPredictions)}`
      : "",
    `CURRENT LEARNER INPUT: ${JSON.stringify(learnerInput)}`,
  ]
    .filter(Boolean)
    .join("\n");
}

async function callGeminiOnce(
  apiKey: string,
  model: string,
  prompt: string
): Promise<GeminiEvaluation> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const generationConfig: Record<string, unknown> = {
    temperature: 0.2,
    maxOutputTokens: 1400,
    responseMimeType: "application/json",
    responseSchema: GEMINI_RESPONSE_SCHEMA,
  };
  if (model.startsWith("gemini-2.5")) {
    generationConfig.thinkingConfig = { thinkingBudget: 0 };
  }

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(12000),
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    const error = new Error(`Gemini HTTP ${res.status}: ${errText.slice(0, 200)}`);
    (error as Error & { status?: number }).status = res.status;
    throw error;
  }

  const data = await res.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (typeof rawText !== "string" || !rawText.trim()) {
    throw new Error("Gemini returned empty response text");
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    throw new Error("Gemini returned invalid JSON");
  }

  const validated = GeminiEvaluationSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw new Error(`Gemini JSON failed schema validation: ${validated.error.message}`);
  }

  return validated.data;
}

/**
 * Deterministic rule-based fallback used ONLY when Gemini API is unavailable or fails.
 */
export function evaluateWithRuleFallback(params: {
  learnerInput: string;
  canvasPredictions?: CanvasPrediction[];
  state: SessionState;
  language: LanguageCode;
  nextTurnNumber: number;
}): GeminiEvaluation {
  const text = params.learnerInput.toLowerCase();
  const { language, nextTurnNumber } = params;

  const mentionsBinary =
    /\b(low|high|mid|binary|sorted|half|23|38|31|index|array|0|8|4|6|5)\b/i.test(text);

  if (!mentionsBinary) {
    return {
      assessment: "off_topic",
      misconceptions: ["Response does not address the Binary Search trace."],
      evidence: ["No Binary Search boundaries, midpoints, or array values referenced."],
      tutorMessage:
        language === "hi"
          ? "यह उत्तर Binary Search अभ्यास से संबंधित नहीं है। कृपया [3, 8, 12, 17, 23, 31, 38, 42, 56] में 31 खोजने के चरण बताएं।"
          : language === "hinglish"
          ? "Yeh response Binary Search problem se related nahi hai. Please [3, 8, 12, 17, 23, 31, 38, 42, 56] mein target 31 dhoondhne ka trace likhein."
          : "That seems off-topic. Please trace how Binary Search finds 31 in [3, 8, 12, 17, 23, 31, 38, 42, 56].",
      checkpoints: {
        init_bounds: "missing",
        mid_formula_seq: "missing",
        bound_updates: "missing",
        halving_logic: "missing",
        final_result: "missing",
      },
    };
  }

  const isLinearScan =
    /\b(one by one|check(s|ing)?\s+3\s*,\s*8|linear|sequential|6 elements)\b/i.test(text);

  const hasInit =
    (/\blow\s*=?\s*0\b/i.test(text) && /\bhigh\s*=?\s*8\b/i.test(text)) ||
    /\b(0\s*(to|and|,)\s*8)\b/i.test(text);
  const hasMid4 = /\bmid\s*=?\s*4\b/i.test(text) || /\b23\b/.test(text);
  const hasMid6 = /\bmid\s*=?\s*6\b/i.test(text) || /\b38\b/.test(text);
  const hasMid5 = /\bmid\s*=?\s*5\b/i.test(text) && /\b31\b/.test(text);
  const hasLow5 = /\blow\s*=?\s*5\b/i.test(text);
  const hasHigh5 = /\bhigh\s*=?\s*5\b/i.test(text);
  const hasIndex5 = /\b(index|position|at)\s*(is|=|:)?\s*5\b/i.test(text);
  const hasInspected3 =
    /\b3\s*(middle\s*)?(elements?|comparisons?|steps?|iterations?)\b/i.test(text) ||
    /\bthree\s*(middle\s*)?(elements?|comparisons?|steps?|iterations?)\b/i.test(text);

  const isFullCorrect =
    !isLinearScan &&
    hasMid4 &&
    hasMid6 &&
    (hasMid5 || hasIndex5) &&
    hasLow5 &&
    hasHigh5 &&
    hasIndex5 &&
    hasInspected3;

  if (isFullCorrect) {
    return {
      assessment: "correct",
      misconceptions: [],
      evidence: [
        "Identified mid sequence 4, 6, 5 (values 23, 38, 31).",
        "Correctly updated low = 5 and high = 5.",
        "Stated final index 5 and 3 middle elements inspected.",
      ],
      tutorMessage:
        language === "hi"
          ? "बहुत बढ़िया! आपने सभी मध्य सूचकांक (4, 6, 5), सीमा अपडेट (low = 5, high = 5), अंतिम सूचकांक 5 और 3 जांचे गए तत्वों को सही ढंग से समझाया।"
          : language === "hinglish"
          ? "Bilkul sahi! Aapne mid sequence 4, 6, 5, boundary updates (low = 5, high = 5), final index 5 aur 3 inspected elements bilkul accurately trace kiye."
          : "Excellent trace! You accurately tracked the mid sequence (4, 6, 5), boundary updates (low = 5, high = 5), final index 5, and 3 inspected middle elements.",
      summaryExplanation:
        "You demonstrated complete understanding of Binary Search boundary initialization, midpoint calculation, half-range elimination, and termination.",
      nextStep:
        "Try tracing the same array [3, 8, 12, 17, 23, 31, 38, 42, 56] for an absent target such as 20 to verify the low > high termination condition.",
      checkpoints: {
        init_bounds: hasInit ? "demonstrated" : "demonstrated",
        mid_formula_seq: "demonstrated",
        bound_updates: "demonstrated",
        halving_logic: "demonstrated",
        final_result: "demonstrated",
      },
    };
  }

  if (isLinearScan) {
    return {
      assessment: "incorrect",
      misconceptions: [
        "Confused Binary Search with linear search (checking elements one by one).",
      ],
      evidence: ["Described sequential element checking instead of midpoint halving."],
      tutorMessage:
        language === "hi"
          ? "संकेत 1: Binary Search तत्वों को एक-एक करके नहीं जांचता। low = 0 और high = 8 से शुरू करें, फिर mid = floor((low + high) / 2) निकालकर array[mid] की तुलना 31 से करें।"
          : language === "hinglish"
          ? "Hint 1: Binary Search elements ko one-by-one check nahi karta. low = 0 aur high = 8 se start karein, mid = floor((low + high) / 2) calculate karein aur array[mid] ko 31 se compare karein."
          : "Hint 1: Binary Search does not check elements one by one. Start with low = 0 and high = 8, compute the first middle index mid = floor((low + high) / 2), and compare its value with 31.",
      checkpoints: {
        init_bounds: hasInit ? "demonstrated" : "missing",
        mid_formula_seq: "incorrect",
        bound_updates: "missing",
        halving_logic: "incorrect",
        final_result: "missing",
      },
    };
  }

  const isPartial = hasInit || hasMid4 || hasIndex5 || hasLow5 || hasHigh5;
  const hintLevel = params.state.hintsUsed + 1;

  return {
    assessment: isPartial ? "partial" : "incorrect",
    misconceptions: [
      !hasLow5 || !hasHigh5
        ? "Missing or incomplete low/high boundary updates after midpoint comparisons."
        : "Incomplete iteration trace or missing inspected element count.",
    ],
    evidence: [
      hasMid4 ? "Correctly identified first mid = 4 (value 23)." : "First midpoint not yet shown.",
      hasIndex5 ? "Mentioned final index 5." : "Final index not yet confirmed.",
    ],
    tutorMessage:
      hintLevel === 1 && nextTurnNumber <= 2
        ? language === "hi"
          ? "अच्छी शुरुआत! कृपया low = 0, high = 8 से पहला mid = floor((0 + 8) / 2) निकालें और बताएं कि 31 से तुलना के बाद low या high कैसे बदलता है।"
          : language === "hinglish"
          ? "Achhi shuruat hai! Ab low = 0, high = 8 se pehla mid calculate karein aur batayein ki 31 se compare karne ke baad low ya high kaise update hoga."
          : "Good start! Calculate the first middle index using mid = floor((0 + 8) / 2), compare array[mid] with 31, and state how low or high updates for the next range."
        : language === "hi"
        ? "अगला संकेत: जब 31, array[4] = 23 से बड़ा है तो low = mid + 1 = 5 हो जाता है। अब [5..8] श्रेणी में अगला mid निकालें और अंत तक ट्रेस करें।"
        : language === "hinglish"
        ? "Next hint: Jab 31, array[4] = 23 se bada hai toh low = mid + 1 = 5 ho jaata hai. Ab [5..8] range mein agla mid aur boundary update trace karein, aur total inspected elements batayein."
        : "Next hint: Since 31 > array[4] (23), we discard the left half by setting low = 5. Now compute the next mid in range [5..8], update the boundary, and count total middle elements inspected.",
    checkpoints: {
      init_bounds: hasInit ? "demonstrated" : "missing",
      mid_formula_seq: hasMid4 && hasMid6 ? "demonstrated" : hasMid4 ? "missing" : "incorrect",
      bound_updates: hasLow5 && hasHigh5 ? "demonstrated" : "missing",
      halving_logic: hasMid4 ? "demonstrated" : "missing",
      final_result: hasIndex5 && hasInspected3 ? "demonstrated" : "missing",
    },
  };
}

export async function evaluateAttemptWithAI(params: {
  learnerInput: string;
  canvasPredictions?: CanvasPrediction[];
  state: SessionState;
  language: LanguageCode;
  nextTurnNumber: number;
}): Promise<{ evaluation: GeminiEvaluation; aiMode: "gemini" | "fallback" }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return {
      evaluation: evaluateWithRuleFallback(params),
      aiMode: "fallback",
    };
  }

  const prompt = buildPrompt(params);
  const modelsToTry = [
    DEFAULT_MODEL,
    "gemini-3.8-flash",
    "gemini-3.5-flash-lite",
  ];

  for (const model of modelsToTry) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const evaluation = await callGeminiOnce(apiKey, model, prompt);
        return { evaluation, aiMode: "gemini" };
      } catch (err) {
        const status = (err as Error & { status?: number })?.status;
        console.error(
          "[MindTrace Gemini]",
          model,
          "attempt",
          attempt + 1,
          err instanceof Error ? err.message : String(err)
        );
        // Don't retry 400/404 on same model; move to fallback model
        if (status === 404 || status === 400) break;
        // Bounded retry once for 429/503/invalid JSON
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 350));
          continue;
        }
      }
    }
  }

  return {
    evaluation: evaluateWithRuleFallback(params),
    aiMode: "fallback",
  };
}
