"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  BookOpen,
  Cpu,
  Eye,
  Languages,
  RefreshCw,
  Send,
  Sparkles,
} from "lucide-react";
import { useState } from "react";
import { PUBLIC_CONCEPT_CARD } from "@/lib/concept-card";
import type {
  CanvasPrediction,
  LanguageCode,
  TurnRecord,
  TutorTurnResponse,
  UnderstandingSummary,
  WorkedSolution,
} from "@/lib/types";
import { ReasoningDnaPanel } from "./ReasoningDnaPanel";
import { ReasoningReplay } from "./ReasoningReplay";
import { ThinkingCanvas } from "./ThinkingCanvas";

interface MindTraceWorkspaceProps {
  initialSessionToken: string;
  initialSession: TutorTurnResponse["session"];
}

export function MindTraceWorkspace({
  initialSessionToken,
  initialSession,
}: MindTraceWorkspaceProps) {
  const [sessionToken, setSessionToken] = useState(initialSessionToken);
  const [session, setSession] = useState(initialSession);
  const [language, setLanguage] = useState<LanguageCode>("en");
  const [learnerInput, setLearnerInput] = useState("");
  const [canvasPredictions, setCanvasPredictions] = useState<CanvasPrediction[]>([
    { step: 1, low: null, mid: null, high: null },
  ]);
  const [history, setHistory] = useState<TurnRecord[]>([]);
  const [summary, setSummary] = useState<UnderstandingSummary | null>(null);
  const [workedSolution, setWorkedSolution] = useState<WorkedSolution | null>(null);
  const [showConceptCard, setShowConceptCard] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const hasCanvasData = canvasPredictions.some(
    (p) => p.low !== null || p.mid !== null || p.high !== null
  );

  const callTutorApi = async (
    action: "submit" | "show_solution" | "reset",
    customInput?: string
  ) => {
    if (submitting) return;
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const requestId =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random()}`;

      const res = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionToken,
          requestId,
          action,
          learnerInput: customInput ?? learnerInput,
          language,
          canvasPredictions: hasCanvasData ? canvasPredictions : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || "Unable to process your turn.");
        return;
      }

      const typed = data as TutorTurnResponse;
      setSessionToken(typed.sessionToken);
      setSession(typed.session);

      if (action === "reset") {
        setLearnerInput("");
        setCanvasPredictions([{ step: 1, low: null, mid: null, high: null }]);
        setHistory([]);
        setSummary(null);
        setWorkedSolution(null);
        return;
      }

      setHistory((prev) => [...prev, typed.turnResult]);
      if (typed.summary) setSummary(typed.summary);
      if (typed.workedSolution) setWorkedSolution(typed.workedSolution);
      if (action === "submit") setLearnerInput("");
    } catch {
      setErrorMsg("Network error while contacting the tutor server.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (session.completed || submitting) return;
    void callTutorApi("submit");
  };

  const latestTurn = history[history.length - 1] ?? null;

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F4F1E8] text-[#263C30]">
      {/* Top Editorial Bar */}
      <header className="sticky top-0 z-20 border-b border-[#DAD4C5] bg-[#FFFDF7]/95 backdrop-blur-xs">
        <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-3 px-3 py-3 sm:px-5 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#285C45] bg-[#285C45] text-[#FFFDF7]">
              <Sparkles className="h-4 w-4 text-[#EAC36E]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-editorial text-2xl leading-none tracking-tight text-[#263C30]">
                  MindTrace AI
                </h1>
                <span className="rounded border border-[#D8B45E] bg-[#EAC36E]/30 px-2 py-0.5 text-[10px] font-semibold tracking-[0.06em] text-[#263C30] uppercase">
                  Teach, Don&apos;t Tell
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#55695E]">
                Socratic Binary Search Companion
              </p>
            </div>
          </div>

          {/* Live Application-Enforced Counters */}
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
            <div
              aria-label="Session counters"
              className="flex min-h-[36px] items-center gap-2 rounded-lg border border-[#DAD4C5] bg-[#F4F1E8] px-2.5 py-1.5 text-[11px] sm:px-3 sm:text-xs"
            >
              <span className="font-mono-code font-semibold text-[#263C30]">
                Turns {session.turnsUsed}/{session.maxTurns}
              </span>
              <span className="text-[#C7C0AE]">|</span>
              <span className="font-mono-code font-semibold text-[#285C45]">
                Hints {session.hintsUsed}/{session.maxHintsAllowed}
              </span>
              <span className="text-[#C7C0AE]">|</span>
              <span className="font-mono-code font-medium text-[#55695E]">
                Clarify {session.clarificationsUsed}/{session.maxClarifications}
              </span>
            </div>

            {/* Language Selector */}
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#DAD4C5] bg-[#FFFDF7] px-2.5 py-1.5 text-xs text-[#55695E]">
              <Languages className="h-3.5 w-3.5 text-[#285C45]" />
              <select
                aria-label="Tutor language"
                value={language}
                onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                className="bg-transparent font-medium text-[#263C30] focus:outline-none"
              >
                <option value="en">English</option>
                <option value="hi">हिन्दी</option>
                <option value="hinglish">Hinglish</option>
              </select>
            </label>

            <button
              type="button"
              onClick={() => setShowConceptCard((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                showConceptCard
                  ? "border-[#285C45] bg-[#E2EADC] text-[#263C30]"
                  : "border-[#DAD4C5] bg-[#FFFDF7] text-[#263C30] hover:bg-[#F4F1E8]"
              }`}
            >
              <BookOpen className="h-3.5 w-3.5 text-[#285C45]" />
              Concept Card
            </button>

            <button
              type="button"
              onClick={() => callTutorApi("reset")}
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#285C45] px-3 py-1.5 text-xs font-semibold text-[#FFFDF7] transition-colors hover:bg-[#1F4936] disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Start New Run
            </button>
          </div>
        </div>
      </header>

      {/* Collapsible Concept Card Reference */}
      <AnimatePresence>
        {showConceptCard && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden border-b border-[#DAD4C5] bg-[#FFFDF7]"
          >
            <div className="mx-auto grid w-full max-w-[1440px] gap-5 px-3 py-5 sm:px-5 md:grid-cols-3 lg:gap-6 lg:px-8">
              <div>
                <h2 className="text-[11px] font-semibold tracking-[0.08em] text-[#285C45] uppercase">
                  Learning Objective
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#263C30]">
                  {PUBLIC_CONCEPT_CARD.learningObjective}
                </p>
              </div>
              <div>
                <h2 className="text-[11px] font-semibold tracking-[0.08em] text-[#285C45] uppercase">
                  How Binary Search Works
                </h2>
                <ul className="mt-1.5 space-y-1 text-xs text-[#263C30]">
                  {PUBLIC_CONCEPT_CARD.howItWorks.map((line, i) => (
                    <li key={i} className="font-mono-code text-[11px]">
                      {line}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h2 className="text-[11px] font-semibold tracking-[0.08em] text-[#285C45] uppercase">
                  Expected In Your Explanation
                </h2>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-[#263C30]">
                  {PUBLIC_CONCEPT_CARD.practiceProblem.expectedPoints.map((pt, i) => (
                    <li key={i}>{pt}</li>
                  ))}
                </ul>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Two-Column Editorial Workspace */}
      <main className="mx-auto grid w-full max-w-[1440px] items-start gap-4 px-3 py-4 sm:gap-5 sm:px-5 sm:py-6 lg:grid-cols-12 lg:gap-6 lg:px-8">
        {/* Left Column: Thinking Canvas + AI Mentor + Reasoning Input */}
        <div className="min-w-0 space-y-4 sm:space-y-5 lg:col-span-7">
          <ThinkingCanvas
            predictions={canvasPredictions}
            onChange={setCanvasPredictions}
            disabled={session.completed || submitting}
          />

          {/* AI Mentor & Misconception Engine */}
          <section
            aria-label="Tutor Guidance and Misconception Engine"
            className="rounded-xl border border-[#DAD4C5] bg-[#FFFDF7] p-5 shadow-[0_1px_2px_rgba(38,60,48,0.05)] sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7E1D3] pb-3.5">
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-[#285C45]" />
                <h2 className="font-editorial text-xl leading-none text-[#263C30]">
                  AI Mentor &amp; Misconception Engine
                </h2>
              </div>
              {latestTurn && (
                <span
                  className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                    latestTurn.aiMode === "gemini"
                      ? "border-[#B8CCA9] bg-[#E2EADC] text-[#263C30]"
                      : latestTurn.aiMode === "fallback"
                      ? "border-[#D8B45E] bg-[#EAC36E]/35 text-[#263C30]"
                      : "border-[#DAD4C5] bg-[#F4F1E8] text-[#55695E]"
                  }`}
                >
                  {latestTurn.aiMode === "gemini"
                    ? "Gemini AI"
                    : latestTurn.aiMode === "fallback"
                    ? "Rule-Based Fallback (Provider Unavailable)"
                    : "Application Guard"}
                </span>
              )}
            </div>

            {!latestTurn ? (
              <div className="mt-3.5 rounded-lg border border-[#E7E1D3] bg-[#F4F1E8] p-4 text-sm leading-relaxed text-[#263C30]">
                Explain how Binary Search finds{" "}
                <span className="font-mono-code font-semibold text-[#285C45]">31</span>{" "}
                in{" "}
                <span className="font-mono-code text-xs font-medium text-[#263C30]">
                  [3, 8, 12, 17, 23, 31, 38, 42, 56]
                </span>
                . Include initial <span className="font-mono-code">low</span> &amp;{" "}
                <span className="font-mono-code">high</span>, every{" "}
                <span className="font-mono-code">mid</span> &amp; element value,
                boundary updates, final index, and number of middle elements inspected.
              </div>
            ) : (
              <motion.div
                key={latestTurn.turnNumber}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className="mt-3.5 space-y-3"
              >
                <div className="rounded-lg border border-[#B8CCA9] bg-[#E2EADC]/55 p-4 text-sm leading-relaxed text-[#263C30]">
                  {latestTurn.tutorMessage}
                </div>

                {latestTurn.misconceptions.length > 0 && (
                  <div className="rounded-lg border border-[#D8B45E] bg-[#EAC36E]/25 p-3">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#263C30]">
                      <AlertTriangle className="h-3.5 w-3.5 text-[#8A5A00]" />
                      Detected Misconception / Gap
                    </div>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-[#263C30]">
                      {latestTurn.misconceptions.map((m, i) => (
                        <li key={i}>{m}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {latestTurn.evidence.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {latestTurn.evidence.map((ev, i) => (
                      <span
                        key={i}
                        className="rounded border border-[#DAD4C5] bg-[#F4F1E8] px-2.5 py-1 text-[11px] text-[#55695E]"
                      >
                        {ev}
                      </span>
                    ))}
                  </div>
                )}
              </motion.div>
            )}
          </section>

          {/* Reasoning Input & Controls (Always Visible) */}
          <form
            onSubmit={handleSubmit}
            className="rounded-xl border border-[#DAD4C5] bg-[#FFFDF7] p-5 shadow-[0_1px_2px_rgba(38,60,48,0.05)] sm:p-6"
          >
            <div className="flex items-center justify-between">
              <label
                htmlFor="reasoning-input"
                className="text-[11px] font-semibold tracking-[0.08em] text-[#285C45] uppercase"
              >
                Your Binary Search Reasoning
              </label>
              <span className="font-mono-code text-xs text-[#55695E]">
                {session.completed
                  ? "Run completed"
                  : `Turn ${session.turnsUsed + 1} of ${session.maxTurns}`}
              </span>
            </div>

            <textarea
              id="reasoning-input"
              rows={4}
              value={learnerInput}
              onChange={(e) => setLearnerInput(e.target.value)}
              disabled={session.completed || submitting}
              placeholder={
                session.completed
                  ? "Run complete. Click 'Start New Run' above to practice again."
                  : "Describe your Binary Search steps: initial boundaries, midpoints, boundary updates, final index, and elements inspected..."
              }
              className="mt-2.5 w-full rounded-lg border border-[#DAD4C5] bg-[#F4F1E8]/60 p-3 text-sm text-[#263C30] placeholder:text-[#7E8F85] focus:border-[#285C45] focus:bg-[#FFFDF7] focus:outline-none disabled:opacity-60"
            />

            {errorMsg && (
              <p role="alert" className="mt-2 text-xs font-medium text-[#8B2E2E]">
                {errorMsg}
              </p>
            )}

            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => callTutorApi("show_solution")}
                disabled={session.completed || submitting}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#DAD4C5] bg-[#FFFDF7] px-3.5 py-2 text-xs font-semibold text-[#263C30] transition-colors hover:bg-[#F4F1E8] disabled:opacity-45"
              >
                <Eye className="h-3.5 w-3.5 text-[#285C45]" />
                Show Solution
              </button>

              <button
                type="submit"
                disabled={session.completed || submitting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#285C45] px-4 py-2 text-xs font-semibold text-[#FFFDF7] transition-colors hover:bg-[#1F4936] disabled:opacity-45"
              >
                <Send className="h-3.5 w-3.5" />
                {submitting ? "Evaluating..." : "Submit Reasoning"}
              </button>
            </div>
          </form>
        </div>

        {/* Right Column: Reasoning DNA Summary + Reasoning Replay */}
        <div className="min-w-0 space-y-4 sm:space-y-5 lg:sticky lg:top-20 lg:col-span-5">
          {summary && <ReasoningDnaPanel summary={summary} />}
          <ReasoningReplay
            key={session.sessionId}
            history={history}
            workedSolution={workedSolution}
          />
        </div>
      </main>
    </div>
  );
}
