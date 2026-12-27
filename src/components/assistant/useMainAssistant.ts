"use client";

import { useCallback, useSyncExternalStore } from "react";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { useWellbeing } from "@/components/wellbeing/WellbeingProvider";

let open = false;
const listeners = new Set<() => void>();
const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};
export function setMainAssistant(next: boolean) {
  open = next;
  listeners.forEach((tell) => tell());
}

/** Opens the main assistant from anywhere. Without Pro it shows what Pro offers. */
export function useMainAssistant() {
  const { isPro } = useAurelia();
  const { openPaywall } = useWellbeing();
  const wanted = useSyncExternalStore(subscribe, () => open, () => false);
  const show = useCallback(() => {
    if (isPro) setMainAssistant(true);
    else openPaywall("assistant");
  }, [isPro, openPaywall]);
  const hide = useCallback(() => setMainAssistant(false), []);
  return { open: wanted && isPro, show, hide };
}
