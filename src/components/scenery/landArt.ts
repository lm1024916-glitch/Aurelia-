import type { LandLook } from "@/components/scenery/landLooks";

/**
 * Paints the flowers, trees and landmarks of a landscape onto one sheet, once
 * per theme. The graphics chip then only has to move the pieces about.
 */
export const SHEET = 1024;
type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type Cell = [x: number, y: number, w: number, h: number];

const small = (i: number, row: number): Cell => [i * 128, row * 128, 128, 128];
const large = (i: number, row: number): Cell => [i * 256, 256 + row * 256, 256, 256];

export const CELLS = {
  poppy: small(0, 0), daisy: small(1, 0), tulip: small(2, 0), lavender: small(3, 0),
  poppy2: small(4, 0), daisy2: small(5, 0), tulip2: small(6, 0), lavender2: small(7, 0),
  bud: small(0, 1), bud2: small(1, 1), butterfly: small(2, 1), butterfly2: small(3, 1),
  boat: small(4, 1), kite: small(5, 1), kite2: small(6, 1), lantern: small(7, 1),
  roundA: large(0, 0), roundB: large(1, 0), pineA: large(2, 0), pineB: large(3, 0),
  cottage: large(0, 1), balloon: large(1, 1), gate: large(2, 1), flag: large(3, 1),
  bushA: large(0, 2), bushB: large(1, 2),
} satisfies Record<string, Cell>;
export type CellName = keyof typeof CELLS;

/** The same "random" numbers every time, so a picture never changes shape. */
function dice(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

const part = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
/** Between two colours, optionally see-through. */
function blend(a: string, b: string, t: number, alpha = 1) {
  const k = Math.max(0, Math.min(1, t));
  const v = [0, 1, 2].map((i) => Math.round(part(a, i) + (part(b, i) - part(a, i)) * k));
  return `rgba(${v.join(",")},${alpha})`;
}
const lighter = (c: string, t: number, a = 1) => blend(c, "#ffffff", t, a);
const darker = (c: string, t: number, a = 1) => blend(c, "#1a0f2e", t, a);

function stem(c: Ctx, look: LandLook, height: number, bend: number) {
  const g = c.createLinearGradient(-3, 0, 4, 0);
  g.addColorStop(0, look.leaf[2]);
  g.addColorStop(1, look.leaf[0]);
  c.strokeStyle = g;
  c.lineCap = "round";
  c.lineWidth = 3.4;
  c.beginPath();
  c.moveTo(0, 0);
  c.bezierCurveTo(bend, -height * 0.4, -bend, -height * 0.7, 0, -height);
  c.stroke();
}

function leaf(c: Ctx, look: LandLook, x: number, y: number, long: number, turn: number) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  const g = c.createLinearGradient(0, -6, long, 8);
  g.addColorStop(0, look.leaf[1]);
  g.addColorStop(0.6, look.leaf[2]);
  g.addColorStop(1, look.leaf[1]);
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(0, 0);
  c.bezierCurveTo(long * 0.25, -long * 0.3, long * 0.75, -long * 0.24, long, 0);
  c.bezierCurveTo(long * 0.7, long * 0.14, long * 0.3, long * 0.16, 0, 0);
  c.fill();
  c.strokeStyle = blend(look.leaf[0], look.leaf[0], 0, 0.55);
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(2, 0);
  c.quadraticCurveTo(long * 0.5, -long * 0.07, long * 0.94, 0);
  c.stroke();
  c.restore();
}

function poppy(c: Ctx, look: LandLook, tint: string, r: () => number) {
  stem(c, look, 66, 7);
  leaf(c, look, 0, -14, 30, -0.7);
  leaf(c, look, 0, -22, 26, Math.PI + 0.75);
  c.translate(0, -78);
  c.scale(1, 0.86);
  const petal = (turn: number, size: number, shade: number) => {
    c.save();
    c.rotate(turn);
    const g = c.createRadialGradient(0, -2, 2, 0, -size * 0.55, size);
    g.addColorStop(0, darker(tint, 0.62));
    g.addColorStop(0.28, darker(tint, 0.18 + shade));
    g.addColorStop(0.72, darker(tint, shade * 0.4));
    g.addColorStop(1, lighter(tint, 0.36));
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, 2);
    c.bezierCurveTo(-size * 0.95, -size * 0.2, -size * 0.8, -size * 1.05, -size * 0.24, -size * 0.96);
    c.quadraticCurveTo(0, -size * (0.86 + r() * 0.1), size * 0.26, -size * 0.98);
    c.bezierCurveTo(size * 0.84, -size * 1.02, size * 0.92, -size * 0.2, 0, 2);
    c.fill();
    c.strokeStyle = darker(tint, 0.35, 0.2);
    c.lineWidth = 0.9;
    for (let i = -3; i <= 3; i++) {
      c.beginPath();
      c.moveTo(i * 1.2, -5);
      c.quadraticCurveTo(i * size * 0.13, -size * 0.45, i * size * 0.17, -size * (0.84 - Math.abs(i) * 0.05));
      c.stroke();
    }
    c.restore();
  };
  for (const [a, s, d] of [[0.1, 36, 0.16], [1.6, 35, 0.2], [-1.6, 35, 0.2], [3.14, 31, 0.06], [0.85, 31, 0], [-0.85, 31, 0.03]]) petal(a, s, d);
  c.fillStyle = "#2b1526";
  c.beginPath();
  c.arc(0, 0, 7.4, 0, 7);
  c.fill();
  for (let i = 0; i < 24; i++) {
    const a = i * 2.4, d = 7 + r() * 6;
    c.fillStyle = i % 3 ? "#3b1c33" : look.blooms[1];
    c.beginPath();
    c.arc(Math.cos(a) * d, Math.sin(a) * d, 1.5, 0, 7);
    c.fill();
  }
  c.fillStyle = blend(look.leaf[1], look.leaf[2], 0.5);
  c.beginPath();
  c.arc(-1, -1.4, 3.8, 0, 7);
  c.fill();
}

function daisy(c: Ctx, look: LandLook, tint: string, r: () => number) {
  stem(c, look, 68, -8);
  leaf(c, look, 0, -12, 28, -0.9);
  leaf(c, look, 0, -26, 20, Math.PI + 0.9);
  c.translate(0, -80);
  c.scale(1, 0.84);
  for (let ring = 0; ring < 2; ring++) {
    const n = 15 - ring * 2;
    for (let i = 0; i < n; i++) {
      const long = 34 - ring * 6 + r() * 3;
      c.save();
      c.rotate((i / n) * 6.283 + ring * 0.2 + r() * 0.08);
      const g = c.createLinearGradient(0, -5, 0, -long);
      g.addColorStop(0, darker(tint, 0.34 - ring * 0.12));
      g.addColorStop(0.5, darker(tint, 0.08));
      g.addColorStop(1, lighter(tint, 0.45));
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(0, -4);
      c.bezierCurveTo(-7, -long * 0.45, -6, -long * 0.95, 0, -long);
      c.bezierCurveTo(6, -long * 0.95, 7, -long * 0.45, 0, -4);
      c.fill();
      c.restore();
    }
  }
  const g = c.createRadialGradient(-3, -4, 1, 0, 0, 11);
  g.addColorStop(0, "#fff0a0");
  g.addColorStop(0.55, look.blooms[1]);
  g.addColorStop(1, "#b2641c");
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, 10.5, 0, 7);
  c.fill();
  for (let i = 0; i < 40; i++) {
    const a = i * 2.4, d = Math.sqrt(i / 40) * 9.5;
    c.fillStyle = i % 2 ? "rgba(255,244,190,.75)" : "rgba(150,84,20,.5)";
    c.beginPath();
    c.arc(Math.cos(a) * d, Math.sin(a) * d, 0.95, 0, 7);
    c.fill();
  }
}

function tulip(c: Ctx, look: LandLook, tint: string) {
  stem(c, look, 70, 5);
  leaf(c, look, -1, -2, 54, -1.15);
  leaf(c, look, 1, -2, 46, Math.PI + 1.1);
  c.translate(0, -66);
  const petal = (x: number, wide: number, tall: number, lean: number, shade: number) => {
    c.save();
    c.translate(x, 0);
    c.rotate(lean);
    const g = c.createLinearGradient(-wide, -tall, wide, 0);
    g.addColorStop(0, lighter(tint, 0.5 - shade));
    g.addColorStop(0.45, darker(tint, shade * 0.5));
    g.addColorStop(1, darker(tint, 0.34 + shade * 0.4));
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, 3);
    c.bezierCurveTo(-wide * 1.5, -2, -wide * 1.1, -tall * 0.8, 0, -tall);
    c.bezierCurveTo(wide * 1.1, -tall * 0.8, wide * 1.5, -2, 0, 3);
    c.fill();
    c.restore();
  };
  petal(-9, 11, 42, -0.24, 0.4);
  petal(9, 11, 42, 0.24, 0.5);
  petal(0, 10, 45, 0, 0.45);
  petal(-7, 12, 37, -0.1, 0.08);
  petal(8, 12, 36, 0.12, 0.2);
}

function lavender(c: Ctx, look: LandLook, tint: string, r: () => number) {
  for (const [lean, top, size] of [[-0.24, 84, 0.86], [0.26, 80, 0.82], [0, 104, 1]]) {
    c.save();
    c.rotate(lean);
    stem(c, look, top * 0.92, 3);
    for (let i = 0; i < 46; i++) {
      const t = i / 46;
      const y = -top * (0.4 + t * 0.62);
      const wide = (8.5 - t * 5.5) * size;
      const x = (r() * 2 - 1) * wide;
      c.fillStyle = blend(tint, x < 0 ? "#ffffff" : "#2a1450", x < 0 ? r() * 0.5 : r() * 0.42);
      c.beginPath();
      c.ellipse(x, y, 3.5 * size, 2.5 * size, r() * 3, 0, 7);
      c.fill();
    }
    c.restore();
  }
  leaf(c, look, 0, -4, 34, -1);
  leaf(c, look, 0, -4, 30, Math.PI + 1);
}

function bud(c: Ctx, look: LandLook, tint: string) {
  stem(c, look, 58, 6);
  leaf(c, look, 0, -12, 26, -0.8);
  leaf(c, look, 0, -20, 22, Math.PI + 0.8);
  c.translate(0, -58);
  const g = c.createLinearGradient(-9, -24, 9, 0);
  g.addColorStop(0, lighter(tint, 0.4));
  g.addColorStop(1, darker(tint, 0.3));
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(0, 2);
  c.bezierCurveTo(-15, -6, -10, -23, 0, -29);
  c.bezierCurveTo(10, -23, 15, -6, 0, 2);
  c.fill();
  for (const s of [-1, 1]) {
    c.fillStyle = blend(look.leaf[1], look.leaf[2], s < 0 ? 0.6 : 0.1);
    c.beginPath();
    c.moveTo(0, 3);
    c.bezierCurveTo(s * 14, 0, s * 12, -12, s * 7, -17);
    c.quadraticCurveTo(s * 5, -5, 0, 3);
    c.fill();
  }
}

/** A crown built from hundreds of small dabs, dark at the back and sunny in front. */
function crown(c: Ctx, look: LandLook, blobs: [number, number, number][], many: number, dots: string | null, r: () => number) {
  for (let i = 0; i < many; i++) {
    const t = i / many;
    const [bx, by, br] = blobs[Math.floor(r() * blobs.length)];
    const a = r() * 6.283, d = Math.sqrt(r()) * br;
    const x = bx + Math.cos(a) * d - t * 5, y = by + Math.sin(a) * d * 0.92 - t * 7;
    // The side that faces the light, high and to the left.
    const face = (-(x - bx) * 0.5 - (y - by) * 0.85) / br;
    const lit = Math.max(0, Math.min(1, 0.12 + t * 0.5 + face * 0.42 + (r() - 0.5) * 0.2));
    c.fillStyle = lit < 0.5 ? blend(look.leaf[0], look.leaf[1], lit * 2) : blend(look.leaf[1], look.leaf[2], lit * 2 - 1);
    if (dots && t > 0.55 && r() > 0.62) c.fillStyle = lit > 0.5 ? lighter(dots, 0.35 * r()) : darker(dots, 0.18);
    if (look.snow && t > 0.6 && face > 0.05 && r() > 0.3) c.fillStyle = blend("#dfe9ff", "#ffffff", r());
    c.beginPath();
    c.ellipse(x, y, 4.6 + r() * 3.4, 2.8 + r() * 1.8, r() * 3.14, 0, 7);
    c.fill();
  }
}

function trunk(c: Ctx, look: LandLook, height: number, wide: number) {
  const g = c.createLinearGradient(-wide, 0, wide, 0);
  g.addColorStop(0, lighter(look.bark, 0.28));
  g.addColorStop(0.5, look.bark);
  g.addColorStop(1, darker(look.bark, 0.45));
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(-wide * 1.5, 4);
  c.quadraticCurveTo(-wide * 0.7, -height * 0.3, -wide * 0.55, -height);
  c.lineTo(wide * 0.55, -height);
  c.quadraticCurveTo(wide * 0.7, -height * 0.3, wide * 1.6, 4);
  c.fill();
  c.strokeStyle = look.bark;
  c.lineCap = "round";
  for (const [s, y, l] of [[-1, 0.62, 46], [1, 0.72, 48], [-1, 0.9, 30]]) {
    c.lineWidth = wide * 0.55;
    c.beginPath();
    c.moveTo(0, -height * y);
    c.quadraticCurveTo(s * l * 0.5, -height * y - 12, s * l, -height * y - 38);
    c.stroke();
  }
}

function pine(c: Ctx, look: LandLook, tall: number, wide: number, r: () => number) {
  trunk(c, look, 34, 6);
  const tiers = 11;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const y = -18 - t * (tall - 34);
    const reach = wide * Math.pow(1 - t, 0.82) + 5;
    for (let j = 0; j < 46; j++) {
      const s = r() * 2 - 1;
      const x = s * reach, drop = 15 + 9 * (1 - t) - Math.abs(s) * 2;
      const lit = Math.max(0, Math.min(1, 0.42 - s * 0.45 + (r() - 0.5) * 0.35 + t * 0.12));
      c.strokeStyle = lit < 0.5 ? blend(look.leaf[0], look.leaf[1], lit * 2) : blend(look.leaf[1], look.leaf[2], (lit * 2 - 1) * 0.8);
      c.lineWidth = 2.2 + r() * 1.6;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(x * 0.45, y - 13);
      c.quadraticCurveTo(x * 0.86, y - 5, x + s * 3, y + drop * 0.45);
      c.stroke();
    }
    if (look.snow || look.night) {
      const frost = look.snow ? 0.95 : 0.16;
      for (let j = 0; j < 20; j++) {
        const s = r() * 1.7 - 1;
        c.strokeStyle = blend("#cddcff", "#ffffff", r(), frost);
        c.lineWidth = look.snow ? 3.6 : 1.6;
        c.beginPath();
        c.moveTo(s * reach * 0.4, y - 13);
        c.quadraticCurveTo(s * reach * 0.76, y - 8, s * reach * 0.94, y - 1);
        c.stroke();
      }
    }
  }
}

function cottage(c: Ctx, look: LandLook, r: () => number) {
  c.fillStyle = "rgba(20,16,40,.22)";
  c.beginPath();
  c.ellipse(4, 0, 98, 9, 0, 0, 7);
  c.fill();
  const wall = c.createLinearGradient(-70, 0, 70, 0);
  wall.addColorStop(0, look.night ? "#8f86b8" : "#fffaf0");
  wall.addColorStop(1, look.night ? "#4e4880" : "#e6cdb6");
  c.fillStyle = darker(look.bark, 0.1);
  c.fillRect(34, -142, 20, 44);
  c.fillStyle = wall;
  c.fillRect(-68, -66, 136, 66);
  c.beginPath();
  c.moveTo(-34, -66);
  c.lineTo(0, -112);
  c.lineTo(34, -66);
  c.fill();
  const roof = (from: number, to: number, top: number, low: number, lit: boolean) => {
    for (let i = 0; i < 230; i++) {
      const v = r(), x = from + (to - from) * r();
      const y = top + (low - top) * v;
      const tone = blend(lit ? "#d98a55" : "#a85a3c", lit ? "#f3bd7d" : "#c97a4c", r());
      c.strokeStyle = look.snow ? blend("#dbe6ff", "#ffffff", r()) : look.night ? blend("#3b3566", "#6b5f9c", r()) : tone;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + (x > 0 ? 3 : -3), y + 9);
      c.stroke();
    }
  };
  c.save();
  c.beginPath();
  c.moveTo(-86, -58);
  c.quadraticCurveTo(-60, -112, -44, -122);
  c.lineTo(52, -122);
  c.quadraticCurveTo(70, -108, 88, -58);
  c.lineTo(42, -62);
  c.lineTo(0, -118);
  c.lineTo(-42, -62);
  c.closePath();
  c.fillStyle = look.snow ? "#e9f0ff" : look.night ? "#453d73" : "#c67a4d";
  c.fill();
  c.clip();
  roof(-90, 90, -126, -56, true);
  c.restore();
  c.save();
  c.shadowColor = "#ffc35c";
  c.shadowBlur = look.night || look.snow ? 22 : 7;
  c.fillStyle = "#ffdf8e";
  for (const x of [-52, 32]) c.fillRect(x, -48, 21, 24);
  c.beginPath();
  c.arc(0, -80, 8, 0, 7);
  c.fill();
  c.restore();
  c.strokeStyle = "#7b4a3a";
  c.lineWidth = 2.4;
  for (const x of [-52, 32]) {
    c.strokeRect(x, -48, 21, 24);
    c.beginPath();
    c.moveTo(x + 10.5, -48);
    c.lineTo(x + 10.5, -24);
    c.moveTo(x, -36);
    c.lineTo(x + 21, -36);
    c.stroke();
  }
  const door = c.createLinearGradient(-13, 0, 13, 0);
  door.addColorStop(0, "#a5604a");
  door.addColorStop(1, "#6e3a30");
  c.fillStyle = door;
  c.beginPath();
  c.moveTo(-13, 0);
  c.lineTo(-13, -30);
  c.arc(0, -30, 13, Math.PI, 0);
  c.lineTo(13, 0);
  c.fill();
  crown(c, look, [[-66, -10, 15], [-46, -7, 11], [60, -9, 14], [78, -7, 11]], 190, look.blooms[3], r);
}

function balloon(c: Ctx, look: LandLook) {
  c.strokeStyle = "#6b4a3f";
  c.lineWidth = 1.6;
  for (const x of [-15, -5, 5, 15]) {
    c.beginPath();
    c.moveTo(x * 1.6, -72);
    c.lineTo(x * 0.8, -34);
    c.stroke();
  }
  const g = c.createLinearGradient(-15, 0, 15, 0);
  g.addColorStop(0, "#d39a62");
  g.addColorStop(1, "#7d4d30");
  c.fillStyle = g;
  c.beginPath();
  c.roundRect(-14, -36, 28, 24, 5);
  c.fill();
  c.strokeStyle = "rgba(70,36,20,.4)";
  for (let y = -31; y < -14; y += 5) {
    c.beginPath();
    c.moveTo(-14, y);
    c.lineTo(14, y);
    c.stroke();
  }
  const envelope = () => {
    c.beginPath();
    c.moveTo(-22, -72);
    c.bezierCurveTo(-34, -96, -78, -118, -76, -166);
    c.bezierCurveTo(-74, -212, -38, -236, 0, -236);
    c.bezierCurveTo(38, -236, 74, -212, 76, -166);
    c.bezierCurveTo(78, -118, 34, -96, 22, -72);
    c.closePath();
  };
  c.save();
  envelope();
  c.clip();
  const colors = [look.blooms[0], "#fff4e2", look.blooms[1], "#fff4e2", look.blooms[3], "#fff4e2", look.blooms[0]];
  const edges = [-1, -0.82, -0.5, -0.17, 0.17, 0.5, 0.82, 1];
  colors.forEach((color, i) => {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(edges[i] * 22, -70);
    c.bezierCurveTo(edges[i] * 80, -110, edges[i] * 86, -210, 0, -240);
    c.bezierCurveTo(edges[i + 1] * 86, -210, edges[i + 1] * 80, -110, edges[i + 1] * 22, -70);
    c.fill();
  });
  const shine = c.createRadialGradient(-28, -190, 6, 0, -160, 100);
  shine.addColorStop(0, "rgba(255,255,255,.62)");
  shine.addColorStop(0.4, "rgba(255,255,255,0)");
  shine.addColorStop(0.7, "rgba(60,20,60,.06)");
  shine.addColorStop(1, "rgba(60,20,60,.42)");
  c.fillStyle = shine;
  c.fillRect(-90, -240, 180, 180);
  c.restore();
}

function gate(c: Ctx, look: LandLook, r: () => number) {
  const wood = (x: number, y: number, w: number, h: number) => {
    const g = c.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, look.night ? "#a7a0d4" : "#ffffff");
    g.addColorStop(1, look.night ? "#5e5896" : "#dcc9bb");
    c.fillStyle = g;
    c.fillRect(x, y, w, h);
  };
  for (const s of [-1, 1]) {
    wood(s < 0 ? -122 : 52, -46, 70, 6);
    wood(s < 0 ? -122 : 52, -22, 70, 6);
    for (let i = 0; i < 5; i++) {
      const x = s * (60 + i * 14) - 4;
      wood(x, -56, 8, 56);
      c.beginPath();
      c.moveTo(x, -56);
      c.lineTo(x + 4, -64);
      c.lineTo(x + 8, -56);
      c.fill();
    }
  }
  c.strokeStyle = look.bark;
  c.lineWidth = 7;
  c.beginPath();
  c.moveTo(-48, 0);
  c.lineTo(-48, -88);
  c.bezierCurveTo(-46, -154, 46, -154, 48, -88);
  c.lineTo(48, 0);
  c.stroke();
  const vine: [number, number, number][] = [];
  for (let i = 0; i <= 22; i++) {
    const t = i / 22, a = Math.PI * (1 - t);
    vine.push(t < 0.2 ? [-48, -t * 440, 11] : t > 0.8 ? [48, -(1 - t) * 440, 11] : [Math.cos((a - Math.PI / 2) * 1.6 + Math.PI / 2) * 50, -88 - Math.sin((a - Math.PI / 2) * 1.6 + Math.PI / 2) * 52, 14]);
  }
  crown(c, look, vine, 620, null, r);
  for (let i = 0; i < 46; i++) {
    const [x, y] = vine[Math.floor(r() * vine.length)];
    const px = x + (r() - 0.5) * 24, py = y + (r() - 0.5) * 24, tint = look.blooms[[0, 3, 3, 2][i % 4]];
    for (let k = 0; k < 6; k++) {
      c.fillStyle = k % 2 ? lighter(tint, 0.35) : darker(tint, 0.08);
      c.beginPath();
      c.arc(px + Math.cos(k * 1.05) * 2.7, py + Math.sin(k * 1.05) * 2.7, 2.9, 0, 7);
      c.fill();
    }
    c.fillStyle = lighter(look.blooms[1], 0.3);
    c.beginPath();
    c.arc(px, py, 1.8, 0, 7);
    c.fill();
  }
}

function flag(c: Ctx, look: LandLook, r: () => number) {
  const [dark, lit] = look.ranges[2];
  const g = c.createLinearGradient(-70, -100, 80, 0);
  g.addColorStop(0, lit);
  g.addColorStop(0.55, blend(dark, lit, 0.4));
  g.addColorStop(1, dark);
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(-124, 6);
  c.lineTo(-84, -34);
  c.lineTo(-58, -48);
  c.lineTo(-24, -98);
  c.lineTo(0, -124);
  c.lineTo(20, -92);
  c.lineTo(52, -62);
  c.lineTo(76, -30);
  c.lineTo(124, 6);
  c.fill();
  c.save();
  c.clip();
  for (let i = 0; i < 90; i++) {
    const x = -110 + r() * 220, y = -120 + r() * 120;
    c.fillStyle = x < 0 ? lighter(lit, 0.3, 0.2) : darker(dark, 0.35, 0.18);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + 8 + r() * 16, y + 14 + r() * 20);
    c.lineTo(x - 6 - r() * 10, y + 18 + r() * 16);
    c.fill();
  }
  c.fillStyle = "rgba(255,255,255,.92)";
  c.beginPath();
  c.moveTo(-34, -84);
  c.lineTo(0, -126);
  c.lineTo(32, -80);
  c.lineTo(17, -86);
  c.lineTo(7, -72);
  c.lineTo(-5, -88);
  c.lineTo(-17, -74);
  c.fill();
  c.restore();
  // The foot of the rock disappears into the meadow.
  const fade = c.createLinearGradient(0, -40, 0, 4);
  fade.addColorStop(0, "rgba(0,0,0,0)");
  fade.addColorStop(1, "rgba(0,0,0,1)");
  c.save();
  c.globalCompositeOperation = "destination-out";
  c.fillStyle = fade;
  c.fillRect(-127, -40, 254, 48);
  c.restore();
  c.strokeStyle = "#5b3a34";
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(0, -120);
  c.lineTo(0, -200);
  c.stroke();
  const cloth = c.createLinearGradient(0, 0, 62, 0);
  cloth.addColorStop(0, lighter(look.blooms[0], 0.25));
  cloth.addColorStop(0.35, darker(look.blooms[0], 0.18));
  cloth.addColorStop(0.7, lighter(look.blooms[0], 0.3));
  cloth.addColorStop(1, look.blooms[0]);
  c.fillStyle = cloth;
  c.beginPath();
  c.moveTo(2, -200);
  c.bezierCurveTo(22, -212, 40, -188, 64, -199);
  c.lineTo(60, -164);
  c.bezierCurveTo(40, -154, 24, -176, 2, -164);
  c.fill();
}

function boat(c: Ctx, look: LandLook) {
  const hull = c.createLinearGradient(0, -22, 0, -4);
  hull.addColorStop(0, "#c98a5a");
  hull.addColorStop(1, "#6d4030");
  c.fillStyle = hull;
  c.beginPath();
  c.moveTo(-42, -24);
  c.quadraticCurveTo(0, -17, 44, -26);
  c.quadraticCurveTo(34, -4, 20, -3);
  c.lineTo(-22, -3);
  c.quadraticCurveTo(-36, -6, -42, -24);
  c.fill();
  c.strokeStyle = "#5d3a2c";
  c.lineWidth = 2.6;
  c.beginPath();
  c.moveTo(-2, -20);
  c.lineTo(-2, -108);
  c.stroke();
  const sail = (points: number[], a: string) => {
    const g = c.createLinearGradient(-34, 0, 40, 0);
    g.addColorStop(0, lighter(a, 0.55));
    g.addColorStop(1, darker(a, 0.12));
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(points[0], points[1]);
    c.quadraticCurveTo(points[2], points[3], points[4], points[5]);
    c.lineTo(points[6], points[7]);
    c.fill();
  };
  sail([1, -106, 34, -62, 38, -30, 1, -28], "#fff1dc");
  sail([-5, -98, -26, -62, -34, -30, -5, -28], look.blooms[0]);
}

function kite(c: Ctx, tint: string, second: string) {
  c.translate(0, -84);
  const faces: [number[], string][] = [
    [[0, -40, -28, -4, 0, -4], lighter(tint, 0.35)],
    [[0, -40, 28, -4, 0, -4], tint],
    [[0, 40, -28, -4, 0, -4], lighter(second, 0.2)],
    [[0, 40, 28, -4, 0, -4], darker(second, 0.12)],
  ];
  c.strokeStyle = darker(tint, 0.3, 0.8);
  c.lineWidth = 1.8;
  c.beginPath();
  c.moveTo(0, 38);
  c.bezierCurveTo(18, 52, -16, 62, 5, 82);
  c.stroke();
  for (const [p, color] of faces) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(p[0], p[1]);
    c.lineTo(p[2], p[3]);
    c.lineTo(p[4], p[5]);
    c.fill();
  }
  for (const [x, y] of [[8, 53], [-6, 66], [4, 79]]) {
    c.fillStyle = second;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x - 8, y - 5);
    c.lineTo(x - 8, y + 5);
    c.moveTo(x, y);
    c.lineTo(x + 8, y - 5);
    c.lineTo(x + 8, y + 5);
    c.fill();
  }
}

function lantern(c: Ctx, look: LandLook) {
  c.translate(0, -62);
  c.save();
  c.shadowColor = "rgba(255,170,70,.95)";
  c.shadowBlur = 26;
  const g = c.createRadialGradient(0, 6, 3, 0, 0, 36);
  g.addColorStop(0, "#fff6cf");
  g.addColorStop(0.5, "#ffc765");
  g.addColorStop(1, look.blooms[0]);
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(-17, -30);
  c.bezierCurveTo(-34, -14, -32, 18, -15, 30);
  c.lineTo(15, 30);
  c.bezierCurveTo(32, 18, 34, -14, 17, -30);
  c.closePath();
  c.fill();
  c.restore();
  c.strokeStyle = "rgba(170,70,30,.4)";
  c.lineWidth = 1.3;
  for (const x of [-20, -8, 8, 20]) {
    c.beginPath();
    c.moveTo(x * 0.7, -30);
    c.quadraticCurveTo(x * 1.5, 0, x * 0.65, 30);
    c.stroke();
  }
  c.fillStyle = "#6d3b2c";
  c.fillRect(-18, -35, 36, 6);
  c.fillRect(-15, 29, 30, 5);
}

function butterfly(c: Ctx, tint: string, second: string) {
  c.translate(0, -64);
  for (const s of [-1, 1]) {
    c.save();
    c.scale(s, 1);
    const g = c.createRadialGradient(4, 0, 2, 24, -14, 40);
    g.addColorStop(0, lighter(tint, 0.5));
    g.addColorStop(0.6, tint);
    g.addColorStop(1, darker(tint, 0.5));
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(2, 0);
    c.bezierCurveTo(8, -46, 56, -50, 50, -20);
    c.bezierCurveTo(46, 2, 20, 6, 2, 0);
    c.fill();
    c.fillStyle = darker(second, 0.06);
    c.beginPath();
    c.moveTo(2, 2);
    c.bezierCurveTo(26, 4, 42, 18, 32, 36);
    c.bezierCurveTo(20, 48, 6, 26, 2, 2);
    c.fill();
    c.fillStyle = "rgba(255,255,255,.8)";
    for (const [x, y, q] of [[42, -28, 3], [46, -19, 2.3], [28, 32, 2.4]]) {
      c.beginPath();
      c.arc(x, y, q, 0, 7);
      c.fill();
    }
    c.restore();
  }
  c.strokeStyle = "#3a2338";
  c.lineCap = "round";
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(0, -12);
  c.lineTo(0, 22);
  c.stroke();
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(-8, -28);
  c.quadraticCurveTo(-5, -18, 0, -12);
  c.quadraticCurveTo(5, -18, 8, -28);
  c.stroke();
}

const sheets = new Map<LandLook, OffscreenCanvas | HTMLCanvasElement>();

export function paintSheet(look: LandLook) {
  const kept = sheets.get(look);
  if (kept) return kept;
  const sheet = typeof OffscreenCanvas === "undefined" ? document.createElement("canvas") : new OffscreenCanvas(SHEET, SHEET);
  sheet.width = sheet.height = SHEET;
  const c = sheet.getContext("2d") as Ctx | null;
  if (!c) throw new Error("Nothing to paint on");
  const [b1, b2, b3, b4] = look.blooms;
  /** Draws with (0, 0) at the middle of the cell's lower edge. */
  const at = (name: CellName, paint: (r: () => number) => void) => {
    const [x, y, w, h] = CELLS[name];
    c.save();
    c.beginPath();
    c.rect(x + 1, y + 1, w - 2, h - 2);
    c.clip();
    c.translate(x + w / 2, y + h - 6);
    paint(dice(x * 7 + y * 13 + 11));
    c.restore();
  };
  at("poppy", (r) => poppy(c, look, b1, r));
  at("poppy2", (r) => poppy(c, look, b4, r));
  at("daisy", (r) => daisy(c, look, b3 === "#ffffff" || b3 === "#fffaf0" ? b3 : "#fff6f2", r));
  at("daisy2", (r) => daisy(c, look, b4, r));
  at("tulip", () => tulip(c, look, b2));
  at("tulip2", () => tulip(c, look, b1));
  const purple = b3 === "#fffaf0" ? "#a985dc" : b3 === "#ffffff" ? b1 : b3;
  at("lavender", (r) => lavender(c, look, purple, r));
  at("lavender2", (r) => lavender(c, look, b4, r));
  at("bud", () => bud(c, look, b1));
  at("bud2", () => bud(c, look, b4));
  at("butterfly", () => butterfly(c, b1, b2));
  at("butterfly2", () => butterfly(c, purple, b4));
  at("boat", () => boat(c, look));
  at("kite", () => kite(c, b1, b2));
  at("kite2", () => kite(c, purple, b4));
  at("lantern", () => lantern(c, look));
  at("roundA", (r) => {
    trunk(c, look, 112, 9);
    crown(c, look, [[-38, -122, 42], [40, -120, 42], [0, -168, 52], [-22, -150, 44], [26, -150, 44], [0, -112, 40]], 1500, null, r);
  });
  at("roundB", (r) => {
    trunk(c, look, 104, 8);
    crown(c, look, [[-46, -112, 40], [46, -114, 38], [-8, -160, 52], [30, -146, 42], [-34, -140, 40]], 1450, b4, r);
  });
  at("pineA", (r) => pine(c, look, 238, 74, r));
  at("pineB", (r) => pine(c, look, 214, 56, r));
  at("cottage", (r) => cottage(c, look, r));
  at("balloon", () => balloon(c, look));
  at("gate", (r) => gate(c, look, r));
  at("flag", (r) => flag(c, look, r));
  at("bushA", (r) => crown(c, look, [[-54, -26, 28], [0, -40, 40], [56, -28, 30], [-24, -30, 32], [30, -34, 32]], 900, b4, r));
  at("bushB", (r) => crown(c, look, [[-60, -24, 26], [-14, -34, 34], [38, -30, 32], [70, -20, 22]], 800, b2, r));
  sheets.set(look, sheet);
  return sheet;
}
