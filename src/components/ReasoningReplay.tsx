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
      className="rounded-xl border border-[#DAD4C5] bg-[#FFFDF7] p-5 shadow-[0_1px_2px_rgba(38,60,48,0.05)] sm:p-6"
    >
      <div className="flex items-center justify-between border-b border-[#E7E1D3] pb-3.5">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-[#285C45]" />
          <h3 className="font-editorial text-xl leading-none text-[#263C30]">
            Reasoning Replay
          </h3>
        </div>
        <span className="text-xs font-medium text-[#55695E]">
          {history.length} {history.length === 1 ? "turn" : "turns"} recorded
        </span>
      </div>

      {/* Learner Attempt Timeline */}
      {history.length === 0 ? (
        <p className="mt-3.5 text-xs leading-relaxed text-[#55695E]">
          Your reasoning timeline will appear here as you submit attempts.
        </p>
      ) : (
        <ol className="mt-3.5 space-y-2.5">
          {history.map((item) => (
            <motion.li
              key={item.turnNumber}
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.2 }}
              className="rounded-lg border border-[#E7E1D3] bg-[#F4F1E8]/60 p-3 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-code font-semibold text-[#263C30]">
                  Turn {item.turnNumber} · {item.tutorAction.replace("_", " ")}
                </span>
                <span className="rounded border border-[#DAD4C5] bg-[#FFFDF7] px-1.5 py-0.5 text-[10px] font-medium text-[#55695E]">
                  {item.assessment}
                </span>
              </div>
              {item.learnerInput && (
                <p className="mt-1.5 line-clamp-2 text-[#55695E]">
                  <span className="font-semibold text-[#263C30]">You:</span>{" "}
                  {item.learnerInput}
                </p>
              )}
              <p className="mt-1 leading-relaxed text-[#263C30]">
                <span className="font-semibold text-[#285C45]">Mentor:</span>{" "}
                {item.tutorMessage}
              </p>
            </motion.li>
          ))}
        </ol>
      )}

      {/* Official Worked Solution Animated Trace (Locked until authorized) */}
      <div className="mt-4 border-t border-[#E7E1D3] pt-4">
        {!workedSolution ? (
          <div className="flex items-center gap-2.5 rounded-lg border border-dashed border-[#C7C0AE] bg-[#F4F1E8]/70 p-3 text-xs text-[#55695E]">
            <Lock className="h-4 w-4 shrink-0 text-[#285C45]" />
            <span>
              Official animated Binary Search trace unlocks only after you solve the
              problem or authorize Show Solution.
            </span>
          </div>
        ) : (
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#285C45]">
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
                  className="inline-flex items-center gap-1 rounded-md border border-[#DAD4C5] bg-[#FFFDF7] px-2 py-1 text-[11px] font-medium text-[#263C30] transition-colors hover:bg-[#E2EADC]"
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
                  className="rounded-md border border-[#DAD4C5] bg-[#FFFDF7] p-1 text-[#55695E] hover:bg-[#F4F1E8] disabled:opacity-40"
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
                  className="rounded-md border border-[#DAD4C5] bg-[#FFFDF7] p-1 text-[#55695E] hover:bg-[#F4F1E8] disabled:opacity-40"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {activeSolutionStep && (
              <div className="mt-3">
                <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5 md:grid-cols-9">
                  {array.map((val, idx) => {
                    const inRange =
                      idx >= activeSolutionStep.low && idx <= activeSolutionStep.high;
                    const isMid = idx === activeSolutionStep.mid;
                    return (
                      <div
                        key={idx}
                        className={`flex flex-col items-center rounded-md border py-1.5 text-center transition-all ${
                          isMid
                            ? "border-[#285C45] bg-[#E2EADC] font-semibold text-[#263C30]"
                            : inRange
                            ? "border-[#DAD4C5] bg-[#FFFDF7] text-[#263C30]"
                            : "border-transparent bg-[#F4F1E8] text-[#8E9B93] opacity-55"
                        }`}
                      >
                        <span className="font-mono-code text-[9px]">{idx}</span>
                        <span className="font-mono-code text-xs">{val}</span>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-2.5 rounded-lg border border-[#285C45] bg-[#263C30] p-3 text-xs text-[#F4F1E8]">
                  <div className="font-mono-code flex flex-wrap gap-3 text-[11px] text-[#EAC36E]">
                    <span>low={activeSolutionStep.low}</span>
                    <span>high={activeSolutionStep.high}</span>
                    <span>mid={activeSolutionStep.mid}</span>
                    <span>array[mid]={activeSolutionStep.arrayMid}</span>
                  </div>
                  <p className="mt-1 leading-relaxed text-[#FFFDF7]">
                    {activeSolutionStep.decision}
                  </p>
                </div>
                <p className="mt-2 font-mono-code text-[11px] text-[#55695E]">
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
