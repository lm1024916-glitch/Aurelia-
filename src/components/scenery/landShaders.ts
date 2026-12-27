import { QUICK_NOISE } from "@/lib/gl/kit";

/**
 * Everything is placed in "land units": 1200 across and 360 down, like the
 * painted picture this replaces. y grows downwards and the sky has negative y.
 */
const HILLS = `
float hill2(float x) { return 230.0 + 15.0 * sin(x * 0.0093 + 0.6) + 6.0 * sin(x * 0.021 + 2.0); }
float hill3(float x) { float d = (x - 735.0) / 185.0; return 266.0 + 38.0 * exp(-d * d) + 7.0 * sin(x * 0.0105 + 2.4) + 3.0 * sin(x * 0.027); }
float hill4(float x) { return 322.0 + 10.0 * sin(x * 0.0088 + 0.5) + 4.0 * sin(x * 0.023 + 1.0); }`;

export const LAND = `
in vec2 uv; out vec4 color;
uniform vec2 size, orb;
uniform vec4 map; // scale, left edge, orb size, top of the sky
uniform float time, night, snow, cloudy, rays, aurora, rain, mist, wind;
uniform vec3 sky1, sky2, sky3, sun, glow, cloudLit, cloudDark, haze, lake;
uniform vec3 ranges[6];
uniform vec3 hills[6];
uniform vec3 blooms[4];
${QUICK_NOISE}
${HILLS}

vec3 air(vec2 p) {
  float g = clamp((p.y - map.w) / (228.0 - map.w), 0.0, 1.0);
  vec3 c = mix(sky1, sky2, smoothstep(0.0, 0.62, g));
  c = mix(c, sky3, smoothstep(0.5, 1.0, g));
  float d = length(p - orb);
  c = mix(c, glow, (0.62 * exp(-d * 0.011) + 0.2 * exp(-d * 0.004)) * mix(1.0, 0.5, night) * (1.0 - rain * 0.7));
  return c;
}

vec3 lights(vec2 p) {
  // Curtains of northern light: bright along the lower hem, fading upwards.
  vec3 sum = vec3(0);
  float span = 228.0 - map.w;
  for (int i = 0; i < 2; i++) {
    float k = float(i);
    float hem = map.w + span * (0.36 + k * 0.17) + 34.0 * sin(p.x * 0.0062 + time * 0.09 + k * 2.4) + 46.0 * (vnoise(vec2(p.x * 0.009 + k * 9.0, time * 0.05)) - 0.5);
    float up = hem - p.y;
    float folds = 0.45 + 0.75 * vnoise(vec2(p.x * 0.055 + time * 0.12 + k * 5.0, up * 0.004)) * (0.6 + 0.6 * vnoise(vec2(p.x * 0.17 - time * 0.2, k)));
    float body = smoothstep(-26.0, 16.0, up) * exp(-max(up, 0.0) / (span * 0.17)) * (0.35 + 0.95 * vnoise(vec2(p.x * 0.006 + k * 7.0, time * 0.04)));
    vec3 tint = mix(vec3(0.28, 1.0, 0.78), vec3(0.72, 0.42, 1.0), clamp(up / (span * 0.34), 0.0, 1.0));
    sum += tint * body * folds;
  }
  return sum;
}

void main() {
  vec2 px = vec2(uv.x, 1.0 - uv.y) * size;
  vec2 p = vec2((px.x - map.y) / map.x, 360.0 - (size.y - px.y) / map.x);
  float soft = 0.75 / map.x;
  float h2 = hill2(p.x), h3 = hill3(p.x), h4 = hill4(p.x);
  float shore = 252.0;
  vec3 c = vec3(0);

  // ----- Sky and mountains, unless the hills hide them -----
  if (p.y < min(h2, h3) + 2.0) {
    c = air(p);
    float d = length(p - orb);

    if (night > 0.5) {
      float band = exp(-pow((p.x * 0.45 - p.y - 260.0) * 0.007, 2.0));
      c += vec3(0.34, 0.3, 0.6) * band * fbm(p * 0.022) * 0.55;
      for (int i = 0; i < 2; i++) {
        vec2 g = p * (0.085 + float(i) * 0.075), id = floor(g); vec2 r = hash2(id + float(i) * 17.0);
        float s = length(fract(g) - 0.2 - r * 0.6);
        float on = step(0.62, hash(id + 3.0)) * (0.45 + 0.55 * sin(time * (0.7 + r.x * 1.8) + r.y * 40.0));
        c += vec3(0.9, 0.93, 1.0) * on * exp(-s * s * (330.0 - float(i) * 120.0)) * (0.95 - float(i) * 0.3) * smoothstep(230.0, 120.0, p.y);
      }
      // A shooting star now and then.
      float turn = floor(time / 7.0), t = fract(time / 7.0) * 7.0;
      vec2 from = vec2(380.0 + 420.0 * hash(vec2(turn, 1.0)), map.w + 20.0 + 60.0 * hash(vec2(turn, 2.0))), way = normalize(vec2(1.0, 0.42));
      vec2 q = p - from - way * t * 420.0; float along = dot(q, way), side = length(q - way * along);
      c += vec3(1.0, 0.97, 0.9) * smoothstep(-95.0, 0.0, along) * step(along, 0.0) * exp(-side * side * 0.9) * smoothstep(1.0, 0.3, t);
    }
    if (aurora > 0.0) {
      vec3 a = lights(p) * aurora;
      c = night > 0.5 ? c + a * 0.8 : mix(c, 1.0 - (1.0 - c) * (1.0 - a * 0.55), 0.85);
    }
    if (rays > 0.0) {
      float an = atan(p.y - orb.y, p.x - orb.x);
      // Whole turns of the noise, so the beams meet without a line.
      float beams = smoothstep(0.42, 0.86, vnoise(vec2(an * 32.0 / 6.2831853 + 20.0, time * 0.07)) * 0.6 + vnoise(vec2(an * 64.0 / 6.2831853 + 40.0, -time * 0.05)) * 0.5);
      c += sun * beams * exp(-d * 0.0046) * rays * 0.2 * (1.0 - rain);
    }

    // The sun, or a moon with soft seas.
    float r = map.z, disc = smoothstep(r + soft, r - soft, d);
    if (d < r + 2.0) {
      vec2 m = (p - orb) / r; float z = sqrt(max(0.0, 1.0 - dot(m, m)));
      vec3 face = mix(sun, vec3(1.0), 0.55 * z);
      if (night > 0.5) {
        float seas = smoothstep(0.42, 0.7, fbm(m / (0.6 + 0.4 * z) * 1.8 + 11.0));
        face = mix(sun, vec3(0.74, 0.7, 0.72), seas * 0.55) * (0.62 + 0.5 * clamp(dot(vec3(m, z), normalize(vec3(-0.5, -0.45, 0.8))), 0.0, 1.0));
      }
      c = mix(c, face, disc * (1.0 - rain * 0.6));
    }
    c += sun * exp(-max(0.0, d - r) * 0.055) * 0.42 * (1.0 - disc) * (1.0 - rain * 0.7) * mix(1.0, 0.55, night);

    // Clouds, lit from the side the sun is on.
    vec2 q = vec2(p.x * 0.0068 + time * 0.008 * (1.0 + wind * 2.0) + 3.4, p.y * 0.0165 + 5.2);
    q += 0.22 * vec2(vnoise(q * 1.9 + 4.0), vnoise(q * 1.9 + 19.0));
    float raw = fbm(q) * 0.76 + fbm(q * 3.1 + 7.0) * 0.24;
    float cover = mix(0.485, 0.33, clamp(rain + mist * 0.35, 0.0, 1.0));
    float body = smoothstep(cover, cover + 0.13, raw);
    if (body > 0.001) {
      vec2 to = normalize(orb - p + 0.01) * vec2(0.3, 0.42);
      float edge = clamp(0.62 + (raw - fbm(q + to * 0.7) * 0.76 - 0.12) * 4.6, 0.0, 1.0);
      vec3 puff = mix(cloudDark, cloudLit, edge);
      puff += glow * exp(-d * 0.012) * 0.24 * (1.0 - night * 0.4);
      puff = mix(puff, puff * vec3(0.7, 0.73, 0.82), rain);
      c = mix(c, puff, body * clamp(cloudy + rain * 0.5, 0.0, 1.0) * smoothstep(215.0, 130.0, p.y) * 0.92);
    }

    // Three ranges, each paler the farther away it stands.
    for (int i = 0; i < 3; i++) {
      float k = float(i);
      float n = fbm(vec2(p.x * (0.0125 + k * 0.004) + k * 7.3 + 2.0, k * 4.1 + 1.0));
      float jag = 1.0 - abs(vnoise(vec2(p.x * (0.021 + k * 0.006) + k * 3.0, 6.0 + k)) * 2.0 - 1.0);
      float top = 176.0 + k * 21.0 - (n - 0.4) * mix(110.0 - k * 26.0, 165.0 - k * 34.0, snow) - jag * mix(14.0, 34.0, snow);
      float in_ = smoothstep(top - soft, top + soft, p.y);
      if (in_ > 0.0) {
        float e = p.y - top;
        vec2 s = vec2(p.x * 0.047 + k * 5.0, p.y * 0.036 + e * 0.012);
        float a = fbm(s), b = fbm(s + vec2(0.3 * clamp((orb.x - p.x) / 90.0, -1.0, 1.0), -0.24));
        float lit = clamp(0.5 + (a - b) * 3.6, 0.0, 1.0);
        vec3 rock = mix(ranges[i * 2], ranges[i * 2 + 1], lit);
        rock = mix(rock, vec3(0.97, 0.98, 1.0) * mix(0.86, 1.04, lit), snow * smoothstep(8.0, -10.0, e - 58.0 * a) * 0.9);
        rock += sun * exp(-e * 0.22) * 0.13 * (1.0 - night * 0.5);
        float fog = clamp(e / (96.0 - k * 12.0), 0.0, 1.0);
        rock = mix(rock, haze, clamp(fog * 0.72 + (2.0 - k) * 0.1 + mist * 0.3, 0.0, 0.95));
        c = mix(c, rock, in_);
      }
    }
    // Morning mist lying in the valley.
    float low = smoothstep(150.0, 236.0, p.y);
    c = mix(c, haze, low * clamp(fbm(vec2(p.x * 0.011 + time * 0.022, p.y * 0.034)) * 1.3 - 0.34 + mist * 0.4, 0.0, 0.85));
  }

  // ----- The near hills and the lake -----
  float seen2 = smoothstep(h2 - soft, h2 + soft, p.y);
  if (seen2 > 0.0 && p.y < h3 + 2.0) {
    float e = p.y - h2;
    float a = fbm(vec2(p.x * 0.045, p.y * 0.15 - p.x * 0.004));
    float shade = smoothstep(0.38, 0.62, fbm(vec2(p.x * 0.007 - time * 0.018, p.y * 0.022)));
    vec3 g = mix(hills[0], hills[1], clamp(0.75 - e * 0.02 + (a - 0.5) * 0.9, 0.0, 1.0) * (0.55 + 0.45 * shade));
    g += sun * exp(-e * 0.4) * 0.2 * (1.0 - night * 0.6);
    g = mix(g, haze, 0.2 + mist * 0.25);
    c = mix(c, g, seen2);
    if (p.y > shore - 1.0) {
      float w = p.y - shore;
      vec2 r = vec2(vnoise(vec2(p.x * 0.05 + time * 0.25, p.y * 0.5 - time * 0.5)), vnoise(vec2(p.x * 0.09 - time * 0.2, p.y * 0.9 + time * 0.6))) - 0.5;
      float calm = 1.0 - snow * 0.7;
      vec2 back = vec2(p.x + r.x * 26.0 * calm, shore - w * 3.4 - 14.0 + r.y * 30.0 * calm);
      vec3 l = mix(air(back), lake, 0.38);
      // The hill and the mountains stand on their heads in the water.
      l = mix(l, mix(hills[0], lake, 0.35), smoothstep(15.0, 3.0, w + r.y * 9.0) * 0.72);
      float path = exp(-pow((p.x - orb.x + r.x * 40.0) * mix(0.02, 0.03, night), 2.0));
      float glint = smoothstep(0.62, 0.9, vnoise(vec2(p.x * 0.17 + time * 0.5, p.y * 1.5 - time * 0.9)));
      l += sun * (glint * (0.22 + path * 1.2) + path * 0.24) * (1.0 - rain * 0.8) * mix(1.0, 0.7, night);
      l += vec3(0.5) * smoothstep(0.55, 0.95, vnoise(vec2(p.x * 0.35, p.y * 1.4 + time * 4.0))) * rain * 0.35;
      l = mix(l, vec3(0.92, 0.95, 1.0), snow * (0.34 + 0.3 * smoothstep(0.45, 0.7, fbm(vec2(p.x * 0.03, p.y * 0.18)))));
      l = mix(l, haze, 0.5 * exp(-w * 0.22));
      c = mix(c, l, smoothstep(shore - 0.6, shore + 0.6, p.y));
    }
  }
  float seen3 = smoothstep(h3 - soft, h3 + soft, p.y);
  if (seen3 > 0.0) {
    bool front = p.y > h4;
    float e = p.y - (front ? h4 : h3);
    float a = fbm(vec2(p.x * 0.06 + (front ? 9.0 : 0.0), p.y * 0.17));
    float fine = vnoise(vec2(p.x * 0.62, p.y * 0.23 + p.x * 0.05));
    float shade = smoothstep(0.38, 0.62, fbm(vec2(p.x * 0.007 - time * 0.018 + 0.3, p.y * 0.016)));
    float lit = clamp(0.8 - e * (front ? 0.021 : 0.013) + (a - 0.5) * 0.8 + (fine - 0.5) * 0.34, 0.0, 1.0) * (0.5 + 0.5 * shade);
    vec3 g = front ? mix(hills[4], hills[5], lit) : mix(hills[2], hills[3], lit);
    g += sun * exp(-e * 0.3) * 0.24 * (1.0 - night * 0.6);
    if (snow > 0.5) {
      g += vec3(1.0) * step(0.985, hash(floor(p * 1.1))) * pow(0.5 + 0.5 * sin(time * 2.0 + hash(floor(p * 1.1) + 2.0) * 60.0), 6.0) * 0.6;
    } else {
      // Far-off flowers: dabs of colour that gather in drifts.
      vec2 cell = vec2(5.4, 3.3) * (front ? 1.5 : 1.0), at = p / cell, id = floor(at); vec2 r = hash2(id);
      float drift = smoothstep(0.46, 0.66, fbm(id * vec2(0.05, 0.1) + 3.0));
      float spot = length((fract(at) - 0.3 - r * 0.4) * vec2(1.0, 0.8));
      if (hash(id + 5.0) < 0.62 * drift) {
        int kind = int(hash(id + 9.0) * 3.99);
        g = mix(g, blooms[kind] * mix(1.0, 0.72, night) * (0.8 + 0.35 * r.y), smoothstep(0.3, 0.16, spot) * smoothstep(0.0, 6.0, e) * 0.92);
      }
    }
    g = mix(g, haze, (front ? 0.0 : 0.08) + mist * 0.16);
    c = mix(c, g, seen3);
  }
  c = mix(c, c * vec3(0.86, 0.9, 0.98), rain * 0.7);
  c += (hash(px + fract(time)) - 0.5) * 0.014;
  color = vec4(c, 1.0);
}`;

const PLACE = `
uniform vec2 size; uniform vec4 map;
vec4 place(vec2 p) {
  vec2 px = vec2(p.x * map.x + map.y, size.y - (360.0 - p.y) * map.x);
  return vec4(px.x / size.x * 2.0 - 1.0, 1.0 - px.y / size.y * 2.0, 0.0, 1.0);
}
uniform float time, wind;
float gust(float x) {
  return (sin(time * 1.15 + x * 0.013) + 0.5 * sin(time * 2.3 + x * 0.041) + 0.3 * sin(time * 0.6 - x * 0.006) * 2.0) * (0.55 + wind) + wind * 1.6;
}`;

export const GRASS_VERTEX = `
layout(location = 0) in vec4 blade; // x, y, height, lean
layout(location = 1) in vec2 extra; // seed, nearness
${PLACE}
out float tall; out float side; out vec2 who;
void main() {
  int row = gl_VertexID / 2; float t = float(row) / 4.0, s = float(gl_VertexID % 2) * 2.0 - 1.0;
  float bend = blade.w + gust(blade.x + extra.x * 30.0) * 0.17;
  vec2 p = blade.xy + vec2(bend * blade.z * t * t, -blade.z * t * (1.0 - 0.12 * abs(bend) * t));
  p.x += s * (1.0 - t * 0.92) * (1.2 + extra.y * 1.5);
  tall = t; side = s; who = extra;
  gl_Position = place(p);
}`;
export const GRASS = `
in float tall, side; in vec2 who; out vec4 color;
uniform vec3 low, mid, high, sun; uniform float night;
void main() {
  vec3 c = mix(low, mid, smoothstep(0.0, 0.55, tall));
  c = mix(c, high, smoothstep(0.35, 1.0, tall) * (0.45 + 0.55 * who.x));
  c *= 0.84 + 0.2 * side * (0.5 + who.x) + 0.14 * who.y;
  c += sun * pow(tall, 3.0) * 0.16 * (1.0 - night * 0.6);
  color = vec4(c, 1.0);
}`;

export const SPRITE_VERTEX = `
layout(location = 0) in vec4 spot;  // x, y of the foot, width, height
layout(location = 1) in vec4 cell;  // where on the painted sheet
layout(location = 2) in vec4 mood;  // sway, turn, how hazy, see-through
${PLACE}
out vec2 on; out vec2 feel; out float up;
void main() {
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  on = vec2(mix(cell.x, cell.z, q.x), mix(cell.w, cell.y, q.y));
  vec2 o = vec2((q.x - 0.5) * spot.z, -q.y * spot.w);
  float c = cos(mood.y), s = sin(mood.y);
  o = vec2(o.x * c - o.y * s, o.x * s + o.y * c);
  o.x += gust(spot.x) * mood.x * q.y * q.y * spot.w * 0.1;
  feel = mood.zw; up = q.y;
  gl_Position = place(spot.xy + o);
}`;
export const SPRITE = `
in vec2 on, feel; in float up; out vec4 color;
uniform sampler2D sheet; uniform vec3 light, haze;
void main() {
  vec4 t = texture(sheet, on);
  // Below zero: it makes its own light, so the night does not dim it.
  t.rgb = feel.x < 0.0 ? t.rgb : mix(t.rgb * light, haze * t.a, feel.x);
  color = t * feel.y;
}`;

export const DRIFT_VERTEX = `
layout(location = 0) in vec4 spot; // x, y, size, kind
layout(location = 1) in vec4 tint;
layout(location = 2) in vec2 spin;
${PLACE}
out vec2 q; out vec4 hue; flat out float kind; out vec2 tilt;
void main() {
  q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0; hue = tint; kind = spot.w; tilt = spin;
  vec2 o = q * spot.z;
  if (kind < 0.5) { o.y *= 0.35 + 0.65 * abs(cos(spin.y)); float c = cos(spin.x), s = sin(spin.x); o = mat2(c, s, -s, c) * o; }
  if (kind > 2.5 && kind < 3.5) o = vec2(q.x * 0.55 - q.y * spot.z * 0.24, q.y * spot.z);
  gl_Position = place(spot.xy + o);
}`;
export const DRIFT = `
in vec2 q; in vec4 hue; flat in float kind; in vec2 tilt; out vec4 color;
void main() {
  float a = 0.0; vec3 c = hue.rgb;
  if (kind < 0.5) {
    // A petal, turning over as it falls.
    float wide = 0.62 * sqrt(max(0.0, 1.0 - q.x * q.x)) * (0.72 - 0.28 * q.x);
    a = smoothstep(0.06, -0.06, abs(q.y) - wide);
    c *= 0.78 + 0.34 * abs(cos(tilt.y)) - 0.12 * smoothstep(0.12, 0.0, abs(q.y)) + 0.2 * q.x;
  } else if (kind < 1.5) {
    float d = dot(q, q); a = exp(-d * 5.0) * 0.75 + exp(-d * 42.0);
    c = mix(c, vec3(1.0), exp(-d * 42.0) * 0.8);
    color = vec4(c * a * hue.a, a * hue.a * 0.25); return;
  } else if (kind < 2.5) {
    a = smoothstep(1.0, 0.15, length(q));
  } else if (kind < 3.5) {
    a = (1.0 - q.y * q.y) * smoothstep(1.0, 0.2, abs(q.x));
  } else {
    // A bird: two wings that beat.
    float x = abs(q.x), wing = tilt.y * (x * 1.5 - x * x * 1.1) - 0.1;
    a = smoothstep(0.13 * (1.15 - x), 0.02, abs(q.y + wing)) * step(x, 0.98);
    a = max(a, smoothstep(0.17, 0.09, length(q * vec2(1.7, 1.0) + vec2(0.0, -0.1))));
  }
  a *= hue.a; color = vec4(c * a, a);
}`;
