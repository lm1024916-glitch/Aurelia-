"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { ageToday } from "@/lib/contact";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/types/database";

type Row = Database["public"]["Tables"]["profile_details"]["Row"];

export interface ProfileDetails {
  age: number;
  /** Null means the login email. */
  email: string | null;
  phone: string | null;
  address: string | null;
  email_updates: boolean;
}

const read = (row: Row): ProfileDetails => ({
  age: ageToday(row.age, row.age_on),
  email: row.email,
  phone: row.phone,
  address: row.address,
  email_updates: row.email_updates,
});

/** Age and contact details. Only Settings loads them. */
export function useProfileDetails() {
  const { profile } = useAurelia();
  const supabase = useMemo(() => createClient(), []);
  const [details, setDetails] = useState<ProfileDetails | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let left = false;
    void (async () => {
      const { data, error } = await supabase
        .from("profile_details")
        .select("*")
        .eq("user_id", profile.id)
        .maybeSingle();
      if (left) return;
      if (error) {
        setStatus("failed");
        return;
      }
      setDetails(data && read(data));
      setStatus("ready");
    })();
    return () => {
      left = true;
    };
  }, [attempt, profile.id, supabase]);

  const retry = useCallback(() => {
    setStatus("loading");
    setAttempt((n) => n + 1);
  }, []);

  const save = async (next: ProfileDetails) => {
    const table = supabase.from("profile_details");
    const { data, error } = await (details
      ? table.update(next).eq("user_id", profile.id)
      : table.insert({ ...next, user_id: profile.id })
    )
      .select("*")
      .single();
    // Another device saved them first: load those, so nothing is lost unseen.
    if (error?.code === "23505") retry();
    if (error) return false;
    setDetails(read(data));
    return true;
  };

  return { details, status, save, retry };
}

export type ProfileDetailsState = ReturnType<typeof useProfileDetails>;
