/**
 * The few WebGL pieces every living picture shares: programs and off-screen
 * pictures. Nothing here may touch the page: it usually runs in a worker.
 */

export type GL = WebGL2RenderingContext;

export interface Program {
  use(): void;
  /** Where a named setting lives. Unknown names are ignored by WebGL. */
  at(name: string): WebGLUniformLocation | null;
  id: WebGLProgram;
}

/** Programs still being prepared, so a scene can wait for them without freezing the page. */
const preparing = new WeakMap<GL, WebGLProgram[]>();

/** True once every program is ready. Throws if one cannot be used. */
export function prepared(gl: GL) {
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const list = preparing.get(gl) ?? [];
  if (parallel && list.some((id) => !gl.getProgramParameter(id, parallel.COMPLETION_STATUS_KHR))) return false;
  for (const id of list) {
    if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(id) || "Program failed");
  }
  preparing.delete(gl);
  return true;
}

export function program(gl: GL, vertex: string, fragment: string): Program {
  const id = gl.createProgram();
  const parts = [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const;
  for (const [kind, source] of parts) {
    const shader = gl.createShader(kind);
    if (!shader) throw new Error("No shader");
    gl.shaderSource(shader, `#version 300 es\nprecision highp float;\n${source}`);
    gl.compileShader(shader);
    gl.attachShader(id, shader);
  }
  gl.linkProgram(id);
  preparing.set(gl, [...(preparing.get(gl) ?? []), id]);
  const places = new Map<string, WebGLUniformLocation | null>();
  return {
    id,
    use: () => gl.useProgram(id),
    at(name) {
      if (!places.has(name)) places.set(name, gl.getUniformLocation(id, name));
      return places.get(name) ?? null;
    },
  };
}

export interface Picture {
  tex: WebGLTexture;
  frame: WebGLFramebuffer;
  w: number;
  h: number;
}

/** A picture the graphics chip can draw into and read back from. */
export function picture(gl: GL, w: number, h: number, kind: "color" | "float", repeat = false): Picture {
  const tex = gl.createTexture();
  const frame = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  if (kind === "float") {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
  } else {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  }
  const edge = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, edge);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, edge);
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  const ready = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  if (!ready && !gl.isContextLost()) throw new Error("This picture type cannot be drawn into");
  return { tex, frame, w, h };
}

export function drop(gl: GL, pic: Picture | null | undefined) {
  if (!pic) return;
  gl.deleteTexture(pic.tex);
  gl.deleteFramebuffer(pic.frame);
}

export function bind(gl: GL, unit: number, tex: WebGLTexture, where: WebGLUniformLocation | null) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.uniform1i(where, unit);
}

/** Covers the whole target. Use with FULL, then draw three points. */
export const FULL = `
out vec2 uv;
void main() {
  uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
}`;

export const NOISE = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 hash2(vec2 p) { float n = hash(p); return vec2(n, hash(p + n + 7.1)); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.7; a *= 0.5; }
  return s;
}`;

/**
 * The same clouds as NOISE, looked up from a picture painted once. Far cheaper
 * for anything that covers a whole scene every frame.
 */
export const QUICK_NOISE = `
uniform sampler2D grain;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 hash2(vec2 p) { float n = hash(p); return vec2(n, hash(p + n + 7.1)); }
float vnoise(vec2 p) { return textureLod(grain, p / 32.0, 0.0).g; }
float fbm(vec2 p) { return textureLod(grain, p / 32.0, 0.0).r; }`;

const GRAIN = `
in vec2 uv; out vec4 color;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float tile(vec2 p, float n) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(mod(i, n)), hash(mod(i + vec2(1, 0), n)), f.x), mix(hash(mod(i + vec2(0, 1), n)), hash(mod(i + vec2(1, 1), n)), f.x), f.y);
}
void main() {
  float s = 0.0, a = 0.5, n = 32.0;
  for (int i = 0; i < 5; i++) { s += a * tile(uv * n + float(i) * 5.37, n); n *= 2.0; a *= 0.5; }
  color = vec4(s, tile(uv * 32.0, 32.0), 0.0, 1.0);
}`;

/** Prepares the picture QUICK_NOISE reads. Call `paint` once, then `bind` for each program. */
export function makeGrain(gl: GL) {
  const paint = program(gl, FULL, GRAIN);
  const pic = picture(gl, 1024, 1024, "float", true);
  let painted = false;
  return {
    paint() {
      if (painted) return;
      painted = true;
      paint.use();
      gl.bindFramebuffer(gl.FRAMEBUFFER, pic.frame);
      gl.viewport(0, 0, pic.w, pic.h);
      gl.disable(gl.BLEND);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    bind: (to: Program) => bind(gl, 7, pic.tex, to.at("grain")),
  };
}

export const rgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

export interface Scene {
  /** Called with the size on the page and how sharp to draw. */
  resize(w: number, h: number, sharp: number): void;
  /** Moves on by dt seconds, then draws. */
  frame(dt: number): void;
  dispose(): void;
}
