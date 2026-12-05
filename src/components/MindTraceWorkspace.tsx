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
    <div className="min-h-screen bg-[#F8F7F4] text-[#141821]">
      {/* Top Workspace Bar */}
      <header className="sticky top-0 z-20 border-b border-[#E5E2DA] bg-[#FAF9F6]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F141F] text-white">
              <Sparkles className="h-4 w-4 text-violet-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-editorial text-xl leading-none tracking-tight text-[#141821]">
                  MindTrace AI
                </h1>
                <span className="rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-violet-800 uppercase">
                  Teach, Don&apos;t Tell
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#525866]">
                Socratic Binary Search Companion
              </p>
            </div>
          </div>

          {/* Live Application-Enforced Counters */}
          <div className="flex flex-wrap items-center gap-2">
            <div
              aria-label="Session counters"
              className="flex items-center gap-1.5 rounded-xl border border-[#E5E2DA] bg-white px-3 py-1.5 text-xs"
            >
              <span className="font-mono-code font-semibold text-[#141821]">
                Turns {session.turnsUsed}/{session.maxTurns}
              </span>
              <span className="text-[#D6D1C7]">|</span>
              <span className="font-mono-code font-medium text-violet-800">
                Hints {session.hintsUsed}/{session.maxHintsAllowed}
              </span>
              <span className="text-[#D6D1C7]">|</span>
              <span className="font-mono-code font-medium text-[#525866]">
                Clarify {session.clarificationsUsed}/{session.maxClarifications}
              </span>
            </div>

            {/* Language Selector */}
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E2DA] bg-white px-2.5 py-1.5 text-xs text-[#525866]">
              <Languages className="h-3.5 w-3.5 text-violet-700" />
              <select
                aria-label="Tutor language"
                value={language}
                onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                className="bg-transparent font-medium text-[#141821] focus:outline-none"
              >
                <option value="en">English</option>
                <option value="hi">हिन्दी</option>
                <option value="hinglish">Hinglish</option>
              </select>
            </label>

            <button
              type="button"
              onClick={() => setShowConceptCard((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E2DA] bg-white px-3 py-1.5 text-xs font-medium text-[#141821] hover:bg-[#F4F2EC]"
            >
              <BookOpen className="h-3.5 w-3.5 text-violet-700" />
              Concept Card
            </button>

            <button
              type="button"
              onClick={() => callTutorApi("reset")}
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F141F] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E2638] disabled:opacity-50"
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
            className="overflow-hidden border-b border-[#E5E2DA] bg-white"
          >
            <div className="mx-auto grid max-w-7xl gap-6 px-4 py-5 sm:px-6 md:grid-cols-3">
              <div>
                <h2 className="text-xs font-semibold tracking-wider text-violet-700 uppercase">
                  Learning Objective
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#374151]">
                  {PUBLIC_CONCEPT_CARD.learningObjective}
                </p>
              </div>
              <div>
                <h2 className="text-xs font-semibold tracking-wider text-violet-700 uppercase">
                  How Binary Search Works
                </h2>
                <ul className="mt-1.5 space-y-1 text-xs text-[#374151]">
                  {PUBLIC_CONCEPT_CARD.howItWorks.map((line, i) => (
                    <li key={i} className="font-mono-code text-[11px]">
                      {line}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h2 className="text-xs font-semibold tracking-wider text-violet-700 uppercase">
                  Expected In Your Explanation
                </h2>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-[#374151]">
                  {PUBLIC_CONCEPT_CARD.practiceProblem.expectedPoints.map((pt, i) => (
                    <li key={i}>{pt}</li>
                  ))}
                </ul>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Two-Column Educational Workspace */}
      <main className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12">
        {/* Left Column: Thinking Canvas + Socratic Guidance + Reasoning Input */}
        <div className="space-y-5 lg:col-span-7">
          <ThinkingCanvas
            predictions={canvasPredictions}
            onChange={setCanvasPredictions}
            disabled={session.completed || submitting}
          />

          {/* Latest Socratic Tutor & Misconception Engine Feedback */}
          <section
            aria-label="Tutor Guidance and Misconception Engine"
            className="rounded-2xl border border-[#E5E2DA] bg-white p-5 shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFECE6] pb-3">
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-violet-700" />
                <h2 className="text-sm font-semibold text-[#141821]">
                  Socratic Tutor &amp; Misconception Engine
                </h2>
              </div>
              {latestTurn && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                    latestTurn.aiMode === "gemini"
                      ? "bg-violet-50 text-violet-800 border border-violet-200"
                      : latestTurn.aiMode === "fallback"
                      ? "bg-amber-50 text-amber-800 border border-amber-200"
                      : "bg-slate-100 text-slate-700 border border-slate-200"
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
              <div className="mt-3 rounded-xl bg-[#FAF9F6] p-4 text-sm text-[#525866]">
                Explain how Binary Search finds{" "}
                <span className="font-mono-code font-semibold text-[#141821]">31</span>{" "}
                in{" "}
                <span className="font-mono-code text-xs text-[#141821]">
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
                className="mt-3 space-y-3"
              >
                <div className="rounded-xl bg-[#0F141F] p-4 text-sm leading-relaxed text-slate-100">
                  {latestTurn.tutorMessage}
                </div>

                {latestTurn.misconceptions.length > 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Detected Misconception / Gap
                    </div>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-amber-950">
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
                        className="rounded-lg border border-[#E5E2DA] bg-[#FAF9F6] px-2.5 py-1 text-[11px] text-[#525866]"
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
            className="rounded-2xl border border-[#E5E2DA] bg-white p-5 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <label
                htmlFor="reasoning-input"
                className="text-xs font-semibold tracking-wider text-[#525866] uppercase"
              >
                Your Binary Search Reasoning
              </label>
              <span className="font-mono-code text-xs text-[#6B7280]">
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
              className="mt-2 w-full rounded-xl border border-[#E5E2DA] bg-[#FAF9F6] p-3 text-sm text-[#141821] placeholder:text-[#9CA3AF] focus:border-violet-600 focus:bg-white focus:outline-none disabled:opacity-60"
            />

            {errorMsg && (
              <p role="alert" className="mt-2 text-xs font-medium text-rose-700">
                {errorMsg}
              </p>
            )}

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => callTutorApi("show_solution")}
                disabled={session.completed || submitting}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E2DA] bg-white px-3.5 py-2 text-xs font-semibold text-[#141821] hover:bg-[#F4F2EC] disabled:opacity-45"
              >
                <Eye className="h-3.5 w-3.5 text-violet-700" />
                Show Solution
              </button>

              <button
                type="submit"
                disabled={session.completed || submitting}
                className="inline-flex items-center gap-1.5 rounded-xl bg-violet-700 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-violet-800 disabled:opacity-45"
              >
                <Send className="h-3.5 w-3.5" />
                {submitting ? "Evaluating..." : "Submit Reasoning"}
              </button>
            </div>
          </form>
        </div>

        {/* Right Column: Reasoning DNA Summary + Reasoning Replay */}
        <div className="space-y-5 lg:col-span-5">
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
