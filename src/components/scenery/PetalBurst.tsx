"use client";

import { useEffect } from "react";

const COLORS = ["--bloom-1", "--bloom-2", "--petal-3", "--bloom-4"];
const PETAL = "M10 1C18 6 18 15 10 19 2 15 2 6 10 1Z";

function motionAllowed() {
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function addPetal(host: HTMLElement, i: number, size: number) {
  const el = document.createElement("span");
  el.style.cssText = `position:absolute;width:${size}px;height:${size}px;will-change:transform,opacity`;
  el.innerHTML = `<svg viewBox="0 0 20 20" width="${size}" height="${size}"><path d="${PETAL}" fill="var(${COLORS[i % 4]})"/></svg>`;
  host.appendChild(el);
  return el;
}

function makeHost() {
  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.style.cssText = "position:fixed;inset:0;z-index:70;pointer-events:none;overflow:hidden";
  document.body.appendChild(host);
  return host;
}

let flying: HTMLElement | null = null;

/** A handful of petals flying out of a point on the screen. */
function burst(x: number, y: number) {
  // Quick taps share one handful, so they stay light on a tablet.
  flying?.remove();
  const host = makeHost();
  flying = host;
  const count = 14;
  for (let i = 0; i < count; i++) {
    const size = 11 + (i % 4) * 4;
    const el = addPetal(host, i, size);
    el.style.left = `${x - size / 2}px`;
    el.style.top = `${y - size / 2}px`;
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const reach = 46 + Math.random() * 62;
    const dx = Math.cos(angle) * reach;
    const dy = Math.sin(angle) * reach - 26;
    el.animate(
      [
        { transform: "translate(0,0) scale(.2)", opacity: 1 },
        { transform: `translate(${dx}px,${dy}px) scale(1) rotate(${120 + i * 40}deg)`, opacity: 1, offset: 0.45 },
        { transform: `translate(${dx * 1.35}px,${dy + 92}px) scale(.8) rotate(${260 + i * 50}deg)`, opacity: 0 },
      ],
      { duration: 950 + Math.random() * 350, easing: "cubic-bezier(.16,.84,.44,1)", fill: "forwards" }
    );
  }
  window.setTimeout(() => host.remove(), 1400);
}

/** Petals drifting down the whole screen, for a fully finished day. */
export function petalShower() {
  if (!motionAllowed()) return;
  const host = makeHost();
  for (let i = 0; i < 34; i++) {
    const el = addPetal(host, i, 12 + (i % 5) * 4);
    el.style.left = `${Math.random() * 100}%`;
    el.style.top = "-40px";
    const sway = (Math.random() - 0.5) * 220;
    el.animate(
      [
        { transform: "translate(0,0) rotate(0)", opacity: 0 },
        { transform: `translate(${sway * 0.4}px,20vh) rotate(140deg)`, opacity: 1, offset: 0.2 },
        { transform: `translate(${sway}px,108vh) rotate(${420 + i * 20}deg)`, opacity: 0.85 },
      ],
      { duration: 2600 + Math.random() * 1800, delay: Math.random() * 900, easing: "cubic-bezier(.3,.2,.6,1)", fill: "both" }
    );
  }
  window.setTimeout(() => host.remove(), 5600);
}

/**
 * Mounted once. Any button with `data-bloom` throws petals when it is pressed,
 * so finishing something always feels like a small celebration.
 */
export function PetalBurst() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const target = (e.target as Element | null)?.closest?.("[data-bloom]");
      if (!target || !motionAllowed()) return;
      const icon = target.querySelector("[data-bloom-from]") ?? target;
      const box = icon.getBoundingClientRect();
      // The tapped thing itself is drawn first.
      requestAnimationFrame(() =>
        window.setTimeout(() => burst(box.left + box.width / 2, box.top + box.height / 2))
      );
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  return null;
}
