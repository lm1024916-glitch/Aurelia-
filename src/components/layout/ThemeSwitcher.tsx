"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Crown, Lock, Palette } from "lucide-react";
import { LivingScene } from "@/components/scenery/LivingScene";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { canUseTheme, resolveAllowedTheme } from "@/lib/plans";
import { THEME_PRESETS } from "@/lib/themes";

/** The four themes, each shown as a small painting of its own landscape. */
export function ThemeGrid({
  onPicked,
  large = false,
}: {
  onPicked?: () => void;
  large?: boolean;
}) {
  const { theme, setTheme, settings, profile, isSuperAdmin } = useAurelia();
  const activeTheme = resolveAllowedTheme(theme, profile, settings, isSuperAdmin);

  return (
    <div className="grid grid-cols-2 gap-2.5">
      {THEME_PRESETS.map((preset) => {
        const active = activeTheme === preset.id;
        const locked = !canUseTheme(preset.id, profile, settings, isSuperAdmin)
          .allowed;
        return (
          <button
            key={preset.id}
            type="button"
            aria-disabled={locked}
            aria-pressed={active}
            onClick={() => {
              void setTheme(preset.id);
              if (!locked) onPicked?.();
            }}
            className={`overflow-hidden rounded-[20px] border-2 bg-[var(--bg-surface)] text-left transition active:scale-[0.97] ${
              active
                ? "border-[var(--accent-primary)]"
                : "border-transparent hover:border-[var(--border-strong)]"
            } ${locked ? "cursor-not-allowed" : ""}`}
          >
            <span data-theme={preset.id} className={`relative block ${large ? "h-28 sm:h-32" : "h-[72px]"}`}>
              <LivingScene simple height={large ? "6.75rem" : "72px"} />
              {(locked || active) && (
                <span className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--bg-surface)] text-[var(--accent-primary)]">
                  {locked ? <Lock className="h-3 w-3" /> : <Check className="h-3.5 w-3.5 stroke-[3]" />}
                </span>
              )}
            </span>
            <span className="flex items-center justify-between gap-1 px-2.5 py-2 text-xs font-bold text-[var(--text-primary)]">
              {preset.name}
              {preset.isPro && (
                <span className="rounded-full bg-[var(--accent-soft)] px-1.5 py-0.5 text-[11px] text-[var(--accent-primary)]">
                  Pro
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function ThemeSwitcher({ compact = false }: { compact?: boolean }) {
  const { theme, settings, profile, isSuperAdmin, isPro } = useAurelia();
  const [open, setOpen] = useState(false);
  const activeTheme = resolveAllowedTheme(theme, profile, settings, isSuperAdmin);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((v) => !v)}
        aria-label={compact ? "Theme" : undefined}
        title={compact ? "Theme" : undefined}
        className={
          compact
            ? "flex h-11 w-11 items-center justify-center rounded-full text-[var(--accent-primary)] active:bg-[var(--bg-hover)]"
            : "flex w-full items-center justify-between gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/65 px-3 py-2 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]"
        }
      >
        {compact ? (
          <Palette className="h-5 w-5" />
        ) : (
          <>
          <span className="flex items-center gap-2">
            <Palette className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            <span>Theme</span>
          </span>
          <span className="flex items-center gap-1">
            {THEME_PRESETS.find((t) => t.id === activeTheme)?.swatches.map(
              (hex, i) => (
                <span
                  key={i}
                  className="h-2.5 w-2.5 rounded-full border border-black/15"
                  style={{ backgroundColor: hex }}
                />
              )
            )}
          </span>
          </>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setOpen(false)}
            />
            <motion.div
              role="menu"
              initial={{ opacity: 0, y: compact ? -6 : 6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: compact ? -4 : 4, scale: 0.97 }}
              transition={{ type: "spring", stiffness: 400, damping: 30 }}
              className={`absolute z-50 w-80 max-w-[calc(100vw-1.5rem)] rounded-[28px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-3 shadow-2xl ${
                compact
                  ? "-right-[5.5rem] top-full mt-2"
                  : "bottom-full left-0 mb-2"
              }`}
            >
              <p className="font-editorial px-2 pb-2.5 pt-1.5 text-xl text-[var(--text-primary)]">
                Choose your view
              </p>
              <ThemeGrid
                onPicked={() => setOpen(false)}
              />
              {!isPro && (
                <Link
                  href="/settings?open=subscription"
                  onClick={() => setOpen(false)}
                  className="mt-2 flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 px-2.5 py-1.5 text-xs font-semibold text-[var(--accent-primary)] transition hover:bg-[var(--accent-soft)]"
                >
                  <Crown className="h-3 w-3" /> Unlock with Aurelia Pro
                </Link>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
