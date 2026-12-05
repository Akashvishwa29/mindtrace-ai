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

    // Auto-advance pointer selection for fast ergonomic tracing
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
      className="rounded-2xl border border-[#E5E2DA] bg-white p-5 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFECE6] pb-4">
        <div>
          <span className="text-[11px] font-semibold tracking-wider text-violet-700 uppercase">
            Practice Problem · Thinking Canvas
          </span>
          <h2 className="mt-0.5 text-lg font-semibold text-[#141821]">
            Locate target{" "}
            <span className="font-mono-code inline-flex items-center gap-1 rounded-md bg-violet-100 px-2 py-0.5 text-sm font-semibold text-violet-900">
              <Target className="h-3.5 w-3.5" />
              {target}
            </span>{" "}
            using Binary Search
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label="Pointer selector"
            className="inline-flex rounded-lg border border-[#E5E2DA] bg-[#F8F7F4] p-0.5 text-xs"
          >
            {(["low", "mid", "high"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                disabled={disabled}
                onClick={() => setPointerMode(mode)}
                className={`rounded-md px-2.5 py-1 font-mono-code font-medium transition-colors ${
                  pointerMode === mode
                    ? "bg-[#0F141F] text-white"
                    : "text-[#525866] hover:text-[#141821]"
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
            className="inline-flex items-center gap-1 rounded-lg border border-[#E5E2DA] px-2.5 py-1.5 text-xs font-medium text-[#525866] hover:bg-[#F8F7F4] hover:text-[#141821] disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Clear
          </button>
        </div>
      </div>

      {/* Step tabs for learner predictions */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {predictions.map((pred, idx) => (
            <button
              key={pred.step}
              type="button"
              onClick={() => setActiveStepIdx(idx)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                idx === activeStepIdx
                  ? "bg-violet-700 text-white"
                  : "bg-[#F4F2EC] text-[#525866] hover:text-[#141821]"
              }`}
            >
              Iteration {pred.step}
            </button>
          ))}
          {predictions.length < 5 && !disabled && (
            <button
              type="button"
              onClick={addPredictionStep}
              className="inline-flex items-center gap-1 rounded-lg border border-dashed border-[#D6D1C7] px-2.5 py-1 text-xs font-medium text-[#525866] hover:border-violet-400 hover:text-violet-700"
            >
              <Plus className="h-3 w-3" />
              Add Iteration
            </button>
          )}
        </div>
        <p className="text-xs text-[#6B7280]">
          Optional: click cells to predict <span className="font-mono-code">low</span>,{" "}
          <span className="font-mono-code">mid</span>, <span className="font-mono-code">high</span>{" "}
          (no premature hints)
        </p>
      </div>

      {/* Interactive Array Grid */}
      <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-9">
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
              onClick={() => assignPointer(idx)}
              disabled={disabled}
              aria-label={`Index ${idx}, value ${value}`}
              className={`group relative flex flex-col items-center justify-between rounded-xl border p-2.5 text-center transition-all ${
                isMid
                  ? "border-violet-600 bg-violet-50/80 ring-1 ring-violet-500/30"
                  : hasPointer
                  ? "border-[#0F141F] bg-[#F8F7F4]"
                  : "border-[#E5E2DA] bg-white hover:border-violet-300 hover:bg-[#FAF9F6]"
              } disabled:cursor-default`}
            >
              <span className="font-mono-code text-[10px] font-medium text-[#6B7280]">
                idx {idx}
              </span>
              <span className="font-mono-code my-1.5 text-base font-semibold text-[#141821]">
                {value}
              </span>
              <div className="flex min-h-[18px] flex-wrap justify-center gap-1">
                {isLow && (
                  <span className="font-mono-code rounded bg-[#0F141F] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    L
                  </span>
                )}
                {isMid && (
                  <span className="font-mono-code rounded bg-violet-700 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    M
                  </span>
                )}
                {isHigh && (
                  <span className="font-mono-code rounded bg-slate-700 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    H
                  </span>
                )}
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* Live Summary of Learner's Canvas Predictions */}
      <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl bg-[#F8F7F4] px-3 py-2 text-xs text-[#525866]">
        <span className="font-medium text-[#141821]">
          Step {currentStep.step} prediction:
        </span>
        <span className="font-mono-code">
          low={currentStep.low ?? "—"}
        </span>
        <span className="font-mono-code text-violet-700">
          mid={currentStep.mid ?? "—"}
        </span>
        <span className="font-mono-code">
          high={currentStep.high ?? "—"}
        </span>
      </div>
    </section>
  );
}
