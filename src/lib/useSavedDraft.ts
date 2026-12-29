"use client";

import { startTransition, useCallback, useEffect, useRef, useState } from "react";

/**
 * Shows a change at once and saves it shortly after, so ten quick taps become one
 * save. Leaving the page saves whatever is still waiting. If a save fails, the
 * last saved value comes back.
 */
export function useSavedDraft<T>(
  saved: T,
  save: (value: T) => Promise<unknown>,
  delay = 600
): [T, (value: T) => void] {
  const [draft, setDraft] = useState<{ value: T } | null>(null);
  const waiting = useRef<{ value: T } | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  const flush = useCallback(() => {
    window.clearTimeout(timer.current);
    const next = waiting.current;
    if (!next) return;
    waiting.current = null;
    // One at a time, so an older value can never land last.
    queue.current = queue.current
      .then(() => saveRef.current(next.value))
      .catch(() => undefined)
      // Not before the saved value itself is drawn, or the old one would flash up.
      .then(() => startTransition(() => setDraft((now) => (now === next ? null : now))));
  }, []);

  const change = useCallback(
    (value: T) => {
      const next = { value };
      waiting.current = next;
      setDraft(next);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(flush, delay);
    },
    [delay, flush]
  );

  useEffect(() => {
    const onHide = () => {
      if (document.hidden) flush();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      flush();
    };
  }, [flush]);

  return [draft ? draft.value : saved, change];
}
