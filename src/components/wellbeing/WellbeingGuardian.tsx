"use client";

import React, { useEffect, useRef } from "react";
import { Clapperboard, Lock, ShieldCheck, Smartphone, Timer, Video } from "lucide-react";

const VISITORS = [
  { icon: Clapperboard, color: "--bloom-1", left: "50%", top: "4%" },
  { icon: Video, color: "--bloom-4", left: "92%", top: "62%" },
  { icon: Smartphone, color: "--petal-3", left: "8%", top: "62%" },
];

/** The shield that keeps distracting apps in orbit instead of in your day. */
export function WellbeingGuardian({
  state = "on",
  className = "",
}: {
  state?: "on" | "locked" | "preview";
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) =>
      el.toggleAttribute("data-asleep", !entry.isIntersecting)
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const Icon = state === "locked" ? Timer : state === "preview" ? Lock : ShieldCheck;

  return (
    <div className={className} aria-hidden="true">
      <div ref={ref} className="guardian">
        {[0, -1.8].map((delay) => (
          <span
            key={delay}
            className="guardian-ring rounded-full border-2 border-[var(--accent-primary)]"
            style={{ animationDelay: `${delay}s` }}
          />
        ))}
        <span className="!inset-[9%] rounded-full border-2 border-dashed border-[var(--text-primary)]/20" />
        <span className="guardian-orbit">
          {VISITORS.map(({ icon: Visitor, color, left, top }) => (
            <span key={color} style={{ left, top, translate: "-50% -10%" }}>
              <span
                className="h-9 w-9 items-center justify-center rounded-xl text-[#241430] shadow-[var(--shadow-card)]"
                style={{ background: `var(${color})` }}
              >
                <Visitor className="h-4 w-4" />
              </span>
            </span>
          ))}
        </span>
        <span className="guardian-shield flex items-center justify-center">
          <span className="petal-badge flex h-[52%] w-[52%] items-center justify-center bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]">
            <Icon className="h-[38%] w-[38%]" />
          </span>
        </span>
      </div>
    </div>
  );
}
