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
      ? "bg-emerald-50 text-emerald-800 border-emerald-200"
      : summary.label === "Developing"
      ? "bg-violet-50 text-violet-800 border-violet-200"
      : "bg-amber-50 text-amber-800 border-amber-200";

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      aria-label="Understanding Summary and Reasoning DNA"
      className="rounded-2xl border border-[#E5E2DA] bg-white p-5 shadow-xs"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EFECE6] pb-4">
        <div>
          <span className="text-[11px] font-semibold tracking-wider text-violet-700 uppercase">
            Understanding Summary · Reasoning DNA
          </span>
          <h3 className="font-editorial mt-1 text-2xl text-[#141821]">
            Run Assessment
          </h3>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${badgeStyle}`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          {summary.label}
        </span>
      </div>

      <p className="mt-3 text-sm leading-relaxed text-[#374151]">
        {summary.explanation}
      </p>

      {/* Reasoning DNA Evidence Map */}
      <div className="mt-4">
        <h4 className="text-xs font-semibold tracking-wider text-[#525866] uppercase">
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
                ? "text-emerald-700 bg-emerald-50 border-emerald-200"
                : item.status === "incorrect"
                ? "text-rose-700 bg-rose-50 border-rose-200"
                : "text-slate-600 bg-slate-50 border-slate-200";

            return (
              <div
                key={item.id}
                className="flex items-start gap-2.5 rounded-xl border border-[#EFECE6] bg-[#FAF9F6] p-2.5"
              >
                <span
                  className={`mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium capitalize ${statusColor}`}
                >
                  <Icon className="h-3 w-3" />
                  {item.status}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#141821]">{item.label}</p>
                  <p className="mt-0.5 text-xs text-[#525866]">{item.evidence}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Single Personalized Next Step */}
      <div className="mt-4 rounded-xl border border-violet-200 bg-violet-50/60 p-3.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-violet-900">
          <ArrowRight className="h-3.5 w-3.5" />
          Recommended Next Step
        </div>
        <p className="mt-1 text-xs leading-relaxed text-violet-950">
          {summary.nextStep}
        </p>
      </div>
    </motion.section>
  );
}
