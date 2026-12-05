"use client";

import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, CircleDashed, Sparkles, XCircle } from "lucide-react";
import type { UnderstandingSummary } from "@/lib/types";

interface ReasoningDnaPanelProps {
  summary: UnderstandingSummary;
}

export function ReasoningDnaPanel({ summary }: ReasoningDnaPanelProps) {
  const badgeStyle =
    summary.label === "Demonstrated Understanding"
      ? "bg-[#E2EADC] text-[#263C30] border-[#B8CCA9]"
      : summary.label === "Developing"
      ? "bg-[#EAC36E]/30 text-[#263C30] border-[#D8B45E]"
      : "bg-[#F4F1E8] text-[#263C30] border-[#DAD4C5]";

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      aria-label="Understanding Summary and Reasoning DNA"
      className="rounded-xl border border-[#DAD4C5] bg-[#FFFDF7] p-5 shadow-[0_1px_2px_rgba(38,60,48,0.05)] sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E7E1D3] pb-4">
        <div>
          <span className="text-[11px] font-semibold tracking-[0.08em] text-[#285C45] uppercase">
            Understanding Summary · Reasoning DNA
          </span>
          <h3 className="font-editorial mt-1 text-2xl leading-tight text-[#263C30]">
            Run Assessment
          </h3>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold ${badgeStyle}`}
        >
          <Sparkles className="h-3.5 w-3.5 text-[#285C45]" />
          {summary.label}
        </span>
      </div>

      <p className="mt-3.5 text-sm leading-relaxed text-[#263C30]">
        {summary.explanation}
      </p>

      {/* Before vs After Understanding (Actual Conversation Evidence) */}
      {summary.beforeAfter && (
        <div className="mt-4">
          <h4 className="text-[11px] font-semibold tracking-[0.08em] text-[#55695E] uppercase">
            Before vs After Understanding
          </h4>
          <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
            <div className="rounded-lg border border-[#DAD4C5] bg-[#F4F1E8]/80 p-3">
              <span className="font-mono-code text-[10px] font-semibold text-[#55695E] uppercase">
                {summary.beforeAfter.beforeHeading}
              </span>
              <p className="mt-1 line-clamp-3 text-xs italic text-[#263C30]">
                &ldquo;{summary.beforeAfter.beforeQuote}&rdquo;
              </p>
              <p className="mt-1.5 text-[11px] text-[#55695E]">
                {summary.beforeAfter.beforeNote}
              </p>
            </div>
            <div className="rounded-lg border border-[#B8CCA9] bg-[#E2EADC]/55 p-3">
              <span className="font-mono-code text-[10px] font-semibold text-[#285C45] uppercase">
                {summary.beforeAfter.afterHeading}
              </span>
              <p className="mt-1 line-clamp-3 text-xs italic text-[#263C30]">
                &ldquo;{summary.beforeAfter.afterQuote}&rdquo;
              </p>
              <p className="mt-1.5 text-[11px] text-[#263C30]">
                {summary.beforeAfter.afterNote}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Reasoning DNA Evidence Map */}
      <div className="mt-4">
        <h4 className="text-[11px] font-semibold tracking-[0.08em] text-[#55695E] uppercase">
          Reasoning DNA Evidence Map
        </h4>
        <div className="mt-2.5 space-y-2">
          {summary.reasoningDna.map((item) => {
            const Icon =
              item.status === "demonstrated"
                ? CheckCircle2
                : item.status === "incorrect"
                ? XCircle
                : CircleDashed;
            const statusColor =
              item.status === "demonstrated"
                ? "text-[#285C45] bg-[#E2EADC] border-[#B8CCA9]"
                : item.status === "incorrect"
                ? "text-[#8B2E2E] bg-[#F7E8E8] border-[#E0BABA]"
                : "text-[#55695E] bg-[#F4F1E8] border-[#DAD4C5]";

            return (
              <div
                key={item.id}
                className="flex items-start gap-2.5 rounded-lg border border-[#E7E1D3] bg-[#F4F1E8]/55 p-2.5"
              >
                <span
                  className={`mt-0.5 inline-flex shrink-0 items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-medium capitalize ${statusColor}`}
                >
                  <Icon className="h-3 w-3" />
                  {item.status}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#263C30]">{item.label}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#55695E]">{item.evidence}</p>
                  {item.learnerQuote && (
                    <blockquote className="mt-1.5 border-l-2 border-[#285C45] pl-2 text-[11px] italic text-[#263C30]">
                      &ldquo;{item.learnerQuote}&rdquo;
                    </blockquote>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Single Personalized Next Step */}
      <div className="mt-4 rounded-lg border border-[#B8CCA9] bg-[#E2EADC]/70 p-3.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#263C30]">
          <ArrowRight className="h-3.5 w-3.5 text-[#285C45]" />
          Recommended Next Step
        </div>
        <p className="mt-1 text-xs leading-relaxed text-[#263C30]">
          {summary.nextStep}
        </p>
      </div>
    </motion.section>
  );
}
