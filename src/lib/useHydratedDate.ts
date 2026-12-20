"use client";

import { useEffect, useState } from "react";
import { getTimeGreeting, getTodayKey } from "@/lib/date";

/**
 * Returns a deterministic date/greeting during SSR + initial hydration to avoid
 * React #418 timezone mismatches, then updates immediately on client mount.
 */
export function useHydratedToday(fallbackDate = "2026-12-20") {
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  return {
    hydrated,
    todayKey: hydrated ? getTodayKey() : fallbackDate,
    greeting: hydrated ? getTimeGreeting() : "Welcome",
  };
}
