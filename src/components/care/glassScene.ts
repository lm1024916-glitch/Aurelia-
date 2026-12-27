import { FULL, NOISE, program, rgb, type GL, type Scene } from "@/lib/gl/kit";
import { makeFlowers } from "@/lib/gl/flower";

/** The drawing is 240 units tall, whatever its size on the page. */
const TALL = 240;

const SHARED = `
in vec2 uv; out vec4 color;
uniform vec2 size; uniform float time, level, pour, night; uniform vec4 sway; uniform vec3 water, deep, sun;
${NOISE}
const float TOP = 74.0, BOTTOM = 216.0;
float half_(float y) { return mix(53.0, 42.0, (y - TOP) / (BOTTOM - TOP)); }
vec2 unit() { return vec2((uv.x - 0.5) * size.x, (1.0 - uv.y) * size.y) * ${TALL}.0 / size.y; }
float surface(float x) {
  float n = x / 50.0;
  return level + sway.x * n * 9.0 + sway.y * cos(n * 3.14159) * 5.0 + sway.z * sin(n * 6.28318) * 3.2
    + 0.8 * sin(n * 5.0 + time * 1.7) + 0.5 * sin(n * 9.0 - time * 2.3);
}
float soft(float d) { return clamp(0.5 - d / max(fwidth(d), 1e-4), 0.0, 1.0); }
/** How far a spot is from the oval rim, in eighths of the rim's height. */
float rimAt(vec2 p) {
  vec2 e = vec2(p.x / 53.0, (p.y - TOP) / 8.0); float d = length(e);
  return abs(d - 1.0) * d / max(length(e / vec2(53.0, 8.0)) * 8.0, 0.02);
}
vec4 over(vec4 a, vec4 b) { return a + b * (1.0 - a.a); }
`;

/** Everything behind the flower: shadow, back of the glass, water and bubbles. */
const BACK = `${SHARED}
void main() {
  vec2 p = unit(); vec4 c = vec4(0);
  float w = half_(p.y), n = p.x / w;
  // Light that passed through the water lands on the table.
  vec2 t = (p - vec2(12.0, BOTTOM + 9.0)) / vec2(86.0, 13.0);
  float pool = exp(-dot(t, t) * 2.2);
  float dance = pow(vnoise(vec2(p.x * 0.09 + time * 0.3, p.y * 0.22 - time * 0.2)), 2.0) + pow(vnoise(vec2(p.x * 0.17 - time * 0.4, p.y * 0.3)), 3.0);
  float fullness = clamp((BOTTOM - level) / 128.0, 0.0, 1.0);
  c = vec4(water * (0.6 + 0.9 * dance), 0.7) * pool * (0.16 + 0.6 * fullness);
  vec2 k = (p - vec2(5.0, BOTTOM + 3.0)) / vec2(56.0, 8.0);
  c = over(vec4(deep * 0.25, 1.0) * exp(-dot(k, k) * 1.7) * 0.42, c);

  float foot = BOTTOM + 7.0 * sqrt(max(0.0, 1.0 - n * n));
  float inside = soft(abs(p.x) - w) * soft(TOP - p.y) * soft(p.y - foot);
  // Glass, thicker towards its edges.
  float edge = pow(abs(n), 6.0);
  c = over(vec4(mix(vec3(0.86, 0.94, 1.0), deep, 0.12), 1.0) * inside * (0.1 + 0.3 * edge), c);

  float inner = w - 3.4, m = p.x / inner;
  float bottom = BOTTOM - 5.0 + 6.0 * sqrt(max(0.0, 1.0 - m * m));
  float lid = surface(p.x);
  float ry = 7.4 * sqrt(max(0.0, 1.0 - m * m));
  float body = soft(abs(p.x) - inner) * soft(lid - p.y) * soft(p.y - bottom) * step(level, BOTTOM - 6.0);
  if (body > 0.0) {
    float d = clamp((p.y - lid) / 128.0, 0.0, 1.0);
    // The round glass bends what is behind it.
    float lens = m * abs(m);
    vec3 w1 = mix(water * 1.12 + 0.05, mix(water, deep, 0.86), smoothstep(0.0, 1.0, d) + 0.12 * abs(lens));
    float rays = vnoise(vec2((p.x + p.y * 0.34) * 0.07 + time * 0.16, 3.0)) * 0.6 + vnoise(vec2((p.x + p.y * 0.34) * 0.17 - time * 0.2, 8.0)) * 0.4;
    w1 += sun * smoothstep(0.45, 0.95, rays) * 0.36 * (1.0 - d * 0.8);
    // Bands of light, folded by the moving surface and squeezed by the round glass.
    vec2 q = vec2(p.x * 0.055 + lens * 1.9, p.y * 0.06 - sway.x * 0.5);
    float f1 = sin(q.x * 2.1 + 1.5 * sin(q.y * 1.7 + time * 0.8) + time * 0.5), f2 = sin(q.y * 2.4 + 1.4 * sin(q.x * 1.9 - time * 0.7) - time * 0.4);
    float net = pow(1.0 - 0.5 * abs(f1 + f2), 7.0) + 0.6 * pow(1.0 - 0.5 * abs(f1 * 0.8 - f2 + 0.3 * sin(time)), 9.0);
    w1 += (water * 0.55 + sun * 0.45) * net * 0.36 * (0.3 + 0.7 * d);
    w1 *= 0.58 + 0.5 * sqrt(max(0.0, 1.0 - m * m));
    w1 = mix(w1, deep, 0.42 * smoothstep(0.72, 1.0, d) + 0.2 * smoothstep(0.1, 0.9, m));
    w1 += water * smoothstep(0.16, 0.0, d) * 0.22;
    w1 += water * smoothstep(0.86, 1.0, abs(m)) * 0.42;
    // Bubbles climbing up, wobbling as they go.
    for (int i = 0; i < 16; i++) {
      float s = float(i), r = 0.9 + 2.3 * hash(vec2(s, 3.0)) * hash(vec2(s, 5.0));
      float climb = fract(hash(vec2(s, 1.0)) + time * (0.06 + 0.07 * hash(vec2(s, 2.0))) * (1.0 + pour * 1.6));
      vec2 at = vec2((hash(vec2(s, 4.0)) - 0.5) * 1.55 * inner + sin(time * 2.0 + s * 2.0) * 1.8, mix(bottom - 3.0, lid + 2.0, climb));
      float e = length(p - at) / r;
      if (e < 1.25) {
        w1 = mix(w1, w1 * 1.2 + 0.1, soft(e - 1.0) * 0.6);
        w1 += (smoothstep(0.55, 0.95, e) * soft(e - 1.0) * 0.5 + smoothstep(0.42, 0.1, length((p - at) / r + vec2(0.36, 0.4)))) * smoothstep(0.0, 0.06, climb);
      }
    }
    c = over(vec4(w1, 1.0) * body * 0.93, c);
  }
  // The top of the water, seen a little from above.
  float top = soft(length(vec2(m, (p.y - surface(p.x * 0.6)) / 7.4)) - 1.0) * step(level, BOTTOM - 6.0) * step(abs(p.x), inner);
  if (top > 0.0) {
    float back = (p.y - lid) / 7.4;
    float glint = vnoise(vec2(p.x * 0.12 + time * 0.8, p.y * 0.5 - time)) * 0.6 + 0.4 * vnoise(vec2(p.x * 0.3 - time, p.y * 0.8));
    vec3 s = mix(water * 1.12, vec3(1.0), 0.3 + 0.24 * back * -1.0 + 0.5 * smoothstep(0.55, 0.85, glint));
    float ring = smoothstep(0.84, 1.0, length(vec2(m, back)));
    s = mix(s, vec3(1.0), ring * 0.55);
    c = over(vec4(s, 1.0) * top * 0.9, c);
  }
  // The far side of the rim.
  float rim = rimAt(p);
  c = over(vec4(mix(mix(water, deep, 0.45), vec3(1.0), 0.35 + 0.65 * night), 1.0) * smoothstep(0.16, 0.05, rim) * step(p.y, TOP) * 0.7, c);
  color = c;
}`;

/** What stands before the flower: falling water, shine and the near rim. */
const FRONT = `${SHARED}
void main() {
  vec2 p = unit(); vec4 c = vec4(0);
  float w = half_(p.y), n = p.x / w;
  if (pour > 0.0) {
    float fall = p.y / max(level, 1.0);
    float x = 25.0 + 1.7 * sin(p.y * 0.07 - time * 13.0) + 0.8 * sin(p.y * 0.17 - time * 22.0);
    float thick = (4.6 - 1.7 * fall + 0.7 * sin(p.y * 0.12 - time * 18.0)) * smoothstep(0.0, 0.2, pour) * smoothstep(1.0, 0.82, pour);
    float head = smoothstep(0.0, 0.16, pour) * 1.4, tail = smoothstep(0.8, 1.0, pour) * 1.4;
    float on = soft(abs(p.x - x) - thick) * step(fall, head) * step(tail, fall) * step(p.y, surface(p.x) + 3.0) * smoothstep(0.0, 26.0, p.y);
    float s = (p.x - x) / max(thick, 0.1);
    vec3 j = mix(water * 1.08, vec3(1.0), 0.28 + 0.6 * smoothstep(0.42, 0.12, abs(s + 0.36)) + 0.22 * smoothstep(0.62, 0.95, abs(s)));
    c = vec4(j, 1.0) * on * 0.88;
  }
  float foot = BOTTOM + 7.0 * sqrt(max(0.0, 1.0 - n * n));
  float inside = soft(abs(p.x) - w) * soft(TOP - p.y) * soft(p.y - foot);
  float along = smoothstep(TOP + 6.0, TOP + 26.0, p.y) * smoothstep(BOTTOM - 4.0, BOTTOM - 40.0, p.y);
  float shine = smoothstep(0.075, 0.03, abs(n + 0.74)) * 0.72 + smoothstep(0.024, 0.008, abs(n + 0.58)) * 0.5 + smoothstep(0.05, 0.02, abs(n - 0.82)) * 0.42;
  c = over(vec4(1.0) * shine * along * inside * mix(0.85, 0.6, night), c);
  float side = smoothstep(2.0, 0.6, abs(abs(p.x) - w + 1.0)) * soft(TOP - p.y) * soft(p.y - BOTTOM);
  c = over(vec4(mix(vec3(1.0), mix(water, deep, 0.6), mix(0.7, 0.08, night)), 1.0) * side * 0.62, c);
  float base = smoothstep(2.4, 0.4, abs(p.y - foot + 1.2)) * soft(abs(p.x) - w);
  c = over(vec4(mix(vec3(1.0), water, 0.35), 1.0) * base * 0.72, c);
  float rim = rimAt(p);
  float near = step(TOP, p.y);
  c = over(vec4(mix(mix(water, deep, 0.45), vec3(1.0), 0.2 + 0.8 * night), 1.0) * smoothstep(0.24, 0.08, rim) * near * 0.72, c);
  c = over(vec4(1.0) * smoothstep(0.1, 0.0, rim) * near * 0.85 * (0.45 + 0.55 * smoothstep(0.3, -0.6, n)), c);
  color = c;
}`;

const DROP_VERTEX = `
layout(location=0) in vec4 at; uniform vec2 size; uniform float scale; out float a;
void main() { a = at.w; gl_Position = vec4(at.x / size.x * 2.0 - 1.0, 1.0 - at.y / size.y * 2.0, 0.0, 1.0); gl_PointSize = at.z * scale; }`;
const DROP = `
in float a; out vec4 color; uniform vec3 water;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0; float d = length(p);
  vec3 c = mix(water * 1.05, vec3(1.0), smoothstep(0.5, 0.1, length(p + vec2(0.3, 0.35))) + 0.35 * smoothstep(0.5, 0.95, d));
  color = vec4(c, 1.0) * smoothstep(1.0, 0.8, d) * a;
}`;

const TINTS: Record<string, { water: string; deep: string; sun: string; tip: string; base: string }> = {
  "warm-linen": { water: "#4fb9e2", deep: "#11598f", sun: "#fff2cf", tip: "#ff5f8a", base: "#ffe6e0" },
  "midnight-obsidian": { water: "#5aa8f5", deep: "#142c78", sun: "#cfe2ff", tip: "#c55cf2", base: "#f1e2ff" },
  "botanical-mist": { water: "#46c0c2", deep: "#0e5c66", sun: "#fdffd8", tip: "#ff7a9c", base: "#fff0e4" },
  "minimalist-snow": { water: "#4a9ff6", deep: "#0f3f9c", sun: "#ffffff", tip: "#7b7bff", base: "#eef0ff" },
};

export interface GlassScene extends Scene {
  setTheme(name: string): void;
  /** 0 is empty, 1 is the day's goal. */
  setFull(full: number): void;
  pour(): void;
  push(x: number): void;
}

export function makeGlass(gl: GL): GlassScene {
  const back = program(gl, FULL, BACK);
  const front = program(gl, FULL, FRONT);
  const drop = program(gl, DROP_VERTEX, DROP);
  const flowers = makeFlowers(gl);
  const empty = gl.createVertexArray();
  const dropBox = gl.createVertexArray();
  const dropBuffer = gl.createBuffer();
  gl.bindVertexArray(dropBox);
  gl.bindBuffer(gl.ARRAY_BUFFER, dropBuffer);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  let tint = TINTS["warm-linen"];
  let night = 0;
  let w = 1;
  let h = 1;
  let sharp = 1;
  let time = 4;
  let goal = 0;
  let full = -1;
  let speed = 0;
  let pouring = 0;
  // Three ways water swings in a glass, each with its own spring.
  const swing = [
    { at: 0, v: 0, k: 62, drag: 1.7 },
    { at: 0, v: 0, k: 118, drag: 2.3 },
    { at: 0, v: 0, k: 215, drag: 3 },
  ];
  let drops: { x: number; y: number; vx: number; vy: number; r: number }[] = [];

  const settings = (p: typeof back, level: number) => {
    p.use();
    gl.uniform2f(p.at("size"), w, h);
    gl.uniform1f(p.at("time"), time);
    gl.uniform1f(p.at("level"), level);
    gl.uniform1f(p.at("pour"), pouring);
    gl.uniform1f(p.at("night"), night);
    gl.uniform4f(p.at("sway"), swing[0].at, swing[1].at, swing[2].at, 0);
    gl.uniform3fv(p.at("water"), rgb(tint.water));
    gl.uniform3fv(p.at("deep"), rgb(tint.deep));
    gl.uniform3fv(p.at("sun"), rgb(tint.sun));
    gl.bindVertexArray(empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  return {
    setTheme(name) {
      tint = TINTS[name] ?? TINTS["warm-linen"];
      night = name === "midnight-obsidian" ? 1 : 0;
    },
    setFull(next) {
      goal = next;
      if (full < 0) full = next;
    },
    pour() {
      pouring = 0.001;
    },
    push(x) {
      swing[0].v += x * 0.05;
      swing[1].v += Math.abs(x) * 0.012;
    },
    resize(nw, nh, ns) {
      w = nw;
      h = nh;
      sharp = ns;
    },
    frame(dt) {
      time += dt;
      const scale = h / TALL;
      if (pouring > 0) {
        pouring += dt / 1.35;
        if (pouring >= 1) pouring = 0;
      }
      // Wait for the stream to arrive before the water rises.
      if (pouring === 0 || pouring > 0.2) {
        speed += (goal - full) * 15 * dt - speed * 6.4 * dt;
        full = Math.max(0, full + speed * dt);
      }
      const level = 211 - full * 119 + (goal <= 0 && full < 0.01 ? 10 : 0);
      const splash = pouring > 0.16 && pouring < 0.86;
      if (splash) {
        swing[0].v += (Math.random() - 0.62) * dt * 34;
        swing[1].v += (Math.random() - 0.3) * dt * 38;
        swing[2].v += (Math.random() - 0.5) * dt * 60;
        if (Math.random() < dt * 34) {
          drops.push({ x: 25 + (Math.random() - 0.5) * 8, y: level, vx: (Math.random() - 0.6) * 62, vy: -56 - Math.random() * 84, r: 1.1 + Math.random() * 2.1 });
        }
      }
      for (const s of swing) {
        s.v += (-s.k * s.at - s.drag * s.v) * dt;
        s.at = Math.max(-1.3, Math.min(1.3, s.at + s.v * dt));
      }

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      settings(back, level);

      const open = Math.min(1, full);
      const bob = swing[1].at * 4 + Math.sin(time * 1.3) * 0.9;
      gl.disable(gl.BLEND);
      flowers.draw(
        [
          {
            x: w / 2 + (Math.sin(time * 0.6) * 2 - swing[0].at * 3) * scale,
            y: (Math.min(level, 212) - 1 + bob) * scale,
            reach: (31 + 27 * open) * scale,
            open: 0.05 + 0.95 * open * open * (3 - 2 * open),
            lean: 1.12 + swing[0].at * 0.12,
            tip: rgb(tint.tip),
            base: rgb(tint.base),
          },
        ],
        { w, h, time, night: night * 0.5, sun: rgb(tint.sun) }
      );
      gl.enable(gl.BLEND);
      settings(front, level);

      drops = drops.filter((d) => d.y <= level + 2 || d.vy < 0);
      if (drops.length) {
        const list: number[] = [];
        for (const d of drops) {
          d.vy += 330 * dt;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          // Drops stay in the glass until they clear the rim.
          if (d.y > 74 && Math.abs(d.x) > 44) d.vx *= -0.5;
          list.push(w / 2 + d.x * scale, d.y * scale, d.r * 2 * scale, 0.95);
        }
        drop.use();
        gl.uniform2f(drop.at("size"), w, h);
        gl.uniform1f(drop.at("scale"), sharp);
        gl.uniform3fv(drop.at("water"), rgb(tint.water));
        gl.bindVertexArray(dropBox);
        gl.bindBuffer(gl.ARRAY_BUFFER, dropBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.DYNAMIC_DRAW);
        gl.drawArrays(gl.POINTS, 0, drops.length);
      }
      gl.bindVertexArray(null);
    },
    dispose() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
