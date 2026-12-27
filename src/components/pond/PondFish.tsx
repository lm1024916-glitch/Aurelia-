"use client";

import React, { useEffect, useRef } from "react";

/**
 * The fish, their shadows and the ripples, painted on one canvas.
 *
 * It listens to the pond it sits in: the fish drift after a mouse or finger, and
 * a tap on open water drops food for them. Nothing is painted while the pond is
 * off the screen, and people who asked for less motion get a still picture.
 */

type Coat = { body: string; marks: { at: number; side: number; r: number; color: string }[] };

const RED = "#e8502f";
const INK = "#2a2438";
const COATS: Coat[] = [
  { body: "#fffaf2", marks: [{ at: 0.4, side: 0, r: 0.78, color: RED }, { at: 2.9, side: 0.15, r: 0.85, color: RED }] },
  { body: "#f58a2c", marks: [{ at: 2.2, side: -0.3, r: 0.4, color: "#ffc069" }] },
  { body: "#fffaf2", marks: [{ at: 1.5, side: 0.2, r: 0.8, color: "#f07b2a" }, { at: 3.3, side: -0.3, r: 0.45, color: INK }, { at: 0.2, side: -0.3, r: 0.36, color: INK }] },
  { body: "#ffd569", marks: [{ at: 1.6, side: 0, r: 0.42, color: "#ffe9a8" }] },
  { body: "#fffaf2", marks: [{ at: 0.2, side: 0, r: 0.55, color: RED }] },
  { body: "#3b3550", marks: [{ at: 1.8, side: 0.25, r: 0.6, color: "#f58a2c" }] },
  { body: "#ec5a35", marks: [{ at: 2.6, side: 0.1, r: 0.7, color: "#fffaf2" }] },
];

const JOINTS = 7;
/** How wide the body is at each joint, from nose to tail. */
const GIRTH = [0.5, 0.92, 1, 0.92, 0.72, 0.46, 0.2];

interface Fish {
  coat: Coat;
  length: number;
  heading: number;
  wander: number;
  speed: number;
  swim: number;
  spine: { x: number; y: number }[];
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

function makeFish(i: number, w: number, h: number, small: boolean): Fish {
  const length = (small ? 38 : 48) + ((i * 7) % 4) * (small ? 4 : 6);
  const heading = i * 2.4;
  const x = w * (0.12 + ((i * 0.37) % 0.76));
  const y = h * (0.16 + ((i * 0.53) % 0.68));
  const gap = length / (JOINTS + 1);
  return {
    coat: COATS[i % COATS.length],
    length,
    heading,
    wander: heading,
    speed: 20,
    swim: i * 1.7,
    spine: Array.from({ length: JOINTS }, (_, j) => ({
      x: x - Math.cos(heading) * gap * j,
      y: y - Math.sin(heading) * gap * j,
    })),
  };
}

function bodyPath(ctx: CanvasRenderingContext2D, fish: Fish, dx: number, dy: number) {
  const { spine } = fish;
  const half = fish.length * 0.155;
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  spine.forEach((p, j) => {
    const a = spine[Math.max(0, j - 1)];
    const b = spine[Math.min(JOINTS - 1, j + 1)];
    const len = Math.hypot(a.x - b.x, a.y - b.y) || 1;
    const nx = (-(a.y - b.y) / len) * half * GIRTH[j];
    const ny = ((a.x - b.x) / len) * half * GIRTH[j];
    left.push([p.x + nx + dx, p.y + ny + dy]);
    right.push([p.x - nx + dx, p.y - ny + dy]);
  });
  const nose: [number, number] = [
    spine[0].x + Math.cos(fish.heading) * half * 0.95 + dx,
    spine[0].y + Math.sin(fish.heading) * half * 0.95 + dy,
  ];
  const ring = [nose, ...left, ...right.reverse()];
  ctx.beginPath();
  ring.forEach((p, i) => {
    const next = ring[(i + 1) % ring.length];
    const mx = (p[0] + next[0]) / 2;
    const my = (p[1] + next[1]) / 2;
    if (i === 0) ctx.moveTo(mx, my);
    else ctx.quadraticCurveTo(p[0], p[1], mx, my);
  });
  const last = ring[0];
  const after = ring[1];
  ctx.quadraticCurveTo(last[0], last[1], (last[0] + after[0]) / 2, (last[1] + after[1]) / 2);
  ctx.closePath();
}

function tailPath(ctx: CanvasRenderingContext2D, fish: Fish, dx: number, dy: number) {
  const end = fish.spine[JOINTS - 1];
  const before = fish.spine[JOINTS - 2];
  const a = Math.atan2(end.y - before.y, end.x - before.x) + Math.sin(fish.swim - 1.4) * 0.35;
  const r = fish.length * 0.34;
  const at = (turn: number, reach: number): [number, number] => [
    end.x + Math.cos(a + turn) * r * reach + dx,
    end.y + Math.sin(a + turn) * r * reach + dy,
  ];
  ctx.beginPath();
  ctx.moveTo(end.x + dx, end.y + dy);
  ctx.quadraticCurveTo(...at(0.75, 0.6), ...at(0.5, 1));
  ctx.quadraticCurveTo(...at(0.1, 0.62), ...at(-0.5, 1));
  ctx.quadraticCurveTo(...at(-0.75, 0.6), end.x + dx, end.y + dy);
}

function paintFish(ctx: CanvasRenderingContext2D, fish: Fish) {
  const { spine, coat } = fish;
  const half = fish.length * 0.155;

  // Side fins, paddling gently.
  ctx.globalAlpha = 0.72;
  ctx.fillStyle = coat.body;
  const paddle = Math.sin(fish.swim * 0.6) * 0.22;
  const shoulder = spine[1];
  const along = Math.atan2(spine[0].y - spine[2].y, spine[0].x - spine[2].x);
  for (const side of [1, -1]) {
    const a = along + side * (2.15 + paddle);
    ctx.beginPath();
    ctx.ellipse(
      shoulder.x + Math.cos(a) * half * 1.45,
      shoulder.y + Math.sin(a) * half * 1.45,
      half * 0.95,
      half * 0.42,
      a,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }
  tailPath(ctx, fish, 0, 0);
  ctx.fill();
  ctx.globalAlpha = 1;

  bodyPath(ctx, fish, 0, 0);
  ctx.fillStyle = coat.body;
  ctx.fill();

  for (const mark of coat.marks) {
    const j = Math.min(JOINTS - 2, Math.floor(mark.at));
    const t = mark.at - j;
    const a = spine[j];
    const b = spine[j + 1];
    const dir = Math.atan2(a.y - b.y, a.x - b.x);
    const girth = half * (GIRTH[j] * (1 - t) + GIRTH[j + 1] * t);
    const room = girth * (1 - Math.abs(mark.side)) * 0.96;
    ctx.fillStyle = mark.color;
    ctx.beginPath();
    ctx.ellipse(
      a.x + (b.x - a.x) * t - Math.sin(dir) * girth * mark.side,
      a.y + (b.y - a.y) * t + Math.cos(dir) * girth * mark.side,
      half * mark.r * 1.35,
      Math.min(room, half * mark.r),
      dir,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  // A soft light along the back, then the eyes.
  ctx.strokeStyle = "rgba(255,255,255,.4)";
  ctx.lineWidth = half * 0.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(spine[1].x, spine[1].y);
  ctx.quadraticCurveTo(spine[3].x, spine[3].y, spine[4].x, spine[4].y);
  ctx.stroke();
  ctx.fillStyle = "#1c1526";
  for (const side of [1, -1]) {
    const a = fish.heading + side * 1.15;
    ctx.beginPath();
    ctx.arc(spine[0].x + Math.cos(a) * half * 0.52, spine[0].y + Math.sin(a) * half * 0.52, Math.max(1, half * 0.13), 0, Math.PI * 2);
    ctx.fill();
  }
}

export function PondFish() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const pond = canvas?.parentElement;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !pond || !ctx) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let w = 0;
    let h = 0;
    let fish: Fish[] = [];
    let food: { x: number; y: number; age: number }[] = [];
    let ripples: { x: number; y: number; age: number; size: number }[] = [];
    let lure: { x: number; y: number } | null = null;
    let lastRipple = 0;
    let letGo = 0;
    let frame = 0;
    let before = 0;
    let onScreen = false;

    const step = (dt: number) => {
      for (const p of food) p.age += dt;
      for (const r of ripples) r.age += dt;
      ripples = ripples.filter((r) => r.age < 1.5);
      food = food.filter((p) => p.age < 14);

      fish.forEach((f, i) => {
        const head = f.spine[0];
        let goal = f.wander;
        let pace = 17 + (i % 3) * 5;
        let turn = 1.1;

        const meal = food.reduce<(typeof food)[number] | null>((best, p) => {
          const d = Math.hypot(p.x - head.x, p.y - head.y);
          return !best || d < Math.hypot(best.x - head.x, best.y - head.y) ? p : best;
        }, null);

        if (meal) {
          const d = Math.hypot(meal.x - head.x, meal.y - head.y);
          goal = Math.atan2(meal.y - head.y, meal.x - head.x);
          pace = d > 40 ? 88 : 46;
          turn = 4;
          if (d < f.length * 0.24) {
            food = food.filter((p) => p !== meal);
            ripples.push({ x: meal.x, y: meal.y, age: 0, size: 18 });
          }
        } else if (lure) {
          // Each fish keeps its own place in a loose, turning ring.
          const a = i * 2.4 + f.swim * 0.05;
          const reach = 34 + (i % 4) * 17;
          const tx = lure.x + Math.cos(a) * reach;
          const ty = lure.y + Math.sin(a) * reach;
          const d = Math.hypot(tx - head.x, ty - head.y);
          goal = Math.atan2(ty - head.y, tx - head.x);
          pace = Math.min(66, 22 + d * 0.35);
          turn = 2.4;
        } else {
          f.wander = wrap(f.wander + (Math.random() - 0.5) * dt * 2.4);
          const edge = 46;
          if (head.x < edge || head.x > w - edge || head.y < edge || head.y > h - edge) {
            f.wander = Math.atan2(h / 2 - head.y, w / 2 - head.x) + (i % 2 ? 0.5 : -0.5);
            turn = 1.8;
          }
          goal = f.wander;
        }

        // Give each other a little room.
        let ax = Math.cos(goal);
        let ay = Math.sin(goal);
        for (const other of fish) {
          if (other === f) continue;
          const ox = head.x - other.spine[1].x;
          const oy = head.y - other.spine[1].y;
          const d = Math.hypot(ox, oy) || 1;
          if (d < 34) {
            ax += (ox / d) * (1 - d / 34) * 1.6;
            ay += (oy / d) * (1 - d / 34) * 1.6;
          }
        }
        const bend = wrap(Math.atan2(ay, ax) - f.heading);
        f.heading = wrap(f.heading + Math.max(-turn * dt, Math.min(turn * dt, bend)));
        f.speed += (pace - f.speed) * Math.min(1, dt * 2.2);
        f.swim += dt * (2.2 + f.speed * 0.11);

        const waggle = f.heading + Math.sin(f.swim) * 0.24;
        head.x = Math.max(-20, Math.min(w + 20, head.x + Math.cos(waggle) * f.speed * dt));
        head.y = Math.max(-20, Math.min(h + 20, head.y + Math.sin(waggle) * f.speed * dt));
        const gap = f.length / (JOINTS + 1);
        for (let j = 1; j < JOINTS; j++) {
          const a = f.spine[j - 1];
          const b = f.spine[j];
          const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
          b.x = a.x + ((b.x - a.x) / d) * gap;
          b.y = a.y + ((b.y - a.y) / d) * gap;
        }
      });
    };

    const paint = () => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "rgba(6,20,40,.2)";
      for (const f of fish) {
        bodyPath(ctx, f, 7, 11);
        ctx.fill();
        tailPath(ctx, f, 7, 11);
        ctx.fill();
      }
      for (const f of fish) paintFish(ctx, f);
      ctx.fillStyle = "#8a5a2b";
      for (const p of food) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.lineWidth = 1.6;
      for (const r of ripples) {
        for (const lag of [0, 0.28]) {
          const t = (r.age - lag) / 1.2;
          if (t <= 0 || t >= 1) continue;
          ctx.strokeStyle = `rgba(255,255,255,${0.6 * (1 - t)})`;
          ctx.beginPath();
          ctx.arc(r.x, r.y, 4 + r.size * t, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - before) / 1000);
      before = now;
      if (letGo && now > letGo) {
        lure = null;
        letGo = 0;
      }
      step(dt);
      paint();
      frame = requestAnimationFrame(tick);
    };

    const wake = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      if (still.matches) {
        lure = null;
        food = [];
        ripples = [];
        paint();
      } else if (onScreen && !document.hidden) {
        before = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };

    const measure = () => {
      const nw = pond.clientWidth;
      const nh = pond.clientHeight;
      if (!nw || !nh || (nw === w && nh === h)) return;
      const sharp = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(nw * sharp);
      canvas.height = Math.round(nh * sharp);
      ctx.setTransform(sharp, 0, 0, sharp, 0, 0);
      const small = nw < 560;
      const count = small ? 7 : 11;
      if (fish.length !== count) {
        fish = Array.from({ length: count }, (_, i) => makeFish(i, nw, nh, small));
      } else {
        for (const f of fish) {
          for (const p of f.spine) {
            p.x *= nw / w;
            p.y *= nh / h;
          }
        }
      }
      w = nw;
      h = nh;
      // Swim a moment first, so nobody starts out as a straight line.
      for (let i = 0; i < 40; i++) step(0.04);
      paint();
    };

    const place = (e: PointerEvent) => {
      const box = pond.getBoundingClientRect();
      return { x: e.clientX - box.left, y: e.clientY - box.top };
    };
    const onMove = (e: PointerEvent) => {
      if (still.matches) return;
      lure = place(e);
      letGo = e.pointerType === "mouse" ? 0 : performance.now() + 2600;
      if (performance.now() - lastRipple > 420) {
        lastRipple = performance.now();
        ripples.push({ ...lure, age: 0, size: 26 });
      }
    };
    const onLeave = (e: PointerEvent) => {
      if (e.pointerType === "mouse") lure = null;
    };
    const onTap = (e: MouseEvent) => {
      if (still.matches || (e.target as Element).closest("button, a")) return;
      const spot = place(e as PointerEvent);
      ripples.push({ ...spot, age: 0, size: 60 });
      for (let i = 0; i < 6; i++) {
        food.push({ x: spot.x + Math.cos(i * 2.4) * i * 5, y: spot.y + Math.sin(i * 2.4) * i * 5, age: 0 });
      }
      food = food.slice(-24);
    };

    const sizes = new ResizeObserver(() => measure());
    sizes.observe(pond);
    const views = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      pond.toggleAttribute("data-asleep", !onScreen);
      wake();
    });
    views.observe(pond);
    measure();

    pond.addEventListener("pointermove", onMove);
    pond.addEventListener("pointerleave", onLeave);
    pond.addEventListener("click", onTap);
    document.addEventListener("visibilitychange", wake);
    still.addEventListener("change", wake);
    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      views.disconnect();
      pond.removeEventListener("pointermove", onMove);
      pond.removeEventListener("pointerleave", onLeave);
      pond.removeEventListener("click", onTap);
      document.removeEventListener("visibilitychange", wake);
      still.removeEventListener("change", wake);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
