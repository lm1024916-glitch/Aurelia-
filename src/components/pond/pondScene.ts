import { bind, drop, FULL, makeGrain, picture, program, rgb, type GL, type Picture, type Scene } from "@/lib/gl/kit";
import { makeFlowers, MOST_FLOWERS, type Bloom } from "@/lib/gl/flower";
import { JOINTS, PondLife, type Fish } from "@/components/pond/pondLife";
import * as S from "@/components/pond/pondShaders";
import type { ColorLabel } from "@/types/aurelia";

type Rgb = [number, number, number];

interface Look {
  shallow: Rgb;
  deep: Rgb;
  sun: Rgb;
  sky: Rgb;
  stoneA: Rgb;
  stoneB: Rgb;
  sand: Rgb;
  rock: Rgb;
  moss: Rgb;
  leaf: Rgb;
  vein: Rgb;
  night: number;
}

const look = (c: string[], night = 0): Look => {
  const [shallow, deep, sun, sky, stoneA, stoneB, sand, rock, moss, leaf, vein] = c.map(rgb);
  return { shallow, deep, sun, sky, stoneA, stoneB, sand, rock, moss, leaf, vein, night };
};

const LOOKS: Record<string, Look> = {
  "warm-linen": look(["#8fe6d2", "#0a4f5c", "#ffe2ac", "#ffd9c0", "#b98f6d", "#e9d6b8", "#c9a87c", "#b39c8c", "#7f9a3c", "#4fa75c", "#d3e59a"]),
  "midnight-obsidian": look(["#5a94e0", "#070d2e", "#a9c6ff", "#36468f", "#4a5488", "#8d97c8", "#4b5385", "#59628f", "#2f6b62", "#2f8a72", "#7fd6b4"], 1),
  "botanical-mist": look(["#9ceec0", "#07493f", "#fff3bd", "#e2f7e2", "#8b9c80", "#dbe2c4", "#a9b18a", "#94a391", "#5f9a3e", "#3fa15d", "#c8eda0"]),
  "minimalist-snow": look(["#a4e2ff", "#0c4596", "#ffffff", "#e6f2ff", "#94a3bd", "#eef3fb", "#b7c4d8", "#a9b5c9", "#5b9c86", "#3aa285", "#c2f0dc"]),
};

/** Petal colours: the outer edge, then the heart. */
export const PETALS: Record<ColorLabel, [Rgb, Rgb]> = {
  terracotta: [rgb("#ff5f6b"), rgb("#ffe3d6")],
  sage: [rgb("#c9f2b0"), rgb("#ffffff")],
  cobalt: [rgb("#6f86ff"), rgb("#e9ecff")],
  amber: [rgb("#ffb21f"), rgb("#fff3c4")],
  plum: [rgb("#e650c4"), rgb("#ffe0f7")],
  slate: [rgb("#dfe8ff"), rgb("#ffffff")],
};

export interface Pad {
  id: number;
  x: number;
  y: number;
  r: number;
  open: boolean;
  color: ColorLabel;
  turn: number;
}

const AROUND = 22;
const TAIL = 8;
const FIN = 6;

/** How wide a koi is, from nose to tail. */
const girth = (u: number) =>
  u < 0.3
    ? Math.sin(Math.pow(u / 0.3, 0.6) * Math.PI * 0.5)
    : 1 - 0.84 * Math.pow((u - 0.3) / 0.7, 1.3);

/** Paints the skin of the fish as triangles: body, tail and four fins. */
function fishMesh(fish: Fish[], out: number[]) {
  const vertex = (x: number, y: number, u: number, v: number, part: number, f: Fish, nx: number, ny: number) =>
    out.push(x, y, u, v, part, f.coat, nx, ny, f.length, f.swim);
  const strip = (n: number, at: (i: number, side: number) => void) => {
    for (let i = 0; i < n; i++) {
      at(i, -1); at(i, 1); at(i + 1, -1);
      at(i, 1); at(i + 1, 1); at(i + 1, -1);
    }
  };
  for (const f of fish) {
    const half = f.length * 0.142;
    const spine = f.spine;
    const nose = { x: spine[0].x + Math.cos(f.heading) * half * 0.6, y: spine[0].y + Math.sin(f.heading) * half * 0.6 };
    const points = [nose, ...spine];
    const spot = (u: number) => {
      const s = u * (points.length - 1);
      const j = Math.min(points.length - 2, Math.floor(s));
      const t = s - j;
      const [a, b, c, d] = [points[Math.max(0, j - 1)], points[j], points[j + 1], points[Math.min(points.length - 1, j + 2)]];
      const mix = (p: number, q: number, r: number, z: number) =>
        0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - z) * t * t + (3 * q - p - 3 * r + z) * t * t * t);
      return { x: mix(a.x, b.x, c.x, d.x), y: mix(a.y, b.y, c.y, d.y) };
    };
    const line = Array.from({ length: AROUND + 1 }, (_, i) => {
      const u = i / AROUND;
      const p = spot(u);
      const a = spot(Math.max(0, u - 0.03));
      const b = spot(Math.min(1, u + 0.03));
      const len = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      return { ...p, u, nx: -(a.y - b.y) / len, ny: (a.x - b.x) / len, w: girth(u) * half };
    });

    // Fins first, so the body lies over them.
    const paddle = Math.sin(f.swim * 0.55) * 0.24;
    for (const [where, size, spread] of [[0.27, 1.75, 1.05], [0.58, 1, 0.8]] as const) {
      const p = line[Math.round(where * AROUND)];
      for (const side of [1, -1]) {
        // Out to the side, then swept back towards the tail.
        const sweep = spread * 0.75 + paddle;
        const dx = p.nx * side * Math.cos(sweep) - p.ny * Math.sin(sweep);
        const dy = p.ny * side * Math.cos(sweep) + p.nx * Math.sin(sweep);
        const long = half * size;
        const bx = p.x + p.nx * side * p.w * 0.72;
        const by = p.y + p.ny * side * p.w * 0.72;
        strip(FIN, (i, s) => {
          const u = i / FIN;
          const wide = long * 0.42;
          vertex(bx + dx * long * u - dy * s * wide, by + dy * long * u + dx * s * wide, u, s, 2, f, 0, 0);
        });
      }
    }
    const end = line[AROUND];
    // The tail trails behind the body and lags a little.
    const a = Math.atan2(end.nx, -end.ny);
    strip(TAIL, (i, s) => {
      const u = i / TAIL;
      const bend = a + Math.sin(f.swim - 1.5 - u * 1.3) * 0.5 * u;
      const reach = f.length * 0.4 * u;
      const wide = half * 0.15 + f.length * 0.2 * Math.pow(u, 0.85);
      const cx = end.x + Math.cos(bend) * (reach - half * 0.2);
      const cy = end.y + Math.sin(bend) * (reach - half * 0.2);
      vertex(cx - Math.sin(bend) * s * wide, cy + Math.cos(bend) * s * wide, u, s, 1, f, 0, 0);
    });
    strip(AROUND, (i, s) => {
      const p = line[i];
      const w = Math.max(0.2, p.w);
      vertex(p.x + p.nx * s * w, p.y + p.ny * s * w, p.u, s, 0, f, p.nx, p.ny);
    });
  }
}

export interface PondScene extends Scene {
  setPads(pads: Pad[]): void;
  setTheme(name: string): void;
  /** A mouse or finger moved over the water. */
  follow(x: number, y: number, mouse: boolean): void;
  leave(): void;
  feed(x: number, y: number): void;
}

export function makePond(gl: GL): PondScene {
  const waves = program(gl, FULL, S.WAVES);
  const caustics = program(gl, FULL, S.CAUSTICS);
  const bedPaint = program(gl, FULL, S.BED);
  const shorePaint = program(gl, FULL, S.SHORE);
  const water = program(gl, FULL, S.WATER);
  const koi = program(gl, S.FISH_VERTEX, S.FISH);
  const padPaint = program(gl, S.PAD_VERTEX, S.PAD);
  const grass = program(gl, S.GRASS_VERTEX, S.GRASS);
  const sparks = program(gl, S.SPARK_VERTEX, S.SPARK);
  const flowers = makeFlowers(gl);
  const grain = makeGrain(gl);

  const empty = gl.createVertexArray();
  const layout = (parts: [number, number][], stride: number) => {
    const vao = gl.createVertexArray();
    const buffer = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    parts.forEach(([many, from], i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, many, gl.FLOAT, false, stride * 4, from * 4);
    });
    gl.bindVertexArray(null);
    return { vao, buffer };
  };
  const fishBox = layout([[2, 0], [4, 2], [4, 6]], 10);
  const sparkBox = layout([[4, 0], [4, 4]], 8);
  const grassBox = layout([[2, 0], [4, 2], [4, 6]], 10);
  const padBox = layout([[2, 0]], 2);
  gl.bindBuffer(gl.ARRAY_BUFFER, padBox.buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  const dance = picture(gl, 256, 256, "color", true);
  let near: Picture | null = null;
  let far: Picture | null = null;
  let bed: Picture | null = null;
  let shore: Picture | null = null;
  let fishPic: Picture | null = null;

  let theme = LOOKS["warm-linen"];
  let w = 1;
  let h = 1;
  let sharp = 1;
  let time = 20;
  let debt = 0;
  let blades = 0;
  let painted = false;
  let pads: (Pad & { now: number; pace: number })[] = [];
  const touches: [number, number, number, number][] = [];
  const pond = new PondLife((x, y, size) => {
    if (touches.length < 40) touches.push([x, y, 9 + size * 13, 0.18 + size * 0.55]);
  });
  let bits: { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; tint: Rgb }[] = [];
  const motes = Array.from({ length: 34 }, (_, i) => ({ a: (i * 0.618) % 1, b: (i * 0.367) % 1, c: i * 1.7 }));

  const cover = (to: Picture | null) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, to?.frame ?? null);
    gl.viewport(0, 0, to?.w ?? gl.drawingBufferWidth, to?.h ?? gl.drawingBufferHeight);
  };
  const full = () => {
    gl.bindVertexArray(empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  /** The bottom, the rocks and the grass only change with size or theme. */
  const paintStill = () => {
    if (!bed || !shore) return;
    gl.disable(gl.BLEND);
    gl.bindVertexArray(empty);
    grain.paint();
    bedPaint.use();
    cover(bed);
    gl.uniform2f(bedPaint.at("size"), w, h);
    gl.uniform3fv(bedPaint.at("stoneA"), theme.stoneA);
    gl.uniform3fv(bedPaint.at("stoneB"), theme.stoneB);
    gl.uniform3fv(bedPaint.at("sand"), theme.sand);
    full();

    const k = Math.min(1.15, 0.62 + w / 1700);
    const rocks = [
      [14, 4, 64, 0.2], [92, -14, 46, -0.3], [-10, 66, 40, 0.9], [146, -16, 26, 0.1],
      [w - 24, h + 4, 74, -0.2], [w - 112, h + 14, 48, 0.25], [w + 6, h - 72, 42, 1.1], [w - 172, h + 12, 26, 0], [w - 66, h - 46, 20, 0.5],
    ].map(([x, y, r, a], i) => (i < 4 ? [x * k, y * k, r * k, a] : [w - (w - x) * k, h - (h - y) * k, r * k, a]));
    shorePaint.use();
    cover(shore);
    gl.uniform2f(shorePaint.at("size"), w, h);
    gl.uniform3fv(shorePaint.at("rock"), theme.rock);
    gl.uniform3fv(shorePaint.at("moss"), theme.moss);
    gl.uniform3fv(shorePaint.at("sun"), theme.sun);
    gl.uniform4fv(shorePaint.at("rocks"), rocks.flat());
    full();

    const strip: number[] = [];
    const rnd = (i: number) => (Math.abs(Math.sin(i * 91.7) * 4375.5)) % 1;
    const many = w < 560 ? 26 : 40;
    for (let i = 0; i < many; i++) {
      const right = i % 2 === 0;
      const cat = i % 9 === 4 || i % 9 === 5 ? 1 : 0;
      const a = rnd(i), b = rnd(i + 50), c = rnd(i + 90);
      const x = right ? w - (8 + a * 128) * k : (-8 + a * 120) * k;
      const y = right ? h + 8 * k - b * 30 * k * (1 - a) : (-6 + b * 34 * (1 - a)) * k;
      const lean = right ? -Math.PI / 2 - 0.15 - (1 - c) * 0.75 : Math.PI / 2 - 0.12 - c * 0.8;
      const curl = -(0.25 + b * 0.75) * (cat ? 0.35 : 1);
      const long = (56 + c * 74) * k * (cat ? 1.12 : 1);
      const wide = (cat ? 5.2 : 3 + a * 2.6) * k;
      const N = 12;
      const at = (r: number, s: number) => strip.push(r / N, s, x, y, lean, long, a, wide, curl, cat);
      for (let r = 0; r < N; r++) {
        at(r, -1); at(r, 1); at(r + 1, -1);
        at(r, 1); at(r + 1, 1); at(r + 1, -1);
      }
    }
    blades = strip.length / 10;
    gl.bindBuffer(gl.ARRAY_BUFFER, grassBox.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(strip), gl.STATIC_DRAW);
    painted = true;
  };

  const lanterns = () =>
    theme.night
      ? [[w * 0.13, h * 0.62, 1 + 0.1 * Math.sin(time * 2.1), 0], [w * 0.9, h * 0.2, 1 + 0.1 * Math.sin(time * 1.7 + 2), 0], [w * 0.5, h * 0.93, 0.9 + 0.1 * Math.sin(time * 1.9 + 4), 0]].map(
          ([x, y, g, o]) => [x + Math.sin(time * 0.23 + y) * 9, y + Math.cos(time * 0.2 + x) * 5, g, o]
        )
      : [];

  const stepWaves = () => {
    if (!near || !far) return;
    const list = touches.splice(0, 12);
    waves.use();
    cover(far);
    bind(gl, 0, near.tex, waves.at("waves"));
    gl.uniform2f(waves.at("cell"), 1 / near.w, 1 / near.h);
    gl.uniform2f(waves.at("size"), w, h);
    gl.uniform1i(waves.at("count"), list.length);
    if (list.length) gl.uniform4fv(waves.at("touches"), list.flat());
    full();
    [near, far] = [far, near];
  };

  return {
    setTheme(name) {
      const next = LOOKS[name] ?? LOOKS["warm-linen"];
      if (next === theme && painted) return;
      theme = next;
      paintStill();
    },
    setPads(next) {
      pads = next.slice(0, MOST_FLOWERS).map((p) => {
        const was = pads.find((q) => q.id === p.id);
        const same = was !== undefined;
        if (same && p.open && !was.open) {
          touches.push([p.x, p.y, p.r * 1.25, 1.5]);
          const [tip] = PETALS[p.color] ?? PETALS.terracotta;
          for (let k = 0; k < 26; k++) {
            const a = k * 2.4;
            const v = 26 + ((k * 37) % 50);
            bits.push({ x: p.x, y: p.y - p.r * 0.2, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 16, age: -k * 0.012, life: 1 + ((k * 13) % 10) / 10, size: 7 + ((k * 7) % 12), tint: k % 3 ? tip : theme.sun });
          }
        }
        return { ...p, now: same ? was.now : p.open ? 1 : 0, pace: same ? was.pace : 0 };
      });
    },
    follow: (x, y, mouse) => pond.follow(x, y, mouse),
    leave: () => pond.leave(),
    feed: (x, y) => pond.feed(x, y),
    resize(nw, nh, ns) {
      const all = Math.round(nw * ns);
      const tall = Math.round(nh * ns);
      const cells = Math.min(420, Math.round(nw / 2.6));
      if (nw !== w || nh !== h || !near) {
        drop(gl, near);
        drop(gl, far);
        near = picture(gl, cells, Math.max(8, Math.round((cells * nh) / nw)), "float");
        far = picture(gl, near.w, near.h, "float");
      }
      for (const p of [bed, shore, fishPic]) drop(gl, p);
      bed = picture(gl, all, tall, "color");
      shore = picture(gl, all, tall, "color");
      fishPic = picture(gl, all, tall, "color");
      w = nw;
      h = nh;
      sharp = ns;
      pond.resize(w, h);
      paintStill();
    },
    frame(dt) {
      if (!near || !bed || !shore || !fishPic) return;
      time += dt;
      pond.step(dt);
      if (dt > 0) {
        // Backs and tails brush the surface now and then.
        for (const f of pond.fish) {
          if (Math.random() < dt * (0.8 + f.speed * 0.045)) {
            const tail = f.spine[JOINTS - 2];
            touches.push([tail.x, tail.y, 11, 0.045 + f.speed * 0.0011]);
          }
        }
        if (Math.random() < dt * 0.35) touches.push([Math.random() * w, Math.random() * h, 8, 0.24]);
      }
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      // Waves keep their own steady beat, however fast the screen is.
      debt = Math.min(0.06, debt + dt);
      while (debt >= 1 / 90) {
        stepWaves();
        debt -= 1 / 90;
      }

      caustics.use();
      cover(dance);
      gl.uniform1f(caustics.at("time"), time);
      full();

      const mesh: number[] = [];
      fishMesh(pond.fish, mesh);
      cover(fishPic);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      koi.use();
      gl.uniform2f(koi.at("size"), w, h);
      gl.bindVertexArray(fishBox.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, fishBox.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh), gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.length / 10);
      gl.disable(gl.BLEND);

      const lamps = lanterns();
      cover(null);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      water.use();
      grain.bind(water);
      bind(gl, 0, near.tex, water.at("waves"));
      bind(gl, 1, bed.tex, water.at("bed"));
      bind(gl, 2, fishPic.tex, water.at("fish"));
      bind(gl, 3, shore.tex, water.at("shore"));
      bind(gl, 4, dance.tex, water.at("caustics"));
      gl.uniform2f(water.at("size"), w, h);
      gl.uniform2f(water.at("cell"), 1 / near.w, 1 / near.h);
      gl.uniform1f(water.at("time"), time);
      gl.uniform1f(water.at("night"), theme.night);
      gl.uniform3fv(water.at("shallow"), theme.shallow);
      gl.uniform3fv(water.at("deep"), theme.deep);
      gl.uniform3fv(water.at("sun"), theme.sun);
      gl.uniform3fv(water.at("sky"), theme.sky);
      gl.uniform3f(water.at("lamp"), 1, 0.6, 0.24);
      gl.uniform4fv(water.at("pads"), Array.from({ length: 8 }, (_, i) => (pads[i] ? [pads[i].x, pads[i].y, pads[i].r, 0] : [0, 0, 0, 0])).flat());
      gl.uniform4fv(water.at("lights"), Array.from({ length: 3 }, (_, i) => lamps[i] ?? [0, 0, 0, 0]).flat());
      full();

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      padPaint.use();
      grain.bind(padPaint);
      gl.bindVertexArray(padBox.vao);
      bind(gl, 0, near.tex, padPaint.at("waves"));
      gl.uniform2f(padPaint.at("size"), w, h);
      gl.uniform1f(padPaint.at("time"), time);
      gl.uniform1f(padPaint.at("night"), theme.night);
      gl.uniform3fv(padPaint.at("leaf"), theme.leaf);
      gl.uniform3fv(padPaint.at("vein"), theme.vein);
      gl.uniform3fv(padPaint.at("sun"), theme.sun);
      pads.forEach((p, i) => {
        gl.uniform4f(padPaint.at("pad"), p.x, p.y, p.r, 0);
        gl.uniform1f(padPaint.at("turn"), p.turn);
        gl.uniform1f(padPaint.at("seed"), i * 2.37 + 1);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      });

      grass.use();
      gl.bindVertexArray(grassBox.vao);
      gl.uniform2f(grass.at("size"), w, h);
      gl.uniform1f(grass.at("time"), time);
      gl.uniform1f(grass.at("night"), theme.night);
      gl.uniform3fv(grass.at("leaf"), theme.leaf);
      gl.uniform3fv(grass.at("vein"), theme.leaf);
      gl.uniform3fv(grass.at("sun"), theme.sun);
      gl.drawArrays(gl.TRIANGLES, 0, blades);

      gl.disable(gl.BLEND);
      const blooms: Bloom[] = pads.map((p) => {
        // A soft spring, so a flower opens a touch too far and settles.
        p.pace += ((p.open ? 1 : 0) - p.now) * 26 * dt - p.pace * 6.2 * dt;
        p.now += p.pace * dt;
        const [tip, base] = PETALS[p.color] ?? PETALS.terracotta;
        const open = Math.max(0, Math.min(1.08, p.now));
        return { x: p.x, y: p.y + p.r * 0.1, reach: p.r * (0.86 + 0.16 * open), open, lean: 0.72, tip, base };
      });
      flowers.draw(blooms, { w, h, time, night: theme.night, sun: theme.sun, waves: near.tex });

      const lots: number[] = [];
      for (const p of pond.food) lots.push(p.x, p.y, 7, 1, 0.66, 0.4, 0.18, Math.min(1, (14 - p.age) * 0.8));
      for (const [x, y] of lamps) lots.push(x, y - 6, 92, 2, 1, 0.56, 0.2, 1);
      motes.slice(0, w < 560 ? 18 : 34).forEach((m) => {
        const x = ((m.a + time * 0.004 * (1 + m.b)) % 1) * w + Math.sin(time * 0.5 + m.c) * 16;
        const y = ((m.b + Math.sin(time * 0.05 + m.c) * 0.1 + 1) % 1) * h + Math.cos(time * 0.4 + m.c) * 12;
        const on = Math.max(0, Math.sin(time * (theme.night ? 1.1 : 0.6) + m.c * 2));
        const tint: Rgb = theme.night ? [0.86, 1, 0.42] : theme.sun;
        lots.push(x, y, theme.night ? 20 : 9 + m.a * 7, 0, ...tint, on * (theme.night ? 0.95 : 0.5));
      });
      bits = bits.filter((b) => b.age < b.life);
      for (const b of bits) {
        b.age += dt;
        if (b.age < 0) continue;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vx *= 1 - dt * 1.3;
        b.vy *= 1 - dt * 1.3;
        const t = b.age / b.life;
        lots.push(b.x, b.y, b.size * (1.3 - t * 0.6), 0, ...b.tint, (1 - t) * 1.4);
      }
      if (lots.length) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        sparks.use();
        gl.uniform2f(sparks.at("size"), w, h);
        gl.uniform1f(sparks.at("sharp"), sharp);
        gl.bindVertexArray(sparkBox.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, sparkBox.buffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(lots), gl.DYNAMIC_DRAW);
        gl.drawArrays(gl.POINTS, 0, lots.length / 8);
        gl.disable(gl.BLEND);
      }
      gl.bindVertexArray(null);
    },
    dispose() {
      for (const p of [near, far, bed, shore, fishPic, dance]) drop(gl, p);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
