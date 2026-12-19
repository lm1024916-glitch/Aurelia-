"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Lock, Palette } from "lucide-react";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { THEME_PRESETS } from "@/lib/themes";

export function ThemeSwitcher({ compact = false }: { compact?: boolean }) {
  const { theme, setTheme, settings } = useAurelia();
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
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
          {THEME_PRESETS.find((t) => t.id === theme)?.swatches.map((hex, i) => (
            <span
              key={i}
              className="h-2.5 w-2.5 rounded-full border border-black/10"
              style={{ backgroundColor: hex }}
            />
          ))}
        </span>
      </button>

      <AnimatePresence>
        {open && (
          <>
            <div
              className="fixed inset-0 z-30"
              onClick={() => setOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, y: 6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.97 }}
              transition={{ type: "spring", stiffness: 400, damping: 30 }}
              className="surface-glass absolute bottom-full left-0 z-40 mb-2 w-64 rounded-2xl p-2 shadow-xl"
            >
              <p className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Aesthetic Presets
              </p>
              <div className="space-y-1">
                {THEME_PRESETS.map((preset) => {
                  const active = theme === preset.id;
                  const disabled = preset.isPro && !settings.feature_pro_themes;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        void setTheme(preset.id);
                        setOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs transition ${
                        active
                          ? "bg-[var(--accent-soft)] text-[var(--text-primary)]"
                          : "hover:bg-[var(--bg-hover)] text-[var(--text-secondary)]"
                      } ${disabled ? "cursor-not-allowed opacity-45" : ""}`}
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
                              <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-[var(--accent-primary)]">
                                Curated
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      {disabled ? (
                        <Lock className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                      ) : active ? (
                        <Check className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
