"use client";

import React, { useEffect, useState } from "react";

const RETRY_MS = 2500;

/**
 * A window whose code is fetched only when it is first needed, or quietly once
 * the app has settled. It stays mounted after that, so it can close gracefully.
 * While someone waits for it, a small note says so, and a failed download is
 * tried again by itself.
 */
export function onDemand<P extends object>(load: () => Promise<React.ComponentType<P>>) {
  let ready: Promise<React.ComponentType<P>> | undefined;
  const get = () =>
    (ready ??= load().catch((error) => {
      // Offline for a moment? Try again the next time it is needed.
      ready = undefined;
      throw error;
    }));

  return function OnDemand({ when, ...props }: { when: boolean } & P) {
    const [Window, setWindow] = useState<React.ComponentType<P> | null>(null);
    const [wanted, setWanted] = useState(when);
    const [note, setNote] = useState("");
    if (when && !wanted) setWanted(true);

    useEffect(() => {
      if (Window || !when) return;
      let gone = false;
      let retry: ReturnType<typeof setTimeout> | undefined;
      // Most of the time it is there at once, and a note would only flicker.
      const slow = setTimeout(() => setNote((now) => now || "Opening..."), 400);
      const fetchIt = () =>
        get().then(
          (made) => {
            if (gone) return;
            clearTimeout(slow);
            setNote("");
            setWindow(() => made);
          },
          () => {
            if (gone) return;
            setNote("Can't open this yet. Check your internet connection. Trying again...");
            retry = setTimeout(fetchIt, RETRY_MS);
          }
        );
      fetchIt();
      return () => {
        gone = true;
        clearTimeout(slow);
        clearTimeout(retry);
        setNote("");
      };
    }, [Window, when]);
    useEffect(() => {
      const timer = setTimeout(() => get().catch(() => {}), 6000);
      return () => clearTimeout(timer);
    }, []);

    if (Window && wanted) return <Window {...(props as unknown as P)} />;
    return note ? (
      <div className="pointer-events-none fixed inset-x-0 bottom-28 z-[70] flex justify-center px-6 md:bottom-10">
        <p
          role="status"
          className="max-w-sm rounded-[26px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-3 text-center text-sm font-semibold text-[var(--text-primary)] shadow-lg"
        >
          {note}
        </p>
      </div>
    ) : null;
  };
}
