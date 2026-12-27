"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { X } from "lucide-react";

const STOPS =
  "button:not(:disabled), a[href], input:not(:disabled):not([type=file]), textarea";

/** One setting in its own window: a sheet on a phone, a card on a computer. */
export function SettingsWindow({
  title,
  icon,
  locked = false,
  onClose,
  children,
}: {
  title: string;
  icon?: React.ReactNode;
  /** Something is running that must finish before the window can close. */
  locked?: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const titleId = useId();
  const box = useRef<HTMLDivElement>(null);
  const [away] = useState(() =>
    matchMedia("(prefers-reduced-motion: reduce)").matches
      ? { opacity: 0 }
      : matchMedia("(max-width: 639px)").matches
        ? { y: "100%" }
        : { opacity: 0, y: 16, scale: 0.97 }
  );

  // The keyboard moves into the window, and back to the same row afterwards.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    // A window for writing starts in its text box, except where that opens a keyboard.
    const start = matchMedia("(pointer: fine)").matches
      ? box.current?.querySelector<HTMLElement>("[data-start]")
      : null;
    (start ?? box.current)?.focus();
    return () => before?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !locked) onClose();
      if (e.key !== "Tab" || !box.current) return;
      const stops = [...box.current.querySelectorAll<HTMLElement>(STOPS)];
      const at = stops.indexOf(document.activeElement as HTMLElement);
      const next = e.shiftKey ? at <= 0 : at === stops.length - 1;
      if (!next && box.current.contains(document.activeElement)) return;
      e.preventDefault();
      stops.at(e.shiftKey ? -1 : 0)?.focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [locked, onClose]);

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        onClick={() => !locked && onClose()}
        className="absolute inset-0 touch-none bg-[#1c1030]/55 backdrop-blur-sm"
      />
      <motion.div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        initial={away}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={away}
        transition={{ type: "spring", stiffness: 380, damping: 38 }}
        className="relative max-h-[88dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-[32px] bg-[var(--bg-canvas)] px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl outline-none sm:rounded-[32px]"
      >
        <div className="sticky top-0 z-10 -mx-5 mb-2 flex items-center justify-between gap-3 bg-[var(--bg-canvas)] px-5 pb-2 pt-4">
          <h2 id={titleId} className="font-editorial flex items-center gap-2.5 text-2xl text-[var(--text-primary)]">
            {icon}
            {title}
          </h2>
          <button
            type="button"
            disabled={locked}
            onClick={onClose}
            aria-label="Close"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </motion.div>
    </div>,
    document.body
  );
}
