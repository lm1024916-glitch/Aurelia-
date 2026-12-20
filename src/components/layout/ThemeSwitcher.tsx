"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Crown, Lock, Palette } from "lucide-react";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { canUseTheme, resolveAllowedTheme } from "@/lib/plans";
import { THEME_PRESETS } from "@/lib/themes";

export function ThemeSwitcher({ compact = false }: { compact?: boolean }) {
  const { theme, setTheme, settings, profile, isSuperAdmin, isPro } =
    useAurelia();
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
        className={`flex w-full items-center justify-between gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/65 px-3 py-2 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)] ${
          compact ? "px-2.5 py-1.5" : ""
        }`}
      >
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
              className={`absolute z-50 w-64 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-2 shadow-2xl backdrop-blur-xl ${
                compact
                  ? "right-0 top-full mt-2"
                  : "bottom-full left-0 mb-2"
              }`}
            >
              <p className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Aesthetic Presets
              </p>
              <div className="space-y-1">
                {THEME_PRESETS.map((preset) => {
                  const active = activeTheme === preset.id;
                  const check = canUseTheme(
                    preset.id,
                    profile,
                    settings,
                    isSuperAdmin
                  );
                  const locked = !check.allowed;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-disabled={locked}
                      onClick={() => {
                        void setTheme(preset.id);
                        if (!locked) {
                          setOpen(false);
                        }
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs transition ${
                        active
                          ? "bg-[var(--accent-soft)] text-[var(--text-primary)]"
                          : "hover:bg-[var(--bg-hover)] text-[var(--text-secondary)]"
                      } ${locked ? "cursor-not-allowed opacity-55" : ""}`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="flex -space-x-1">
                          {preset.swatches.map((hex, i) => (
                            <span
                              key={i}
                              className="h-3.5 w-3.5 rounded-full border border-black/15"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </span>
                        <div>
                          <div className="flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
                            {preset.name}
                            {preset.isPro && (
                              <span className="rounded bg-[var(--accent-soft)] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-[var(--accent-primary)]">
                                Pro
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      {locked ? (
                        <Lock className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                      ) : active ? (
                        <Check className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
              {!isPro && (
                <Link
                  href="/settings"
                  onClick={() => setOpen(false)}
                  className="mt-2 flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 px-2.5 py-1.5 text-[11px] font-semibold text-[var(--accent-primary)] transition hover:bg-[var(--accent-soft)]"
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
