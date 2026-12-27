"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence } from "framer-motion";
import { AssistantChat } from "@/components/assistant/AssistantChat";
import { AssistantOrb } from "@/components/assistant/AssistantOrb";
import { SettingsWindow } from "@/components/settings/SettingsWindow";

/** The main assistant, one tap away on every page. */
export function AssistantWindow({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  return (
    <AnimatePresence>
      {open && (
        <SettingsWindow title="Assistant" icon={<AssistantOrb size={32} />} onClose={onClose}>
          <AssistantChat
            who="main"
            logClass="min-h-[min(20rem,42dvh)] max-h-[54dvh]"
            onLeave={onClose}
            onWriteToTeam={() => {
              onClose();
              router.push("/support");
            }}
          />
        </SettingsWindow>
      )}
    </AnimatePresence>
  );
}
