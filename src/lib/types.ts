import { z } from "zod";

export type LanguageCode = "en" | "hi" | "hinglish";

export type UnderstandingLabel =
  | "Demonstrated Understanding"
  | "Developing"
  | "Getting Started";

export type TutorActionType =
  | "summary"
  | "clarification"
  | "hint"
  | "redirect"
  | "solution_reveal";

export type AssessmentKind =
  | "correct"
  | "partial"
  | "incorrect"
  | "needs_clarification"
  | "off_topic"
  | "empty"
  | "injection"
  | "show_solution";

export type CheckpointStatus = "demonstrated" | "incorrect" | "missing";

export interface ReasoningDnaItem {
  id:
    | "init_bounds"
    | "mid_formula_seq"
    | "bound_updates"
    | "halving_logic"
    | "final_result";
  label: string;
  status: CheckpointStatus;
  evidence: string;
  learnerQuote?: string;
}

export interface BeforeAfterComparison {
  beforeHeading: string;
  beforeQuote: string;
  beforeNote: string;
  afterHeading: string;
  afterQuote: string;
  afterNote: string;
}

export interface CanvasPrediction {
  step: number;
  low: number | null;
  mid: number | null;
  high: number | null;
}

export interface TurnRecord {
  turnNumber: number;
  learnerInput: string;
  canvasPredictions?: CanvasPrediction[];
  assessment: AssessmentKind;
  tutorAction: TutorActionType;
  tutorMessage: string;
  misconceptions: string[];
  evidence: string[];
  aiMode: "gemini" | "fallback" | "rule_guard";
  timestamp: string;
}

export interface SessionState {
  sessionId: string;
  turnsUsed: number;
  hintsUsed: number;
  clarificationsUsed: number;
  completed: boolean;
  label: UnderstandingLabel | null;
  history: TurnRecord[];
  processedRequestIds: string[];
}

export interface SolutionStep {
  iteration: number;
  low: number;
  high: number;
  mid: number;
  arrayMid: number;
  decision: string;
}

export interface WorkedSolution {
  steps: SolutionStep[];
  midSequence: number[];
  finalIndex: number;
  inspectedCount: number;
  summaryExplanation: string;
}

export interface UnderstandingSummary {
  label: UnderstandingLabel;
  explanation: string;
  nextStep: string;
  reasoningDna: ReasoningDnaItem[];
  beforeAfter?: BeforeAfterComparison;
}

export interface TutorTurnResponse {
  sessionToken: string;
  session: {
    sessionId: string;
    turnsUsed: number;
    maxTurns: 3;
    hintsUsed: number;
    maxHintsAllowed: number;
    clarificationsUsed: number;
    maxClarifications: 1;
    completed: boolean;
  };
  turnResult: TurnRecord;
  summary: UnderstandingSummary | null;
  workedSolution: WorkedSolution | null;
}

export const CanvasPredictionSchema = z.object({
  step: z.number().int().min(1).max(10),
  low: z.number().int().min(0).max(8).nullable(),
  mid: z.number().int().min(0).max(8).nullable(),
  high: z.number().int().min(0).max(8).nullable(),
});

export const TutorRequestSchema = z.object({
  sessionToken: z.string().optional(),
  requestId: z.string().min(1).max(120),
  action: z.enum(["submit", "show_solution", "reset"]).default("submit"),
  learnerInput: z.string().max(4000).default(""),
  language: z.enum(["en", "hi", "hinglish"]).default("en"),
  canvasPredictions: z.array(CanvasPredictionSchema).max(6).optional(),
});

export const GeminiEvaluationSchema = z.object({
  assessment: z.enum([
    "correct",
    "partial",
    "incorrect",
    "needs_clarification",
    "off_topic",
  ]),
  misconceptions: z.array(z.string().max(200)).max(4),
  evidence: z.array(z.string().max(240)).max(5),
  tutorMessage: z.string().min(1).max(1200),
  summaryExplanation: z.string().max(500).optional(),
  nextStep: z.string().max(300).optional(),
  checkpoints: z.object({
    init_bounds: z.enum(["demonstrated", "incorrect", "missing"]),
    mid_formula_seq: z.enum(["demonstrated", "incorrect", "missing"]),
    bound_updates: z.enum(["demonstrated", "incorrect", "missing"]),
    halving_logic: z.enum(["demonstrated", "incorrect", "missing"]),
    final_result: z.enum(["demonstrated", "incorrect", "missing"]),
  }),
});

export type GeminiEvaluation = z.infer<typeof GeminiEvaluationSchema>;
