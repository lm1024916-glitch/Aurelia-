"use client";

import React from "react";
import { Crown } from "lucide-react";
import { AssistantOrb } from "@/components/assistant/AssistantOrb";
import { useMainAssistant } from "@/components/assistant/useMainAssistant";
import { useAurelia } from "@/components/providers/AureliaProvider";

/** The way to the main assistant, in the top right corner of every page. */
export function AssistantButton({ round = false }: { round?: boolean }) {
  const { isPro } = useAurelia();
  const { show, open } = useMainAssistant();
  return (
    <button
      type="button"
      onClick={show}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-label={isPro ? "Assistant" : "Assistant, part of Pro"}
      title={isPro ? "Ask or tell your assistant" : "Your assistant is part of Pro"}
      className={
        round
          ? "relative flex h-11 w-11 items-center justify-center rounded-full transition active:scale-95"
          : "frost pointer-events-auto flex min-h-12 items-center gap-2.5 rounded-full py-1.5 pl-2 pr-5 text-[15px] font-bold text-[var(--text-primary)] transition hover:-translate-y-0.5 active:scale-[0.97]"
      }
    >
      <AssistantOrb size={round ? 32 : 34} />
      {!round && <span>Assistant</span>}
      {!isPro && (
        <span
          className={`flex items-center justify-center rounded-full bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] ${
            round ? "absolute right-0 top-0 h-5 w-5 ring-2 ring-[var(--bg-surface)]" : "gap-1 px-2 py-0.5 text-xs font-bold"
          }`}
        >
          <Crown className="h-3 w-3" />
          {!round && "Pro"}
        </span>
      )}
    </button>
  );
}
