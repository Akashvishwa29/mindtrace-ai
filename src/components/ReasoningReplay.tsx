"use client";

import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Lock, Pause, Play, History } from "lucide-react";
import { useEffect, useState } from "react";
import { PUBLIC_CONCEPT_CARD } from "@/lib/concept-card";
import type { TurnRecord, WorkedSolution } from "@/lib/types";

interface ReasoningReplayProps {
  history: TurnRecord[];
  workedSolution: WorkedSolution | null;
}

export function ReasoningReplay({
  history,
  workedSolution,
}: ReasoningReplayProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const array = PUBLIC_CONCEPT_CARD.practiceProblem.array;

  useEffect(() => {
    if (!isPlaying || !workedSolution) return;
    const timer = setInterval(() => {
      setStepIndex((prev) => {
        if (prev >= workedSolution.steps.length - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 1500);
    return () => clearInterval(timer);
  }, [isPlaying, workedSolution]);

  const activeSolutionStep =
    workedSolution?.steps[Math.min(stepIndex, (workedSolution?.steps.length ?? 1) - 1)] ??
    null;

  return (
    <section
      aria-label="Reasoning Replay"
      className="rounded-2xl border border-[#E5E2DA] bg-white p-5 shadow-xs"
    >
      <div className="flex items-center justify-between border-b border-[#EFECE6] pb-3">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-violet-700" />
          <h3 className="text-sm font-semibold text-[#141821]">
            Reasoning Replay
          </h3>
        </div>
        <span className="text-xs text-[#6B7280]">
          {history.length} {history.length === 1 ? "turn" : "turns"} recorded
        </span>
      </div>

      {/* Learner Attempt Timeline */}
      {history.length === 0 ? (
        <p className="mt-3 text-xs text-[#6B7280]">
          Your reasoning timeline will appear here as you submit attempts.
        </p>
      ) : (
        <ol className="mt-3 space-y-2.5">
          {history.map((item) => (
            <motion.li
              key={item.turnNumber}
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              className="rounded-xl border border-[#EFECE6] bg-[#FAF9F6] p-3 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-code font-semibold text-[#141821]">
                  Turn {item.turnNumber} · {item.tutorAction.replace("_", " ")}
                </span>
                <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-[#525866] border border-[#E5E2DA]">
                  {item.assessment}
                </span>
              </div>
              {item.learnerInput && (
                <p className="mt-1.5 line-clamp-2 text-[#525866]">
                  <span className="font-medium text-[#141821]">You:</span>{" "}
                  {item.learnerInput}
                </p>
              )}
              <p className="mt-1 text-[#374151]">
                <span className="font-medium text-violet-800">Tutor:</span>{" "}
                {item.tutorMessage}
              </p>
            </motion.li>
          ))}
        </ol>
      )}

      {/* Official Worked Solution Animated Trace (Locked until authorized) */}
      <div className="mt-4 border-t border-[#EFECE6] pt-4">
        {!workedSolution ? (
          <div className="flex items-center gap-2 rounded-xl border border-dashed border-[#D6D1C7] bg-[#FAF9F6] p-3 text-xs text-[#6B7280]">
            <Lock className="h-4 w-4 shrink-0 text-[#6B7280]" />
            <span>
              Official animated Binary Search trace unlocks only after you solve the
              problem or authorize Show Solution.
            </span>
          </div>
        ) : (
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-800">
                <Play className="h-3.5 w-3.5" />
                Official Worked Trace (Step {stepIndex + 1}/{workedSolution.steps.length})
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    if (!isPlaying && stepIndex >= workedSolution.steps.length - 1) {
                      setStepIndex(0);
                    }
                    setIsPlaying((p) => !p);
                  }}
                  aria-label={isPlaying ? "Pause animation" : "Play animation"}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E5E2DA] px-2 py-1 text-[11px] font-medium text-[#141821] hover:bg-[#F8F7F4]"
                >
                  {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                  {isPlaying ? "Pause" : "Animate"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setStepIndex((s) => Math.max(0, s - 1));
                  }}
                  disabled={stepIndex === 0}
                  aria-label="Previous solution step"
                  className="rounded-lg border border-[#E5E2DA] p-1 text-[#525866] hover:bg-[#F8F7F4] disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setStepIndex((s) =>
                      Math.min(workedSolution.steps.length - 1, s + 1)
                    );
                  }}
                  disabled={stepIndex >= workedSolution.steps.length - 1}
                  aria-label="Next solution step"
                  className="rounded-lg border border-[#E5E2DA] p-1 text-[#525866] hover:bg-[#F8F7F4] disabled:opacity-40"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {activeSolutionStep && (
              <div className="mt-3">
                <div className="grid grid-cols-9 gap-1">
                  {array.map((val, idx) => {
                    const inRange =
                      idx >= activeSolutionStep.low && idx <= activeSolutionStep.high;
                    const isMid = idx === activeSolutionStep.mid;
                    return (
                      <div
                        key={idx}
                        className={`flex flex-col items-center rounded-lg border py-1.5 text-center transition-all ${
                          isMid
                            ? "border-violet-600 bg-violet-100 text-violet-950 font-semibold"
                            : inRange
                            ? "border-[#0F141F]/30 bg-white text-[#141821]"
                            : "border-transparent bg-[#F4F2EC] text-[#9CA3AF] opacity-50"
                        }`}
                      >
                        <span className="font-mono-code text-[9px]">{idx}</span>
                        <span className="font-mono-code text-xs">{val}</span>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-2.5 rounded-xl bg-[#0F141F] p-3 text-xs text-slate-100">
                  <div className="font-mono-code flex flex-wrap gap-3 text-[11px] text-violet-300">
                    <span>low={activeSolutionStep.low}</span>
                    <span>high={activeSolutionStep.high}</span>
                    <span>mid={activeSolutionStep.mid}</span>
                    <span>array[mid]={activeSolutionStep.arrayMid}</span>
                  </div>
                  <p className="mt-1 text-slate-200">{activeSolutionStep.decision}</p>
                </div>
                <p className="mt-2 font-mono-code text-[11px] text-[#525866]">
                  Mid sequence: {workedSolution.midSequence.join(" → ")} · Final index:{" "}
                  {workedSolution.finalIndex} · Inspected: {workedSolution.inspectedCount}
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
