import { FULL, makeGrain, program, QUICK_NOISE, type GL, type Scene } from "@/lib/gl/kit";

/** A whole night: stars, northern lights, clouds, hills, and a moon that leaves a trail. */
const SKY = `
in vec2 uv; out vec4 color;
uniform vec2 size; uniform float time, slept, reach; uniform vec2 hub; uniform vec2 moon; uniform float ring, moonSize, glow;
${QUICK_NOISE}
float stars(vec2 p, float scale, float rare) {
  vec2 g = p / scale, i = floor(g), f = fract(g) - 0.5; float h = hash(i);
  if (h < rare) return 0.0;
  vec2 o = (hash2(i + 3.0) - 0.5) * 0.7; float d = length(f - o) * scale;
  float big = 0.45 + 1.0 * pow(hash(i + 9.0), 5.0);
  float blink = 0.62 + 0.38 * sin(time * (0.8 + 2.4 * hash(i + 5.0)) + h * 90.0);
  vec2 q = abs(f - o) * scale;
  float rays = big > 1.05 ? exp(-min(q.x, q.y) * 2.4) * exp(-max(q.x, q.y) * 0.42) * 0.6 : 0.0;
  return (smoothstep(big + 0.6, big - 0.4, d) + exp(-d * 0.95) * 0.22 * big + rays) * blink;
}
float ridge(float x, float seed) { return fbm(vec2(x * 0.011 + seed, seed)) * 0.7 + 0.3 * vnoise(vec2(x * 0.05, seed)); }
void main() {
  vec2 p = vec2(uv.x, 1.0 - uv.y) * size; float y = p.y / size.y;
  vec3 c = mix(vec3(0.045, 0.04, 0.16), vec3(0.17, 0.13, 0.4), smoothstep(0.0, 0.85, y));
  c = mix(c, vec3(0.42, 0.24, 0.56), smoothstep(0.55, 1.05, y) * 0.5);
  // The Milky Way, a slanting band of dust.
  vec2 r = mat2(0.82, 0.57, -0.57, 0.82) * (p - size * vec2(0.5, 0.3)) * 0.011;
  float dust = fbm(r * vec2(1.0, 2.1) + 7.0);
  float band = exp(-r.y * r.y * 1.1) * smoothstep(0.3, 0.8, dust);
  c += band * mix(vec3(0.24, 0.2, 0.52), vec3(0.56, 0.36, 0.6), dust) * 0.55;
  float lots = stars(p, 13.0, 0.72) * 0.5 + stars(p + 40.0, 29.0, 0.6) + stars(p + 90.0, 61.0, 0.5);
  c += vec3(0.88, 0.92, 1.0) * lots * smoothstep(1.0, 0.6, y) * (0.75 + band);

  // Northern lights grow with the hours slept.
  float light = 0.0; vec3 hue = vec3(0);
  for (int i = 0; i < 3; i++) {
    float s = float(i);
    float x = p.x * 0.0068 + s * 2.3;
    float line = 0.3 + s * 0.085 + 0.11 * sin(x * 1.7 + time * 0.13 + s) + 0.1 * (fbm(vec2(x * 1.4 - time * 0.05, s * 3.0 + time * 0.03)) - 0.5);
    float up = line - y;
    float folds = 0.45 + 0.75 * vnoise(vec2(p.x * 0.055 + 3.0 * sin(x * 2.0 + time * 0.1), time * 0.22 + s * 5.0));
    float veil = smoothstep(-0.018, 0.012, up) * exp(-max(up, 0.0) * (7.0 + 3.0 * s)) * folds;
    hue += veil * mix(vec3(0.2, 0.98, 0.68), vec3(0.64, 0.32, 1.0), clamp(up * 5.2 + 0.12 * s, 0.0, 1.0));
    light += veil;
  }
  c += hue * (0.16 + 0.44 * reach);

  // A shooting star now and then.
  float turn = floor(time / 6.5), at = fract(time / 6.5) * 6.5;
  if (at < 1.0) {
    vec2 from = vec2(0.25 + 0.7 * hash(vec2(turn, 1.0)), 0.04 + 0.2 * hash(vec2(turn, 2.0))) * size;
    vec2 way = normalize(vec2(-0.86, 0.42)); vec2 q = p - from - way * at * 230.0;
    float back = -dot(q, way), off = abs(dot(q, vec2(-way.y, way.x)));
    c += vec3(0.95, 0.97, 1.0) * smoothstep(74.0, 0.0, back) * step(0.0, back) * exp(-off * 1.7) * sin(at * 3.14159) * 1.2;
  }

  vec2 d = p - moon; float far = length(d) / moonSize;
  // Soft clouds, lit where they pass the moon.
  float cloud = smoothstep(0.5, 0.92, fbm(vec2(p.x * 0.0085 - time * 0.022, p.y * 0.021 + 3.0))) * smoothstep(0.24, 0.5, y) * smoothstep(1.05, 0.7, y);
  c = mix(c, vec3(0.42, 0.36, 0.72) + vec3(0.5, 0.42, 0.3) * exp(-far * 0.38), cloud * 0.3);
  c += vec3(1.0, 0.86, 0.6) * (exp(-far * 0.62) * 0.62 + exp(-far * 0.2) * 0.13) * glow;

  // Quieter sky behind the words, so they stay easy to read.
  c *= 1.0 - 0.42 * smoothstep(104.0, 60.0, p.y);
  if (ring > 0.0) { vec2 b = (p - hub + vec2(0.0, ring * 0.12)) / (ring * vec2(0.92, 0.4)); c *= 1.0 - 0.66 * exp(-dot(b, b)); }

  // The path of the moon, and the part already travelled.
  if (ring > 0.0) {
    vec2 a = p - hub; float off = abs(length(a) - ring), angle = 1.0 - atan(-a.y, a.x) / 3.14159;
    bool above = a.y < 0.0;
    if (!above) { vec2 end = vec2(a.x < 0.0 ? -ring : ring, 0.0); off = length(a - end); angle = a.x < 0.0 ? 0.0 : 1.0; }
    c = mix(c, vec3(0.78, 0.76, 1.0), smoothstep(4.6, 3.4, off) * 0.2);
    float gone = smoothstep(slept + 0.004, slept - 0.004, angle) * step(0.002, slept);
    float t = angle / max(slept, 0.01);
    vec3 warm = mix(vec3(0.45, 0.42, 1.0), mix(vec3(0.86, 0.56, 1.0), vec3(1.0, 0.86, 0.56), smoothstep(0.55, 1.0, t)), smoothstep(0.0, 0.55, t));
    float flow = 0.8 + 0.3 * sin(angle * 46.0 - time * 3.2);
    c = mix(c, warm * 1.08, smoothstep(4.8, 3.2, off) * gone);
    c += warm * (exp(-off * 0.16) * 0.42 * flow + exp(-off * 0.8) * 0.22) * gone;
    // Star dust drifting off the trail.
    vec2 g = vec2(angle * 74.0 - time * 0.55, (length(a) - ring) / 7.0 + time * 0.16); vec2 i = floor(g), f = fract(g) - 0.5;
    float speck = smoothstep(0.2, 0.02, length(f - (hash2(i) - 0.5) * 0.6)) * step(0.62, hash(i + 2.0)) * (0.5 + 0.5 * sin(time * 4.0 + hash(i) * 40.0));
    c += vec3(1.0, 0.92, 0.78) * speck * exp(-off * 0.085) * gone * t * (above ? 1.0 : 0.0) * 1.1;
  }

  // Hills along the bottom.
  float h1 = size.y * (1.0 - 0.16 - 0.17 * ridge(p.x, 2.0)), h2 = size.y * (1.0 - 0.05 - 0.17 * ridge(p.x * 1.3, 9.0));
  c = mix(c, mix(vec3(0.2, 0.15, 0.42), vec3(0.32, 0.22, 0.52), smoothstep(h1 + 40.0, h1, p.y)), smoothstep(h1 - 0.8, h1 + 0.8, p.y));
  float trees = h2 - 9.0 * pow(1.0 - abs(fract(p.x * 0.085 + 0.4 * hash(vec2(floor(p.x * 0.085), 1.0))) * 2.0 - 1.0), 1.4) * (0.4 + hash(vec2(floor(p.x * 0.085), 4.0)));
  c = mix(c, vec3(0.085, 0.07, 0.22), smoothstep(trees - 0.7, trees + 0.7, p.y));
  c += vec3(0.5, 0.46, 0.8) * smoothstep(0.3, 0.8, fbm(vec2(p.x * 0.01 + time * 0.03, p.y * 0.05))) * exp(-abs(p.y - h1 - 12.0) * 0.06) * 0.22;

  // The moon itself: a lit ball with seas and craters.
  if (far < 1.05) {
    vec2 m = d / moonSize; float z = sqrt(max(0.0, 1.0 - dot(m, m))); vec3 n = vec3(m, z);
    vec2 s = m / (0.62 + 0.38 * z) + vec2(slept * 1.2, 0.0);
    float seas = smoothstep(0.42, 0.7, fbm(s * 1.7 + 11.0));
    vec2 dent = vec2(0); float rims = 0.0;
    for (int k = 0; k < 2; k++) {
      float scale = k == 0 ? 2.3 : 4.7; vec2 g = s * scale + float(k) * 5.0, i = floor(g), f = fract(g) - 0.5;
      vec2 o = f - (hash2(i) - 0.5) * 0.4; float rad = 0.16 + 0.2 * hash(i + 4.0), e = length(o) / rad;
      if (hash(i + 7.0) > 0.35 && e < 1.5) { dent += normalize(o + 1e-4) * (smoothstep(0.35, 0.85, e) * smoothstep(1.02, 0.9, e) * -0.62 + smoothstep(0.95, 1.05, e) * smoothstep(1.4, 1.1, e) * 0.42); rims += smoothstep(1.0, 0.4, e) * 0.13; }
    }
    n = normalize(vec3(n.xy + dent * 0.62, n.z));
    float lit = clamp(dot(n, normalize(vec3(-0.5, -0.45, 0.76))), 0.0, 1.0);
    vec3 face = mix(vec3(1.0, 0.95, 0.8), vec3(0.72, 0.66, 0.62), seas * 0.62 + rims);
    face *= 0.84 + 0.3 * fbm(s * 9.0);
    face *= 0.5 + 0.86 * lit;
    face += vec3(1.0, 0.86, 0.6) * pow(1.0 - z, 3.0) * 0.4;
    c = mix(c, face, smoothstep(1.02, 0.97, far) * glow);
  }
  c += (hash(p + fract(time)) - 0.5) * 0.012;
  color = vec4(c, 1.0);
}`;

export interface SkyScene extends Scene {
  /** Where the moon's path lies inside the card, in page pixels. */
  setPath(path: { x: number; y: number; ring: number; moon: number }): void;
  /** 0 to 1 along the path. */
  setSlept(slept: number): void;
}

export function makeSky(gl: GL): SkyScene {
  const sky = program(gl, FULL, SKY);
  const grain = makeGrain(gl);
  const empty = gl.createVertexArray();
  let w = 1;
  let h = 1;
  let time = 9;
  let path = { x: 0, y: 0, ring: 0, moon: 20 };
  let goal = 0;
  let at = -1;
  let v = 0;
  return {
    setPath(next) {
      path = next;
    },
    setSlept(next) {
      goal = next;
      if (at < 0) at = next;
    },
    resize(nw, nh) {
      w = nw;
      h = nh;
    },
    frame(dt) {
      time += dt;
      v += ((goal - at) * 210 - v * 23) * dt;
      at = Math.max(0, Math.min(1, at + v * dt));
      const a = Math.PI * (1 - at);
      gl.bindVertexArray(empty);
      grain.paint();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      sky.use();
      grain.bind(sky);
      gl.uniform2f(sky.at("size"), w, h);
      gl.uniform1f(sky.at("time"), time);
      gl.uniform1f(sky.at("slept"), at);
      gl.uniform1f(sky.at("reach"), Math.min(1, at * 1.5));
      gl.uniform2f(sky.at("hub"), path.x, path.y);
      gl.uniform1f(sky.at("ring"), path.ring);
      gl.uniform1f(sky.at("moonSize"), path.moon);
      gl.uniform1f(sky.at("glow"), path.ring > 0 ? 1 : 0);
      gl.uniform2f(sky.at("moon"), path.x + Math.cos(a) * path.ring, path.y - Math.sin(a) * path.ring);
      gl.bindVertexArray(empty);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindVertexArray(null);
    },
    dispose() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
