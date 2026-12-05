"use client";

import { motion } from "framer-motion";
import { Plus, RotateCcw, Target } from "lucide-react";
import { useState } from "react";
import { PUBLIC_CONCEPT_CARD } from "@/lib/concept-card";
import type { CanvasPrediction } from "@/lib/types";

interface ThinkingCanvasProps {
  predictions: CanvasPrediction[];
  onChange: (next: CanvasPrediction[]) => void;
  disabled?: boolean;
}

type PointerMode = "low" | "mid" | "high";

export function ThinkingCanvas({
  predictions,
  onChange,
  disabled = false,
}: ThinkingCanvasProps) {
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [pointerMode, setPointerMode] = useState<PointerMode>("low");

  const currentStep = predictions[activeStepIdx] ?? {
    step: 1,
    low: null,
    mid: null,
    high: null,
  };

  const assignPointer = (index: number) => {
    if (disabled) return;
    const updated = [...predictions];
    if (updated.length === 0) {
      updated.push({ step: 1, low: null, mid: null, high: null });
    }
    const target = { ...updated[activeStepIdx] };
    target[pointerMode] = target[pointerMode] === index ? null : index;
    updated[activeStepIdx] = target;
    onChange(updated);

    if (target[pointerMode] !== null) {
      if (pointerMode === "low") setPointerMode("mid");
      else if (pointerMode === "mid") setPointerMode("high");
    }
  };

  const addPredictionStep = () => {
    if (disabled || predictions.length >= 5) return;
    const nextStepNum = predictions.length + 1;
    const next = [
      ...predictions,
      { step: nextStepNum, low: null, mid: null, high: null },
    ];
    onChange(next);
    setActiveStepIdx(next.length - 1);
    setPointerMode("low");
  };

  const clearCanvas = () => {
    if (disabled) return;
    onChange([{ step: 1, low: null, mid: null, high: null }]);
    setActiveStepIdx(0);
    setPointerMode("low");
  };

  const array = PUBLIC_CONCEPT_CARD.practiceProblem.array;
  const target = PUBLIC_CONCEPT_CARD.practiceProblem.target;

  return (
    <section
      aria-label="Practice Problem and Thinking Canvas"
      className="rounded-xl border border-[#DAD4C5] bg-[#FFFDF7] p-5 shadow-[0_1px_2px_rgba(38,60,48,0.05)] sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E7E1D3] pb-4">
        <div>
          <span className="text-[11px] font-semibold tracking-[0.08em] text-[#285C45] uppercase">
            Practice Problem · Thinking Canvas
          </span>
          <h2 className="font-editorial mt-1 text-2xl leading-tight text-[#263C30]">
            Locate target{" "}
            <span className="font-mono-code inline-flex items-center gap-1 rounded-md border border-[#D8B45E] bg-[#EAC36E]/35 px-2 py-0.5 text-sm font-semibold text-[#263C30]">
              <Target className="h-3.5 w-3.5 text-[#285C45]" />
              {target}
            </span>{" "}
            using Binary Search
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label="Pointer selector"
            className="inline-flex rounded-lg border border-[#DAD4C5] bg-[#F4F1E8] p-0.5 text-xs"
          >
            {(["low", "mid", "high"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                disabled={disabled}
                onClick={() => setPointerMode(mode)}
                className={`rounded-md px-2.5 py-1 font-mono-code font-medium transition-colors ${
                  pointerMode === mode
                    ? "bg-[#285C45] text-[#FFFDF7]"
                    : "text-[#55695E] hover:text-[#263C30]"
                } disabled:opacity-50`}
              >
                {mode}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={clearCanvas}
            disabled={disabled}
            title="Reset canvas predictions"
            className="inline-flex items-center gap-1 rounded-lg border border-[#DAD4C5] bg-[#FFFDF7] px-2.5 py-1.5 text-xs font-medium text-[#55695E] transition-colors hover:bg-[#F4F1E8] hover:text-[#263C30] disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Clear
          </button>
        </div>
      </div>

      {/* Step tabs for learner predictions */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {predictions.map((pred, idx) => (
            <button
              key={pred.step}
              type="button"
              onClick={() => setActiveStepIdx(idx)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                idx === activeStepIdx
                  ? "bg-[#285C45] text-[#FFFDF7]"
                  : "border border-[#E5DFD0] bg-[#F4F1E8] text-[#55695E] hover:text-[#263C30]"
              }`}
            >
              Iteration {pred.step}
            </button>
          ))}
          {predictions.length < 5 && !disabled && (
            <button
              type="button"
              onClick={addPredictionStep}
              className="inline-flex items-center gap-1 rounded-md border border-dashed border-[#C7C0AE] px-2.5 py-1 text-xs font-medium text-[#55695E] transition-colors hover:border-[#285C45] hover:text-[#285C45]"
            >
              <Plus className="h-3 w-3" />
              Add Iteration
            </button>
          )}
        </div>
        <p className="text-xs text-[#55695E]">
          Optional: click cells to predict <span className="font-mono-code">low</span>,{" "}
          <span className="font-mono-code">mid</span>, <span className="font-mono-code">high</span>{" "}
          (no premature hints)
        </p>
      </div>

      {/* Interactive Array Grid */}
      <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-9">
        {array.map((value, idx) => {
          const isLow = currentStep.low === idx;
          const isMid = currentStep.mid === idx;
          const isHigh = currentStep.high === idx;
          const hasPointer = isLow || isMid || isHigh;

          return (
            <motion.button
              key={idx}
              type="button"
              whileTap={disabled ? undefined : { scale: 0.97 }}
              whileHover={disabled ? undefined : { y: -1 }}
              transition={{ duration: 0.14 }}
              onClick={() => assignPointer(idx)}
              disabled={disabled}
              aria-label={`Index ${idx}, value ${value}`}
              className={`group relative flex flex-col items-center justify-between rounded-lg border p-2.5 text-center transition-colors ${
                isMid
                  ? "border-[#285C45] bg-[#E2EADC] ring-1 ring-[#285C45]/25"
                  : hasPointer
                  ? "border-[#263C30] bg-[#F4F1E8]"
                  : "border-[#DAD4C5] bg-[#FFFDF7] hover:border-[#285C45]/60 hover:bg-[#F4F1E8]/60"
              } disabled:cursor-default`}
            >
              <span className="font-mono-code text-[10px] font-medium text-[#55695E]">
                idx {idx}
              </span>
              <span className="font-mono-code my-1.5 text-base font-semibold text-[#263C30]">
                {value}
              </span>
              <div className="flex min-h-[18px] flex-wrap justify-center gap-1">
                {isLow && (
                  <span className="font-mono-code rounded bg-[#263C30] px-1.5 py-0.5 text-[10px] font-semibold text-[#FFFDF7]">
                    L
                  </span>
                )}
                {isMid && (
                  <span className="font-mono-code rounded bg-[#285C45] px-1.5 py-0.5 text-[10px] font-semibold text-[#FFFDF7]">
                    M
                  </span>
                )}
                {isHigh && (
                  <span className="font-mono-code rounded bg-[#EAC36E] px-1.5 py-0.5 text-[10px] font-semibold text-[#263C30]">
                    H
                  </span>
                )}
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* Live Summary of Learner's Canvas Predictions */}
      <div className="mt-3.5 flex flex-wrap items-center gap-3 rounded-lg border border-[#E7E1D3] bg-[#F4F1E8] px-3.5 py-2 text-xs text-[#55695E]">
        <span className="font-semibold text-[#263C30]">
          Step {currentStep.step} prediction:
        </span>
        <span className="font-mono-code">
          low={currentStep.low ?? "—"}
        </span>
        <span className="font-mono-code font-semibold text-[#285C45]">
          mid={currentStep.mid ?? "—"}
        </span>
        <span className="font-mono-code">
          high={currentStep.high ?? "—"}
        </span>
      </div>
    </section>
  );
}
