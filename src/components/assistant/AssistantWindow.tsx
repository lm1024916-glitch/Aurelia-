"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence } from "framer-motion";
import { AssistantChat } from "@/components/assistant/AssistantChat";
import { loadInfo, useAssistant } from "@/components/assistant/useAssistant";
import { SettingsWindow } from "@/components/settings/SettingsWindow";

/** The assistant, one tap away on every page. */
export function AssistantWindow({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { state, setInfo } = useAssistant();
  const { info } = state;

  useEffect(() => {
    if (!open || info !== undefined) return;
    let gone = false;
    void loadInfo().then((loaded) => !gone && setInfo(loaded));
    return () => {
      gone = true;
    };
  }, [open, info, setInfo]);

  const write = () => {
    onClose();
    router.push("/support");
  };

  return (
    <AnimatePresence>
      {open && (
        <SettingsWindow title={info?.name ?? "Assistant"} onClose={onClose}>
          {info === null ? (
            <div className="pb-2">
              <p className="text-[15px] leading-relaxed text-[var(--text-primary)]">
                The assistant is switched off right now. You can write to our team instead.
              </p>
              <button
                type="button"
                onClick={write}
                className="btn-bloom mt-4 min-h-12 rounded-2xl bg-[var(--accent-primary)] px-6 text-base font-semibold text-[var(--accent-primary-ink)]"
              >
                Write to us
              </button>
            </div>
          ) : (
            <AssistantChat
              logClass="min-h-[min(18rem,40dvh)] max-h-[46dvh]"
              onLeave={onClose}
              onWriteToTeam={write}
            />
          )}
        </SettingsWindow>
      )}
    </AnimatePresence>
  );
}
