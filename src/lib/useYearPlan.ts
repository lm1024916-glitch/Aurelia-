"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { createClient } from "@/lib/supabase/client";
import { EMPTY_PLAN, readPlan, visionToJson, type YearPlan } from "@/lib/year";

type Status = "loading" | "ready" | "failed";

/** The plans for some years. Loaded only when a page asks for them. */
export function useYearPlans(years: number[]) {
  const { profile, pushToast } = useAurelia();
  const supabase = useMemo(() => createClient(), []);
  const [plans, setPlans] = useState<Record<number, YearPlan>>({});
  const [status, setStatus] = useState<Status>("loading");
  const [attempt, setAttempt] = useState(0);
  const wanted = years.join(",");

  useEffect(() => {
    let left = false;
    void (async () => {
      const { data, error } = await supabase
        .from("year_plans")
        .select("*")
        .eq("user_id", profile.id)
        .in("year", wanted.split(",").map(Number));
      if (left) return;
      if (error) {
        setStatus("failed");
        return;
      }
      setPlans(Object.fromEntries(data.map((row) => [row.year, readPlan(row)])));
      setStatus("ready");
    })();
    return () => {
      left = true;
    };
  }, [attempt, profile.id, supabase, wanted]);

  const save = useCallback(
    async (year: number, patch: Partial<YearPlan>) => {
      const { vision, ...rest } = patch;
      // Only what changed is sent, so saving one part never undoes another.
      const { error } = await supabase.from("year_plans").upsert(
        {
          ...rest,
          ...(vision ? { vision: visionToJson(vision) } : {}),
          user_id: profile.id,
          year,
        },
        { onConflict: "user_id,year" }
      );
      if (error) {
        pushToast("That could not be saved. Please try again.", "error");
        return false;
      }
      setPlans((now) => ({ ...now, [year]: { ...(now[year] ?? EMPTY_PLAN), ...patch } }));
      return true;
    },
    [profile.id, pushToast, supabase]
  );

  const retry = useCallback(() => {
    setStatus("loading");
    setAttempt((n) => n + 1);
  }, []);

  return { plans, status, save, retry };
}
