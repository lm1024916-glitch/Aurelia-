"use client";

import React, { useEffect, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { useScene, watchTheme } from "@/lib/gl/useScene";
import { useSavedDraft } from "@/lib/useSavedDraft";
import type { GlassScene } from "@/components/care/glassScene";

const GOAL = 8;
const MOST = 30;
/** How far the water travels inside the glass, in drawing units. */
const DEPTH = 128;

/** The simple glass, for browsers that cannot draw real water. */
function PaintedGlass({ full, empty, pours }: { full: number; empty: boolean; pours: number }) {
  return (
    <svg viewBox="0 0 220 236" aria-hidden className="mx-auto h-full w-auto">
      <defs>
        <clipPath id="glass-inside">
          <path d="M62 84H158L149 216Q148 226 138 226H82Q72 226 71 216Z" />
        </clipPath>
        <clipPath id="glass-above">
          <path d="M0-40H220V224H0Z" />
        </clipPath>
      </defs>
      <path d="M58 80H162L152 218Q151 230 139 230H81Q69 230 68 218Z" fill="var(--glass)" />
      <g clipPath="url(#glass-above)">
        <g className="water-move" style={{ transform: `translateY(${(1 - full) * 56}px)` }}>
          <path d="M110 232C104 190 118 150 110 62" stroke="var(--leaf)" strokeWidth="5" fill="none" strokeLinecap="round" />
          <path d="M112 142C134 138 146 124 148 106 128 108 112 120 112 142Z" fill="var(--leaf)" />
          <path d="M112 172C90 168 78 154 76 136 96 138 112 150 112 172Z" fill="var(--leaf-deep)" />
          <g className="water-move" style={{ transform: `translate(110px, 52px) scale(${0.42 + full * 0.58})` }}>
            {[0, 60, 120, 180, 240, 300].map((r) => (
              <path key={r} d="M0 4C-17-6-17-30 0-40 17-30 17-6 0 4Z" fill="var(--bloom-4)" transform={`rotate(${r})`} />
            ))}
            {[30, 90, 150, 210, 270, 330].map((r) => (
              <path key={r} d="M0 3C-11-5-11-19 0-26 11-19 11-5 0 3Z" fill="#fff" fillOpacity="0.55" transform={`rotate(${r})`} />
            ))}
            <circle r="9" fill="var(--bloom-2)" />
          </g>
        </g>
      </g>
      <g clipPath="url(#glass-inside)">
        <g className="water-move" style={{ transform: `translateY(${(1 - full) * DEPTH + (empty ? 8 : 0)}px)` }}>
          <g key={pours} className={pours > 0 ? "water-slosh" : undefined}>
            <path d="M-40 100Q-15 93 10 100T60 100 110 100 160 100 210 100 260 100V260H-40Z" fill="var(--water)" fillOpacity="0.72" />
            <path d="M-40 100Q-15 93 10 100T60 100 110 100 160 100 210 100 260 100" fill="none" stroke="#fff" strokeOpacity="0.7" strokeWidth="3" />
          </g>
        </g>
      </g>
      <path d="M58 80 68 218Q69 230 81 230H139Q151 230 152 218L162 80" fill="none" stroke="var(--glass-edge)" strokeWidth="4" strokeLinecap="round" />
      <path d="M74 98 80 200" stroke="#fff" strokeOpacity="0.55" strokeWidth="5" strokeLinecap="round" />
      {pours > 0 && (
        <g key={`can-${pours}`} className="water-can">
          <path d="M172 34Q160 60 140 100" stroke="var(--water)" strokeWidth="5" strokeDasharray="9 7" fill="none" strokeLinecap="round" />
          <path d="M184 22 170 30 176 40 190 34Z" fill="var(--accent-secondary)" />
          <path d="M186 28 216 2 224 12 194 38Z" fill="var(--accent-secondary)" />
          <rect x="206" y="-22" width="52" height="46" rx="10" fill="var(--accent-secondary)" transform="rotate(-28 206 0)" />
        </g>
      )}
    </svg>
  );
}

/** A glass that fills as you drink, with a flower that grows in it. */
export function WaterCard({
  glasses: saved,
  disabled,
  onSave,
}: {
  glasses: number;
  disabled: boolean;
  onSave: (glasses: number) => Promise<unknown>;
}) {
  const [glasses, setGlasses] = useSavedDraft(saved, onSave);
  const [pours, setPours] = useState(0);
  const full = Math.min(1, glasses / GOAL);
  const place = useRef<HTMLDivElement>(null);
  const { state, scene, refresh } = useScene<GlassScene>(
    place,
    async () => (await import("@/components/care/glassScene")).makeGlass,
    true
  );

  useEffect(() => {
    if (state !== "on") return;
    scene.current?.setFull(full);
    refresh();
  }, [full, refresh, scene, state]);

  useEffect(() => {
    if (state !== "on") return;
    const stop = watchTheme((theme) => {
      scene.current?.setTheme(theme);
      refresh();
    });
    // The water leans when a mouse or finger brushes past the glass.
    const box = place.current;
    const lean = (e: PointerEvent) => scene.current?.push(Math.max(-24, Math.min(24, e.movementX)));
    box?.addEventListener("pointermove", lean);
    return () => {
      stop();
      box?.removeEventListener("pointermove", lean);
    };
  }, [refresh, scene, state]);

  return (
    <section className="surface-card flex flex-col p-5 sm:p-6" aria-labelledby="water-title">
      <h2 id="water-title" className="font-editorial text-2xl text-[var(--text-primary)]">
        Water
      </h2>
      <p className="tabular-time mt-1 text-sm text-[var(--text-secondary)]" aria-live="polite">
        {glasses >= GOAL
          ? `${glasses} glasses. Your flower is happy.`
          : `${glasses} of ${GOAL} glasses`}
      </p>

      <div ref={place} className="relative my-2 h-60">
        {state === "off" && <PaintedGlass full={full} empty={glasses === 0} pours={pours} />}
      </div>

      <div className="mt-auto flex items-center gap-2">
        <button
          type="button"
          aria-label="Take one glass away"
          disabled={disabled || glasses === 0}
          onClick={() => setGlasses(Math.max(0, glasses - 1))}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-primary)] transition hover:brightness-95 active:scale-95 disabled:opacity-45"
        >
          <Minus className="h-4 w-4" />
        </button>
        <button
          type="button"
          disabled={disabled || glasses >= MOST}
          onClick={() => {
            setGlasses(Math.min(MOST, glasses + 1));
            setPours((n) => n + 1);
            scene.current?.pour();
          }}
          className="btn-bloom inline-flex min-h-12 flex-1 items-center justify-center gap-2 bg-[var(--accent-primary)] px-4 text-sm font-bold text-[var(--accent-primary-ink)] disabled:opacity-45"
        >
          <Plus className="h-4 w-4" /> Pour a glass
        </button>
      </div>
    </section>
  );
}
