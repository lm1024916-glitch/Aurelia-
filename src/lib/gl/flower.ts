import { bind, program, type GL } from "@/lib/gl/kit";

/**
 * A lotus built from real curved petals, so it can truly open and close, catch
 * light on one side and glow where light passes through.
 */

const ROWS = 12;
const COLS = 8;
/** How many petals each ring has, from the outside in. The last two are the heart. */
const RINGS = [9, 9, 7, 6, 16, 5];
export const MOST_FLOWERS = 8;

const VERTEX = `
layout(location=0) in vec2 spot; layout(location=1) in vec4 petal;
uniform vec2 size; uniform sampler2D waves; uniform float floats;
uniform vec4 place[${MOST_FLOWERS}]; uniform vec3 tip[${MOST_FLOWERS}], base[${MOST_FLOWERS}];
uniform float tiltBack[${MOST_FLOWERS}]; uniform float time;
out vec3 normal; out vec2 st; out vec3 outer; out vec3 inner; flat out float ring; out float up; out float wake;
float R;
float pick(float a, float b, float c, float d, float e, float f) {
  return R < 0.5 ? a : R < 1.5 ? b : R < 2.5 ? c : R < 3.5 ? d : R < 4.5 ? e : f;
}
vec3 shape(vec2 s, float open, float rnd) {
  float t = s.y;
  float reach = pick(1.0, 0.94, 0.8, 0.6, 0.34, 0.2) * (0.95 + 0.1 * rnd);
  float wide = pick(0.34, 0.31, 0.26, 0.19, 0.02, 0.07);
  float start = mix(pick(1.12, 1.2, 1.3, 1.36, 1.4, 1.4), pick(0.02, 0.26, 0.54, 0.86, 1.12, 1.35) + 0.08 * (rnd - 0.5), open);
  float curl = mix(0.86, pick(0.72, 0.74, 0.76, 0.62, 0.2, 0.2), open);
  float grow = mix(0.8, 1.0, open);
  float a = start + curl * t;
  float r = (sin(a) - sin(start)) / curl, z = (cos(start) - cos(a)) / curl;
  float w = wide * pow(max(sin(3.14159 * pow(t, 0.82)), 0.0), 0.62) * (1.0 - 0.1 * t) * mix(1.2, 1.0, open);
  if (R > 3.5) w = wide * (0.6 + 0.4 * t);
  float cup = s.x * s.x * w * mix(1.1, 0.5, open);
  float side = s.x * w;
  // Petals wrap round the bud when it is closed.
  r = r * reach - sin(a) * cup + 0.035; z = z * reach + cos(a) * cup;
  return vec3(r, side, z) * grow;
}
void main() {
  int i = int(petal.x); R = petal.y; ring = petal.y; vec4 f = place[i];
  float own = clamp(f.w * 1.3 - (3.0 - min(R, 3.0)) * 0.06 - petal.w * 0.08, 0.0, 1.12);
  float breathe = own + 0.018 * sin(time * 1.1 + petal.z * 2.0 + f.x);
  vec3 p = shape(spot, breathe, petal.w);
  vec3 dx = shape(spot + vec2(0.02, 0), breathe, petal.w) - shape(spot - vec2(0.02, 0), breathe, petal.w);
  vec3 dy = shape(spot + vec2(0, 0.012), breathe, petal.w) - shape(spot - vec2(0, 0.012), breathe, petal.w);
  vec3 n = normalize(cross(dy, dx) + vec3(0, 0, 1e-5)); if (n.z < 0.0 && R < 0.5) n = -n;
  float a = petal.z, c = cos(a), s = sin(a);
  p.xy = mat2(c, s, -s, c) * p.xy; n.xy = mat2(c, s, -s, c) * n.xy;
  float k = tiltBack[i], ck = cos(k), sk = sin(k);
  // Leaned back a little, so the cup of the flower can be seen.
  vec3 v = vec3(p.x, p.y * ck - p.z * sk, p.y * sk + p.z * ck);
  normal = vec3(n.x, n.y * ck - n.z * sk, n.y * sk + n.z * ck);
  st = spot; outer = tip[i]; inner = base[i]; up = p.z; wake = own;
  vec2 at = f.xy;
  if (floats > 0.5) at += vec2(sin(time * 0.6 + f.x), cos(time * 0.5 + f.y)) * 1.6 + vec2(0, texture(waves, vec2(f.x / size.x, 1.0 - f.y / size.y)).r * -3.0);
  at += v.xy * f.z;
  gl_Position = vec4(at.x / size.x * 2.0 - 1.0, 1.0 - at.y / size.y * 2.0, -v.z * 0.2 - float(i) * 0.001, 1.0);
}`;

const FRAGMENT = `
in vec3 normal; in vec2 st; in vec3 outer; in vec3 inner; flat in float ring; in float up; in float wake; out vec4 color;
uniform vec3 sun; uniform float night;
void main() {
  vec3 l = normalize(vec3(-0.46, -0.62, 0.7)), n = normalize(normal);
  float front = n.z < 0.0 ? -1.0 : 1.0; n *= front;
  if (ring > 3.5) {
    vec3 gold = ring > 4.5 ? vec3(0.86, 0.78, 0.24) : mix(vec3(0.98, 0.7, 0.12), vec3(1.0, 0.92, 0.5), smoothstep(0.6, 1.0, st.y));
    float d = 0.55 + 0.6 * clamp(dot(n, l), 0.0, 1.0);
    color = vec4(gold * d * mix(1.0, 0.85, night), 1.0) * smoothstep(0.0, 0.35, wake); if (color.a < 0.5) discard; color.a = 1.0; return;
  }
  float t = st.y;
  vec3 c = mix(inner, outer, smoothstep(0.12, 0.98, t + 0.12 * abs(st.x)));
  c = mix(c, vec3(1.0, 0.95, 0.7), 0.4 * smoothstep(0.28, 0.0, t));
  float vein = 0.5 + 0.5 * cos(st.x * 24.0 * (1.0 - 0.35 * t));
  c *= 0.93 + 0.07 * vein;
  float wrap = clamp((dot(n, l) + 0.7) / 1.7, 0.0, 1.0);
  float through = pow(clamp(dot(-n, l) * 0.6 + 0.5, 0.0, 1.0), 2.0) * (0.35 + 0.65 * t);
  vec3 lit = c * (0.34 + 0.86 * wrap);
  lit += c * outer * through * 0.42 * sun;
  // Shade gathers deep between the petals.
  float deep = smoothstep(0.0, 0.42, t) * (0.72 + 0.09 * ring);
  lit *= mix(0.5, 1.0, clamp(deep + 0.18, 0.0, 1.0));
  float shine = pow(clamp(dot(n, normalize(l + vec3(0, 0, 1))), 0.0, 1.0), 28.0);
  lit += sun * shine * 0.22;
  lit += outer * pow(1.0 - n.z, 3.0) * 0.28;
  lit += sun * smoothstep(0.7, 1.0, abs(st.x)) * 0.1 * t;
  lit = mix(lit, lit * vec3(0.78, 0.82, 1.1) + outer * 0.16, night);
  color = vec4(lit, 1.0);
}`;

export interface Bloom {
  x: number;
  y: number;
  /** How far the longest petals reach, in page pixels. */
  reach: number;
  open: number;
  /** 0 is seen from above, 1.5 from the side. */
  lean: number;
  tip: [number, number, number];
  base: [number, number, number];
}

export function makeFlowers(gl: GL) {
  const paint = program(gl, VERTEX, FRAGMENT);
  const box = gl.createVertexArray();
  gl.bindVertexArray(box);

  const spots: number[] = [];
  const order: number[] = [];
  for (let r = 0; r <= ROWS; r++) {
    for (let c = 0; c <= COLS; c++) {
      spots.push((c / COLS) * 2 - 1, r / ROWS);
      if (r < ROWS && c < COLS) {
        const a = r * (COLS + 1) + c;
        order.push(a, a + 1, a + COLS + 1, a + 1, a + COLS + 2, a + COLS + 1);
      }
    }
  }
  const mesh = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, mesh);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(spots), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const index = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(order), gl.STATIC_DRAW);

  const petals: number[] = [];
  const perFlower = RINGS.reduce((a, b) => a + b, 0);
  for (let f = 0; f < MOST_FLOWERS; f++) {
    RINGS.forEach((many, ring) => {
      for (let i = 0; i < many; i++) {
        const odd = Math.sin((f * 31 + ring * 7 + i) * 12.9898) * 43758.5453;
        const rnd = odd - Math.floor(odd);
        petals.push(f, ring, ((i + ring * 0.5) / many) * Math.PI * 2 + (rnd - 0.5) * 0.12, rnd);
      }
    });
  }
  const each = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, each);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(petals), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
  gl.vertexAttribDivisor(1, 1);
  gl.bindVertexArray(null);

  return {
    draw(
      blooms: Bloom[],
      view: { w: number; h: number; time: number; night: number; sun: [number, number, number]; waves?: WebGLTexture }
    ) {
      if (!blooms.length) return;
      paint.use();
      gl.bindVertexArray(box);
      gl.enable(gl.DEPTH_TEST);
      gl.uniform2f(paint.at("size"), view.w, view.h);
      gl.uniform1f(paint.at("time"), view.time);
      gl.uniform1f(paint.at("night"), view.night);
      gl.uniform3fv(paint.at("sun"), view.sun);
      gl.uniform1f(paint.at("floats"), view.waves ? 1 : 0);
      if (view.waves) bind(gl, 0, view.waves, paint.at("waves"));
      gl.uniform4fv(paint.at("place"), blooms.flatMap((b) => [b.x, b.y, b.reach, b.open]));
      gl.uniform1fv(paint.at("tiltBack"), blooms.map((b) => b.lean));
      gl.uniform3fv(paint.at("tip"), blooms.flatMap((b) => b.tip));
      gl.uniform3fv(paint.at("base"), blooms.flatMap((b) => b.base));
      gl.drawElementsInstanced(gl.TRIANGLES, order.length, gl.UNSIGNED_SHORT, 0, perFlower * blooms.length);
      gl.disable(gl.DEPTH_TEST);
      gl.bindVertexArray(null);
    },
  };
}
