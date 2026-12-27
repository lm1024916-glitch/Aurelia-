import { NOISE, QUICK_NOISE } from "@/lib/gl/kit";

/** Page pixels (y down) to the screen, and to a picture's own coordinates. */
const PLACE = `
uniform vec2 size;
vec4 toScreen(vec2 p, float z) { return vec4(p.x / size.x * 2.0 - 1.0, 1.0 - p.y / size.y * 2.0, z, 1.0); }
vec2 toPicture(vec2 p) { return vec2(p.x / size.x, 1.0 - p.y / size.y); }
`;

/** One step of a real wave: every spot is pulled towards its neighbours. */
export const WAVES = `
in vec2 uv; out vec4 color;
uniform sampler2D waves; uniform vec2 cell; uniform vec2 size;
uniform vec4 touches[12]; uniform int count;
void main() {
  vec4 s = texture(waves, uv);
  float around = 0.25 * (texture(waves, uv + vec2(cell.x, 0)).r + texture(waves, uv - vec2(cell.x, 0)).r
    + texture(waves, uv + vec2(0, cell.y)).r + texture(waves, uv - vec2(0, cell.y)).r);
  float speed = (s.g + (around - s.r) * 1.25) * 0.978;
  float height = (s.r + speed) * 0.998;
  vec2 p = vec2(uv.x, 1.0 - uv.y) * size;
  for (int i = 0; i < count; i++) {
    float d = distance(p, touches[i].xy) / touches[i].z;
    if (d < 1.0) height -= (0.5 + 0.5 * cos(d * 3.14159)) * touches[i].w;
  }
  color = vec4(height, speed, 0, 1);
}`;

/** The dancing light lines on the bottom, as one repeating tile. */
export const CAUSTICS = `
in vec2 uv; out vec4 color; uniform float time;
${NOISE}
float cells(vec2 p, float n, float t) {
  p *= n; vec2 i = floor(p), f = fract(p); float a = 9.0, b = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y); vec2 o = hash2(mod(i + g, n) + n);
    o = 0.5 + 0.42 * sin(t + 6.2831 * o);
    float d = length(g + o - f);
    if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  return b - a;
}
void main() {
  vec2 p = uv + 0.03 * vec2(sin(6.2831 * uv.y * 2.0 + time * 0.7), cos(6.2831 * uv.x * 2.0 + time * 0.6));
  float big = pow(1.0 - smoothstep(0.0, 0.34, cells(p, 5.0, time * 0.9)), 2.6);
  float fine = pow(1.0 - smoothstep(0.0, 0.3, cells(p + 0.37, 8.0, time * 1.2 + 4.0)), 3.0);
  color = vec4(big, fine, 0, 1);
}`;

/** Pebbles and sand, painted once. Alpha keeps how high each spot stands. */
export const BED = `
in vec2 uv; out vec4 color;
uniform vec2 size; uniform vec3 stoneA, stoneB, sand;
${NOISE}
vec4 pebbles(vec2 p) {
  vec2 i = floor(p), f = fract(p); float a = 9.0, b = 9.0; vec2 id = vec2(0), to = vec2(0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y); vec2 o = g + 0.5 + 0.3 * (hash2(i + g) - 0.5) * 2.0 - f;
    float turn = hash(i + g + 8.8) * 3.14; vec2 s = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * o;
    float d = length(s * vec2(0.86, 1.16)) * (0.88 + 0.3 * hash(i + g + 1.9));
    if (d < a) { b = a; a = d; id = i + g; to = o; } else if (d < b) b = d;
  }
  float gap = min((b - a) * 1.5, (0.56 - a) * 2.2);
  return vec4(smoothstep(0.0, 0.5, gap), hash(id + 3.3), to);
}
vec3 layer(vec2 p, float scale, inout float high, vec3 under) {
  vec4 s = pebbles(p / scale + fbm(p / scale * 0.7) * 0.35);
  float grain = fbm(p * 0.22 + s.y * 40.0);
  vec3 tone = mix(stoneA, stoneB, s.y) * (0.72 + 0.5 * hash(vec2(s.y, 9.1)));
  tone = mix(tone, tone * vec3(1.12, 0.96, 0.84), hash(vec2(s.y, 2.7)));
  tone *= 0.72 + 0.5 * grain;
  vec3 n = normalize(vec3(-s.zw * 1.5 * (1.3 - s.x), 0.8));
  float lit = clamp(dot(n, normalize(vec3(-0.5, -0.65, 0.8))), 0.0, 1.0);
  tone *= 0.5 + 0.72 * lit;
  tone += pow(lit, 14.0) * 0.1;
  float there = step(0.36, hash(vec2(s.y, 5.5))) * smoothstep(0.02, 0.2, s.x);
  high = mix(high, 0.35 + 0.65 * s.x, there);
  return mix(under * 0.86, tone, there);
}
void main() {
  vec2 p = vec2(uv.x, 1.0 - uv.y) * size;
  float high = 0.1;
  vec3 c = sand * (0.62 + 0.55 * fbm(p * 0.06)) * (0.86 + 0.28 * vnoise(p * 0.9));
  c = layer(p + 40.0, 13.0, high, c);
  c = layer(p, 27.0, high, c);
  c = layer(p + 180.0, 48.0, high, c);
  color = vec4(c, high);
}`;

/** Big rocks standing out of the water in two corners, painted once. */
export const SHORE = `
in vec2 uv; out vec4 color;
uniform vec2 size; uniform vec3 rock, moss, sun; uniform vec4 rocks[9];
${NOISE}
float high(vec2 p) {
  float h = 0.0;
  float rough = fbm(p * 0.022);
  for (int i = 0; i < 9; i++) {
    vec4 r = rocks[i]; if (r.z <= 0.0) continue;
    vec2 q = (p - r.xy) / r.z; float a = r.w; q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q; q.y *= 1.32;
    float d = length(q) + (rough - 0.5) * 0.55;
    h = max(h, sqrt(max(0.0, 1.0 - d * d)) * r.z);
  }
  return h + (h > 0.0 ? (fbm(p * 0.09) - 0.5) * 5.0 + (vnoise(p * 0.6) - 0.5) * 0.8 : 0.0);
}
void main() {
  vec2 p = vec2(uv.x, 1.0 - uv.y) * size;
  float h = high(p);
  vec3 n = normalize(vec3(h - high(p + vec2(1.2, 0)), h - high(p + vec2(0, 1.2)), 1.7));
  float lit = clamp(dot(n, normalize(vec3(-0.45, -0.7, 0.75))), 0.0, 1.0);
  float grain = fbm(p * 0.11 + 9.0);
  vec3 c = rock * (0.55 + 0.75 * grain) * (0.86 + 0.28 * vnoise(p * 1.3));
  float green = smoothstep(0.42, 0.62, fbm(p * 0.035 + 20.0) + n.z * 0.12) * smoothstep(6.0, 20.0, h);
  c = mix(c, moss * (0.55 + 0.9 * vnoise(p * 0.8)) , green * 0.92);
  c *= 0.24 + 1.05 * lit;
  c += sun * pow(lit, 22.0) * 0.18 * (1.0 - green);
  // Wet and dark along the waterline.
  float wet = 1.0 - smoothstep(3.0, 15.0, h);
  c *= mix(1.0, 0.42, wet);
  color = vec4(c, 1.0) * smoothstep(0.0, 5.0, h);
}`;

/** Everything under and on the water, put together with light. */
export const WATER = `
in vec2 uv; out vec4 color;
uniform sampler2D waves, bed, fish, shore, caustics;
uniform vec2 size, cell; uniform float time, night;
uniform vec3 shallow, deep, sun, sky; uniform vec4 pads[8]; uniform vec4 lights[3]; uniform vec3 lamp;
${QUICK_NOISE}
float wave(vec2 q) { return texture(waves, q).r; }
vec2 ripple(vec2 p) {
  float t = time;
  vec2 g = vec2(0);
  vec2 d; float k, a;
  d = vec2(0.8, 0.6); k = 0.045; a = 0.055; g += d * cos(dot(p, d) * k + t * 1.1 + 1.6 * sin(p.y * 0.012)) * a;
  d = vec2(-0.6, 0.8); k = 0.071; a = 0.045; g += d * cos(dot(p, d) * k - t * 1.35 + 1.4 * sin(p.x * 0.014)) * a;
  d = vec2(0.2, -1.0); k = 0.13; a = 0.03; g += d * cos(dot(p, d) * k + t * 1.9 + 2.0 * vnoise(p * 0.02)) * a;
  d = vec2(1.0, 0.1); k = 0.19; a = 0.022; g += d * cos(dot(p, d) * k - t * 2.3 + 2.6 * vnoise(p * 0.025 + 5.0)) * a;
  return g;
}
void main() {
  vec2 p = vec2(uv.x, 1.0 - uv.y) * size;
  float l = wave(uv - vec2(cell.x, 0)), r = wave(uv + vec2(cell.x, 0));
  float up = wave(uv + vec2(0, cell.y)), dn = wave(uv - vec2(0, cell.y));
  float here = wave(uv);
  vec2 slope = vec2(r - l, dn - up) * 0.9;
  vec2 tilt = clamp(slope, -1.4, 1.4) + ripple(p);
  float focus = clamp((l + r + up + dn - 4.0 * here) * 1.5, -0.6, 1.4);

  // Deeper towards the lower right and the middle.
  vec2 c = uv - vec2(0.56, 0.42);
  float depth = smoothstep(0.95, 0.05, length(c * vec2(1.05, 1.25))) * 0.85 + 0.15;
  depth *= 0.78 + 0.44 * vnoise(p * 0.008);

  // Light bends through the surface, so the bottom sways.
  vec2 bend = vec2(tilt.x, -tilt.y) / size * (16.0 + 26.0 * depth);
  vec4 floorAt = texture(bed, uv + bend);
  vec2 under = p + vec2(tilt.x, tilt.y) * 24.0;

  // Shadows on the bottom, slid away from the sun.
  vec2 fall = vec2(16.0, 24.0) * (0.55 + depth * 0.7) / size * vec2(1, -1);
  float shade = 0.0;
  for (int i = 0; i < 5; i++) {
    float a = float(i) * 1.2566;
    shade += texture(fish, uv + bend - fall + vec2(cos(a), sin(a)) * 4.0 / size).a * 0.2;
  }
  float cover = 0.0, rim = 0.0;
  for (int i = 0; i < 8; i++) {
    if (pads[i].z <= 0.0) continue;
    float d = distance(under - vec2(18.0, 27.0) * (0.55 + depth * 0.6), pads[i].xy) / pads[i].z;
    cover = max(cover, 1.0 - smoothstep(0.72, 1.18, d));
    float e = distance(p, pads[i].xy) / pads[i].z;
    rim += (1.0 - smoothstep(0.0, 0.14, abs(e - 1.0))) * 0.5;
  }
  cover = max(cover, texture(shore, uv + bend - fall * 1.3).a * 0.85);
  float lit = (1.0 - 0.62 * cover) * (1.0 - 0.5 * shade);

  // Dancing light, with the colours split a little like in a real pool.
  vec2 q = under / 300.0 + vec2(time * 0.006, 0.0);
  vec2 split = vec2(0.0045, 0.003);
  vec3 dance = vec3(texture(caustics, q - split).r, texture(caustics, q).r, texture(caustics, q + split).r);
  dance += 0.5 * vec3(texture(caustics, q * 1.7 + 0.3 - split).g, texture(caustics, q * 1.7 + 0.3).g, texture(caustics, q * 1.7 + 0.3 + split).g);
  float canopy = smoothstep(0.25, 0.75, fbm(p * 0.0055 + vec2(time * 0.02, 4.0)));
  float power = mix(1.0, 0.36, night) * (0.45 + 0.85 * canopy) * (1.0 - depth * 0.42);
  vec3 light = sun * (dance * power + max(focus, 0.0) * 1.2) * lit * 0.7;

  vec3 seen = floorAt.rgb * (mix(0.72, 0.42, night) * lit * (0.75 + 0.35 * canopy) + light * (0.75 + floorAt.a * 0.8));
  // Water keeps red first, then green: the deeper, the bluer.
  vec3 keep = exp(-depth * (1.0 - shallow) * vec3(3.1, 2.1, 1.9));
  seen = mix(deep * (0.55 + 0.5 * lit), seen * keep * 1.35, exp(-depth * 1.05));
  seen += shallow * light * 0.11;

  // The fish, lit by the same light.
  vec2 near = vec2(tilt.x, -tilt.y) / size * 10.0;
  vec4 koi = texture(fish, uv + near);
  vec3 coat = koi.rgb * (mix(0.86, 0.7, night) + 0.42 * light);
  coat = mix(coat, deep * koi.a, 0.1 + 0.1 * depth);
  seen = seen * (1.0 - koi.a) + coat;

  // Soft shafts of light through the water.
  float along = dot(p, normalize(vec2(1.0, -0.62)));
  float shaft = smoothstep(0.42, 0.9, vnoise(vec2(along * 0.013 + time * 0.03, time * 0.05)) * 0.6 + vnoise(vec2(along * 0.034 - time * 0.04, 3.0)) * 0.4);
  seen += sun * shaft * (0.17 - 0.07 * night) * smoothstep(1.1, 0.0, length(uv - vec2(0.15, 1.0)));

  // The surface: sky, clouds and sun on every small wave.
  vec3 n = normalize(vec3(-tilt * 0.85, 1.0));
  float fresnel = 0.035 + 0.75 * pow(1.0 - n.z, 1.15);
  vec2 look = p * 0.0042 + n.xy * 1.7;
  float cloud = smoothstep(0.38, 0.78, fbm(look + vec2(time * 0.012, 0.0)));
  vec3 above = mix(sky * 0.75, mix(sky, sun, 0.55) * 1.15, cloud);
  seen = mix(seen, above, clamp(fresnel + cloud * mix(0.13, 0.07, night), 0.0, 0.75));
  vec3 toSun = normalize(vec3(-0.36, -0.5, 1.0));
  vec3 halfway = normalize(toSun + vec3(0, 0, 1));
  float glint = pow(max(dot(n, halfway), 0.0), 190.0);
  seen += sun * glint * 0.6 * (0.55 + 0.6 * canopy);
  seen += sun * clamp(slope.x * -0.35 + slope.y * -0.5, 0.0, 0.7);

  // The moon looks back up from the night water.
  vec2 m = (p - vec2(size.x * 0.36, size.y * 0.52)) / 27.0 + tilt * vec2(0.9, 1.5) + 0.06 * sin(p.y * 0.35 + time * 2.0);
  float face = smoothstep(1.06, 0.88, length(m)) * (0.62 + 0.38 * fbm(m * 1.7 + 4.0)) * (0.94 + 0.06 * sin(p.y * 0.5 + time * 1.4));
  seen += night * vec3(0.92, 0.94, 1.0) * (face * 0.6 + 0.2 * exp(-dot(m, m) * 0.16));

  // Lanterns throw warm light on the water around them.
  for (int i = 0; i < 3; i++) {
    if (lights[i].z <= 0.0) continue;
    vec2 d = p - lights[i].xy;
    float glow = exp(-length(d) / 62.0) * lights[i].z;
    float streak = exp(-abs(d.x + tilt.x * 30.0) / 9.0) * exp(-max(d.y, 0.0) / 60.0) * step(0.0, d.y);
    seen += lamp * (glow * (0.6 + 0.62 * dance.g) + streak * 0.5 * lights[i].z);
  }

  // A bright waterline where pads and rocks touch the water.
  float rock = texture(shore, uv).a;
  float line = max(rim, smoothstep(0.0, 0.5, texture(shore, uv + vec2(tilt.x, -tilt.y) * 6.0 / size + vec2(-2.5, 3.0) / size).a) * (1.0 - rock));
  seen += mix(sun, sky, 0.4) * line * 0.13;

  vec4 stone = texture(shore, uv);
  seen = seen * (1.0 - stone.a) + stone.rgb * (1.0 + 0.0 * night);
  vec2 v = uv - 0.5;
  seen *= 1.0 - dot(v, v) * mix(0.5, 0.8, night);
  seen = seen / (1.0 + max(max(seen.r, seen.g), seen.b) * 0.12) * 1.12;
  color = vec4(seen, 1.0);
}`;

export const FISH_VERTEX = `
layout(location=0) in vec2 at; layout(location=1) in vec4 body; layout(location=2) in vec4 more;
${PLACE}
out vec4 b; out vec4 m;
void main() { b = body; m = more; gl_Position = toScreen(at, 0.0); }`;

/** b: along, across, part (0 body, 1 tail, 2 fin), coat. m: side direction, length, swim. */
export const FISH = `
in vec4 b; in vec4 m; out vec4 color;
${NOISE}
vec3 base(float k) {
  if (k < 0.5) return vec3(1.0, 0.97, 0.92);
  if (k < 1.5) return vec3(1.0, 0.5, 0.1);
  if (k < 2.5) return vec3(1.0, 0.97, 0.93);
  if (k < 3.5) return vec3(1.0, 0.76, 0.2);
  if (k < 4.5) return vec3(0.99, 0.97, 0.94);
  if (k < 5.5) return vec3(0.13, 0.13, 0.2);
  return vec3(0.96, 0.29, 0.13);
}
vec3 spots(float k) {
  if (k < 0.5) return vec3(0.93, 0.18, 0.08);
  if (k < 1.5) return vec3(1.0, 0.72, 0.3);
  if (k < 2.5) return vec3(0.97, 0.36, 0.06);
  if (k < 3.5) return vec3(1.0, 0.93, 0.66);
  if (k < 4.5) return vec3(0.9, 0.14, 0.09);
  if (k < 5.5) return vec3(1.0, 0.5, 0.1);
  return vec3(1.0, 0.95, 0.9);
}
void main() {
  float k = mod(b.w, 7.0), u = b.x, v = b.y; vec3 skin = base(k), mark = spots(k);
  float seed = b.w * 7.7;
  if (b.z < 0.5) {
    float edge = 1.0 - abs(v);
    float alpha = clamp(edge / max(fwidth(v), 0.001), 0.0, 1.0);
    float size = (k > 0.5 && k < 1.5) || (k > 2.5 && k < 3.5) ? 0.62 : 0.5;
    float blot = vnoise(vec2(u * 4.6 + seed, v * 0.9 + seed)) + 0.18 * vnoise(vec2(u * 17.0, v * 4.0 + seed));
    float on = smoothstep(size, size + 0.05, blot) * smoothstep(1.0, 0.72, abs(v));
    if (k > 3.5 && k < 4.5) on = 1.0 - smoothstep(0.05, 0.062, length(vec2((u - 0.13) * 1.0, v * 0.055)));
    vec3 c = mix(skin, mark, on);
    if (k > 1.5 && k < 2.5) c = mix(c, vec3(0.1, 0.09, 0.15), smoothstep(0.66, 0.7, vnoise(vec2(u * 7.0 + 31.0, v * 1.5 + 11.0))));
    // Scales: rows of small shining arcs, fading out at the head and belly.
    vec2 g = vec2(u * 30.0, v * 5.0); g.y += 0.5 * mod(floor(g.x), 2.0);
    vec2 f = fract(g) - vec2(0.0, 0.5);
    float arc = smoothstep(0.32, 0.5, length(f * vec2(0.62, 1.0))) * smoothstep(0.72, 0.5, length(f * vec2(0.62, 1.0)));
    float scaly = smoothstep(0.2, 0.3, u) * smoothstep(0.95, 0.4, abs(v));
    c *= 1.0 - 0.3 * arc * scaly;
    // Round like a body, not flat like paper.
    float z = sqrt(max(0.0, 1.0 - v * v));
    vec3 n = normalize(vec3(m.xy * v, z + 0.12));
    vec3 l = normalize(vec3(-0.45, -0.62, 0.72));
    float d = clamp(dot(n, l), 0.0, 1.0);
    c *= 0.4 + 0.82 * d;
    c = mix(c, c * vec3(0.55, 0.62, 0.82), pow(abs(v), 3.0) * 0.6);
    float shine = pow(clamp(dot(n, normalize(l + vec3(0, 0, 1))), 0.0, 1.0), 46.0);
    c += vec3(1.0, 0.98, 0.92) * shine * (0.42 + 0.5 * arc * scaly);
    // Back fin, gills and eyes.
    float fin = smoothstep(0.17, 0.02, abs(v + 0.05 * sin(m.w + u * 5.0))) * smoothstep(0.3, 0.36, u) * smoothstep(0.7, 0.55, u);
    c = mix(c, mix(skin, mark, 0.4) * (0.62 + 0.3 * sin(u * 190.0)), fin * 0.55);
    float gill = smoothstep(0.018, 0.0, abs(u - 0.215 + v * v * 0.05)) * smoothstep(0.15, 0.5, abs(v)) * smoothstep(1.0, 0.8, abs(v));
    c *= 1.0 - 0.4 * gill;
    vec2 e = vec2((u - 0.088) * 7.6, abs(v) - 0.66);
    float ring = length(e * vec2(1.0, 0.9));
    c = mix(c, vec3(0.86, 0.68, 0.3), smoothstep(0.24, 0.2, ring));
    c = mix(c, vec3(0.03, 0.03, 0.05), smoothstep(0.18, 0.14, ring));
    c += smoothstep(0.075, 0.03, length(e - vec2(-0.05, 0.04)));
    color = vec4(c, 1.0) * alpha;
  } else {
    // Thin fins with rays, clear enough to see the pebbles through.
    float rays = 0.5 + 0.5 * sin(v * (b.z < 1.5 ? 30.0 : 24.0) + 0.6 * sin(u * 6.0));
    float shape;
    if (b.z < 1.5) {
      float end = 0.62 + 0.36 * pow(abs(v), 1.3) + 0.018 * sin(v * 30.0);
      shape = smoothstep(end, end - 0.07, u) * smoothstep(1.0, 0.86, abs(v));
    } else {
      shape = smoothstep(1.0, 0.88, length(vec2((u - 0.45) / 0.55, v * 1.02)));
    }
    vec3 c = mix(skin, mark, k > 4.5 || (k > 0.5 && k < 1.5) ? 0.25 : 0.12) * (0.72 + 0.36 * rays);
    float alpha = shape * mix(0.92, 0.42, smoothstep(0.0, 0.9, u)) * (0.72 + 0.28 * rays);
    color = vec4(c, 1.0) * alpha;
  }
}`;

export const PAD_VERTEX = `
layout(location=0) in vec2 corner;
${PLACE}
uniform sampler2D waves; uniform vec4 pad; uniform float turn, time;
out vec2 q; out float lift;
void main() {
  lift = texture(waves, toPicture(pad.xy)).r;
  float a = turn + 0.05 * sin(time * 0.5 + turn * 3.0);
  q = corner * 1.12;
  vec2 r = mat2(cos(a), sin(a), -sin(a), cos(a)) * q;
  vec2 sway = vec2(sin(time * 0.6 + pad.x), cos(time * 0.5 + pad.y)) * 1.6;
  gl_Position = toScreen(pad.xy + sway + r * pad.z * (1.0 + clamp(lift, -0.5, 0.5) * 0.06), 0.0);
}`;

/** A lily pad: veins, a curled rim, wax shine and beads of water. */
export const PAD = `
in vec2 q; in float lift; out vec4 color;
uniform vec3 leaf, vein, sun; uniform float turn, night, seed, time;
${QUICK_NOISE}
float high(vec2 p) {
  float r = length(p), a = atan(p.y, p.x);
  float main = abs(fract(a / 6.2831 * 13.0 + 0.5 + 0.12 * sin(r * 7.0 + seed)) - 0.5) * r * 0.48;
  float h = -0.028 * exp(-main * 58.0) * smoothstep(1.0, 0.5, r);
  h += 0.013 * fbm(p * 7.0 + seed) + 0.09 * smoothstep(0.78, 1.0, r) + 0.05 * exp(-r * r * 9.0) * -1.0;
  h += 0.03 * sin(a * 6.0 + seed) * r * r;
  return h;
}
void main() {
  float r = length(q), a = atan(q.y, q.x);
  float outline = 0.965 + 0.014 * sin(a * 7.0 + seed) + 0.009 * sin(a * 17.0 + seed * 2.0);
  float px = fwidth(r) * 1.2;
  float inside = smoothstep(outline, outline - px, r);
  // The notch every lily pad has.
  float open = 0.27 * smoothstep(-0.05, 0.9, r) + 0.02;
  float side = abs(a) - open + 0.03 * sin(r * 9.0);
  inside *= max(smoothstep(0.0, px / max(r, 0.08) , side), 1.0 - step(0.05, r));
  if (inside < 0.01) discard;
  float e = 0.012, h = high(q);
  vec3 n = normalize(vec3(h - high(q + vec2(e, 0)), h - high(q + vec2(0, e)), e * 1.25));
  float cs = cos(turn), sn = sin(turn);
  n.xy = mat2(cs, sn, -sn, cs) * n.xy;
  vec3 l = normalize(vec3(-0.5, -0.66, 0.68));
  float d = clamp(dot(n, l), 0.0, 1.0);
  float main = abs(fract(a / 6.2831 * 13.0 + 0.5 + 0.12 * sin(r * 7.0 + seed)) - 0.5) * r * 0.48;
  vec3 c = mix(leaf * 1.16, leaf * 0.74, smoothstep(0.1, 1.0, r));
  c = mix(c, vein, exp(-main * 74.0) * 0.6 * smoothstep(1.0, 0.7, r));
  c *= 0.8 + 0.42 * fbm(q * 4.0 + seed * 3.0);
  c = mix(c, c * vec3(1.35, 0.86, 0.62), smoothstep(0.8, 1.0, r) * 0.55 * (0.5 + 0.5 * vnoise(vec2(a * 3.0, seed))));
  c *= 0.42 + 0.92 * d;
  vec3 half3 = normalize(l + vec3(0, 0, 1));
  c += sun * pow(clamp(dot(n, half3), 0.0, 1.0), 26.0) * 0.26;
  c += sun * smoothstep(0.93, 0.965, r) * 0.2 * d;
  // Beads of water, each with its own tiny sun.
  for (int i = 0; i < 6; i++) {
    vec2 s = hash2(vec2(seed + float(i) * 1.7, 4.2)); float w = 0.028 + 0.04 * hash(vec2(float(i), seed));
    float g = 0.9 + s.x * 4.6; vec2 at = vec2(cos(g), sin(g)) * (0.32 + 0.5 * s.y);
    vec2 b = (q - at) / w; float t = length(b);
    if (t < 1.0) {
      vec2 w2 = mat2(cs, sn, -sn, cs) * b;
      c = mix(c, c * 1.25 + 0.05, smoothstep(1.0, 0.8, t));
      c *= 1.0 - 0.35 * smoothstep(0.6, 1.0, t) * step(0.0, -w2.x - w2.y + 0.3);
      c += vec3(1.0) * smoothstep(0.32, 0.12, length(w2 - vec2(-0.38, -0.42))) * 0.95;
      c += sun * smoothstep(0.55, 0.95, dot(w2, vec2(0.6, 0.7))) * 0.3;
    }
  }
  c *= mix(1.0, 0.78, night);
  color = vec4(c, 1.0) * inside;
}`;

/** Blades of grass that grow from the shore and lean with the wind. */
export const GRASS_VERTEX = `
layout(location=0) in vec2 strip; layout(location=1) in vec4 blade; layout(location=2) in vec4 kind;
${PLACE}
uniform float time; out vec2 g; out float tone; out float bud;
vec2 along(float t) {
  float sway = sin(time * 0.9 + kind.x * 9.0 + blade.x * 0.01) * 0.07 + sin(time * 0.37 + kind.x * 3.0) * 0.06;
  float a = blade.z + (kind.z + sway) * t * t;
  return blade.xy + vec2(cos(a), sin(a)) * blade.w * t;
}
void main() {
  float t = strip.x; vec2 p = along(t), d = normalize(along(t + 0.02) - along(t - 0.02));
  float w = kind.y * pow(max(0.0, 1.0 - t), 0.7) * (0.55 + 0.45 * smoothstep(0.0, 0.25, t));
  bud = kind.w;
  if (kind.w > 0.5) w = kind.y * mix(0.28, 1.0, smoothstep(0.7, 0.74, t) * smoothstep(0.97, 0.94, t));
  g = vec2(t, strip.y); tone = kind.x;
  gl_Position = toScreen(p + vec2(-d.y, d.x) * strip.y * w, 0.0);
}`;

export const GRASS = `
in vec2 g; in float tone; in float bud; out vec4 color; uniform vec3 leaf, vein, sun; uniform float night;
void main() {
  vec3 c = mix(vein * 0.55, mix(leaf, leaf * vec3(1.5, 1.35, 0.75), tone), smoothstep(0.0, 0.9, g.x));
  float round = g.y + 0.25;
  c *= 0.7 + 0.55 * (1.0 - round * round);
  c += sun * smoothstep(0.35, 0.0, abs(g.y + 0.42)) * 0.16 * g.x;
  if (bud > 0.5 && g.x > 0.71 && g.x < 0.96) c = vec3(0.42, 0.22, 0.12) * (0.55 + 0.9 * (1.0 - round * round));
  float a = clamp((1.0 - abs(g.y)) / max(fwidth(g.y), 0.001), 0.0, 1.0);
  color = vec4(c * mix(1.0, 0.62, night), 1.0) * a;
}`;

/** Soft lights: pollen by day, fireflies by night, sparks when a flower opens. */
export const SPARK_VERTEX = `
layout(location=0) in vec4 at; layout(location=1) in vec4 tint;
${PLACE}
uniform float sharp; out vec4 t; flat out float kind;
void main() { t = tint; kind = at.w; gl_Position = toScreen(at.xy, 0.0); gl_PointSize = at.z * sharp; }`;

export const SPARK = `
in vec4 t; flat in float kind; out vec4 color;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0; float d = length(p);
  if (kind < 0.5) {
    float g = exp(-d * d * 5.0) * 0.5 + smoothstep(0.24, 0.1, d);
    color = vec4(t.rgb * g * t.a * smoothstep(1.0, 0.7, d), 0.0);
  } else if (kind < 1.5) {
    // A crumb of food.
    float a = smoothstep(0.9, 0.7, d); float l = 0.6 + 0.6 * clamp(-p.x - p.y, 0.0, 1.0);
    color = vec4(t.rgb * l, 1.0) * a * t.a;
  } else {
    // A paper lantern, lit from inside.
    vec2 q = abs(p) / vec2(0.3, 0.36); float box = pow(pow(q.x, 5.0) + pow(q.y, 5.0), 0.2);
    float body = smoothstep(1.0, 0.92, box);
    vec3 paper = mix(vec3(1.0, 0.86, 0.5), vec3(0.98, 0.42, 0.12), smoothstep(0.0, 1.1, length(p * vec2(2.4, 2.0) - vec2(0.0, 0.35))));
    paper *= 0.86 + 0.14 * smoothstep(0.1, 0.3, abs(fract(p.y * 7.0) - 0.5));
    paper = mix(paper, vec3(0.3, 0.1, 0.05), smoothstep(0.78, 0.86, q.y));
    vec3 halo = t.rgb * exp(-d * d * 4.2) * 0.62;
    color = vec4(paper * body + halo * (1.0 - body), body);
  }
}`;
