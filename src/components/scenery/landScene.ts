import { bind, FULL, makeGrain, program, rgb, type GL, type Program, type Scene } from "@/lib/gl/kit";
import { CELLS, paintSheet, SHEET, type CellName } from "@/components/scenery/landArt";
import { LAND_LOOKS, type LandLook } from "@/components/scenery/landLooks";
import * as S from "@/components/scenery/landShaders";

export interface LandMood {
  /** 0 = sun on the horizon, 1 = high in the sky. */
  rise: number;
  /** 0 = flowers in bud, 1 = all open. */
  bloom: number;
  prop: string;
  weather: string;
  /** Across the picture, 0 to 1200. */
  orbX: number;
  /** Height in page pixels of the land at the foot of the sky. */
  strip: number;
}

export interface LandScene extends Scene {
  setTheme(name: string): void;
  setMood(mood: LandMood): void;
}

const hill2 = (x: number) => 230 + 15 * Math.sin(x * 0.0093 + 0.6) + 6 * Math.sin(x * 0.021 + 2);
const hill3 = (x: number) => 266 + 38 * Math.exp(-(((x - 735) / 185) ** 2)) + 7 * Math.sin(x * 0.0105 + 2.4) + 3 * Math.sin(x * 0.027);

/** The same numbers every time, so flowers grow where they grew yesterday. */
const roll = (i: number, salt: number) => {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

const FLOWERS: CellName[] = ["poppy", "daisy", "lavender", "tulip", "poppy2", "daisy2", "poppy", "lavender2", "tulip2"];
const TREES: [CellName, number, number, boolean][] = [
  // cell, x, size, on the nearer hill
  ["pineA", 70, 74, false], ["pineB", 104, 60, false], ["roundA", 218, 66, false], ["pineB", 372, 54, false], ["pineA", 398, 66, false], ["roundB", 446, 60, false],
  ["pineB", 1016, 62, false], ["pineA", 1048, 76, false], ["roundA", 1120, 70, false],
  ["roundB", 40, 118, true], ["roundA", 150, 128, true], ["bushA", 262, 62, true], ["roundB", 372, 104, true], ["bushB", 452, 52, true],
  ["bushA", 985, 60, true], ["roundA", 1078, 122, true], ["pineA", 1156, 136, true],
];
const WINTER: Partial<Record<CellName, CellName>> = { roundA: "pineA", roundB: "pineB" };

export function makeLand(gl: GL): LandScene {
  const land = program(gl, FULL, S.LAND);
  const grass = program(gl, S.GRASS_VERTEX, S.GRASS);
  const sprite = program(gl, S.SPRITE_VERTEX, S.SPRITE);
  const drift = program(gl, S.DRIFT_VERTEX, S.DRIFT);
  const grain = makeGrain(gl);

  /** One buffer read once per copy, holding `parts` numbers per setting. */
  const copies = (parts: number[]) => {
    const vao = gl.createVertexArray();
    const buffer = gl.createBuffer();
    const stride = parts.reduce((a, b) => a + b, 0);
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    let from = 0;
    parts.forEach((many, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, many, gl.FLOAT, false, stride * 4, from * 4);
      gl.vertexAttribDivisor(i, 1);
      from += many;
    });
    gl.bindVertexArray(null);
    return { vao, buffer, stride };
  };
  const blades = copies([4, 2]);
  const cards = copies([4, 4, 4]);
  const bits = copies([4, 4, 2]);
  const empty = gl.createVertexArray();
  const sheet = gl.createTexture();

  let look: LandLook = LAND_LOOKS["warm-linen"];
  let painted: LandLook | null = null;
  let mood: LandMood = { rise: 0.7, bloom: 1, prop: "none", weather: "calm", orbX: 880, strip: 240 };
  let w = 1, h = 1, k = 1, left = 0, from = 0, to = 1200;
  let time = 40;
  let many = 0;
  let first = true;
  // These glide, so the sun climbs and flowers open instead of jumping.
  let rise = 0, bloom = 0, orbX = 880, rain = 0, mist = 0, wind = 0.25;
  const flakes = Array.from({ length: 70 }, (_, i) => ({ a: roll(i, 1), b: roll(i, 2), c: roll(i, 3), d: roll(i, 4) }));

  const paint = () => {
    if (painted === look) return;
    painted = look;
    gl.bindTexture(gl.TEXTURE_2D, sheet);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, paintSheet(look));
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };

  const measure = () => {
    k = Math.max(w / 1200, mood.strip / 360);
    left = (w - 1200 * k) / 2;
    from = Math.max(0, -left / k) - 12;
    to = Math.min(1200, (w - left) / k) + 12;
  };

  const plant = () => {
    const across = to - from;
    many = Math.round(Math.min(1500, across * 1.7) * (look.snow ? 0.22 : 1));
    const list: number[] = [];
    // Back to front, so nearer blades cover the ones behind.
    for (let i = 0; i < many; i++) {
      const near = i / many;
      const x = from + roll(i, 5) * across;
      const tall = (10 + roll(i, 6) * 13) * (0.62 + near * 0.62);
      list.push(x, 334 + near * 32, tall, (roll(i, 7) - 0.5) * 0.62, roll(i, 8), near);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, blades.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.STATIC_DRAW);
  };

  const common = (p: Program) => {
    p.use();
    gl.uniform2f(p.at("size"), w, h);
    gl.uniform4f(p.at("map"), k, left, 30, 360 - h / k);
    gl.uniform1f(p.at("time"), time);
    gl.uniform1f(p.at("wind"), wind);
  };

  const cell = (name: CellName) => {
    const [x, y, cw, ch] = CELLS[name];
    return [(x + 1) / SHEET, (y + 1) / SHEET, (x + cw - 1) / SHEET, (y + ch - 1) / SHEET];
  };

  /** Everything painted that stands in front of the hills. */
  const cardsNow = () => {
    const list: number[] = [];
    const add = (name: CellName, x: number, y: number, wide: number, high = wide, sway = 0, turn = 0, haze = 0, seen = 1) => {
      if (x + Math.abs(wide) < from || x - Math.abs(wide) > to) return;
      list.push(x, y, wide, high, ...cell(name), sway, turn, haze, seen);
    };
    const far = 0.24 + mist * 0.3;
    for (const [name, x, s, near] of TREES) {
      const kind = look.snow ? WINTER[name] ?? name : name;
      if (!near) add(kind, x, hill2(x) + 5, s * 0.8, s * 0.8, 0.1, 0, far);
    }
    const prop = mood.prop;
    const bob = Math.sin(time * 0.6);
    if (prop === "flag") add("flag", 800, hill2(800) + 26, 150, 150, 0, 0, 0.06);
    if (prop === "boats") {
      [[655, 276, 38, 0], [752, 288, 52, 2.1], [838, 274, 34, 4]].forEach(([x, y, s, d]) => {
        const row = x + Math.sin(time * 0.16 + d) * 16;
        const rock = Math.sin(time * 0.9 + d) * 0.045;
        add("boat", row, y + 1, s, -s * 0.5, 0, -rock, 0.3, 0.34);
        add("boat", row, y + Math.sin(time * 1.1 + d) * 0.9, s, s, 0, rock, 0.04);
      });
    }
    for (const [name, x, s, near] of TREES) {
      const kind = look.snow ? WINTER[name] ?? name : name;
      if (near) add(kind, x, hill3(x) + 7, s * 0.86, s * 0.86, 0.13, 0, 0.05 + mist * 0.18);
    }
    if (prop === "cottage") add("cottage", 548, hill3(548) + 9, 104, 104, 0, 0, look.night ? -1 : 0);
    if (prop === "gate") add("gate", 728, 318, 122);
    if (prop === "balloon") add("balloon", 742 + Math.sin(time * 0.17) * 44, 158 + bob * 7, 118, 118, 0, Math.sin(time * 0.5) * 0.035);
    if (prop === "lantern") {
      [[662, 118, 62, 0], [764, 82, 46, 2], [832, 142, 54, 4.2]].forEach(([x, y, s, d]) =>
        add("lantern", x + Math.sin(time * 0.3 + d) * 9, y + Math.sin(time * 0.45 + d) * 12, s, s, 0, Math.sin(time * 0.7 + d) * 0.07, -1)
      );
    }
    if (prop === "kites") {
      add("kite", 690 + Math.sin(time * 0.5) * 16, 152 + Math.sin(time * 0.8) * 9, 86, 86, 0, 0.16 + Math.sin(time * 0.9) * 0.14);
      add("kite2", 812 + Math.sin(time * 0.42 + 2) * 18, 112 + Math.sin(time * 0.7 + 1) * 10, 66, 66, 0, -0.1 + Math.sin(time * 1.1 + 2) * 0.16);
    }
    return list;
  };

  /** The flowers right in front, opening one after another. */
  const flowersNow = () => {
    const list: number[] = [];
    const across = to - from;
    const count = Math.round(Math.min(96, across / 10.5) * (look.snow ? 0.5 : 1));
    for (let i = 0; i < count; i++) {
      const near = i / count;
      const x = from + ((i * 0.618034 + 0.13) % 1) * across;
      const when = roll(i, 11) * 0.86;
      const open = Math.max(0, Math.min(1, (bloom - when) * 7 + 0.0001));
      const s = (32 + roll(i, 12) * 26) * (0.5 + near * 0.62);
      const y = 326 + near * 40 - roll(i, 14) * 7;
      const turn = (roll(i, 13) - 0.5) * 0.22;
      const name = FLOWERS[i % FLOWERS.length];
      if (open < 1 && !name.startsWith("lav")) list.push(x, y, s * 0.92, s * 0.92, ...cell(i % 2 ? "bud" : "bud2"), 1, turn, 0, 1 - open * open);
      const grown = name.startsWith("lav") ? 0.72 + 0.28 * open : 0.6 + 0.4 * open;
      const seen = name.startsWith("lav") ? 1 : open;
      if (seen > 0) list.push(x, y, s * grown, s * grown, ...cell(name), 1, turn, 0, seen);
    }
    if (look.butterflies && rain < 0.4 && mist < 0.6) {
      [[0.18, 268, 21, 0], [0.52, 292, 17, 3], [0.8, 250, 19, 7]].forEach(([a, y, s, d], i) => {
        const t = time * 0.23 + d;
        const x = from + (a + 0.12 * Math.sin(t) + 0.05 * Math.sin(t * 2.7)) * across;
        const beat = 0.28 + 0.72 * Math.abs(Math.sin(time * 7.5 + d));
        list.push(x, y + 26 * Math.sin(t * 1.6 + 1) + 5 * Math.sin(time * 3 + d), s * beat, s, ...cell(i % 2 ? "butterfly2" : "butterfly"), 0, 0.4 * Math.sin(t * 1.3), 0, 1);
      });
    }
    return list;
  };

  const bitsNow = () => {
    const list: number[] = [];
    const top = 360 - h / k;
    const across = to - from;
    const deep = 360 - top;
    const add = (x: number, y: number, size: number, kind: number, tint: number[], seen: number, a = 0, b = 0) =>
      list.push(x, y, size, kind, tint[0], tint[1], tint[2], seen, a, b);
    const busy = Math.min(1, 0.45 + (across * k) / 1100);
    if (look.birds) {
      const t = (time % 46) / 46;
      const x = from - 80 + t * (across + 260);
      const dark = rgb(look.ranges[2][0]).map((v) => v * 0.62);
      [[0, 0, 1], [-26, 11, 0.86], [-30, -9, 0.8], [-54, 20, 0.74], [-60, -15, 0.68]].forEach(([dx, dy, s], i) =>
        add(x + dx, top + deep * 0.42 + dy - 40 * Math.sin(t * 3.1), 9 * s, 4, dark, 0.78, 0, 0.35 + 0.75 * Math.sin(time * 6 + i * 1.1))
      );
    }
    if (mood.prop === "cottage") {
      for (let i = 0; i < 7; i++) {
        const t = (time * 0.13 + i / 7) % 1;
        add(566 + t * 22 + Math.sin(time * 0.7 + i) * 3, hill3(548) - 48 - t * 62, 5 + t * 15, 2, rgb(look.cloudLit), 0.34 * Math.sin(Math.PI * t));
      }
    }
    if (look.drift === "petals") {
      const n = Math.round(26 * busy * (1 + wind * 0.7));
      for (let i = 0; i < n; i++) {
        const f = flakes[i % flakes.length];
        const pace = 0.026 + f.c * 0.03;
        const y = (f.b + time * pace) % 1;
        const x = (f.a + time * (0.008 + wind * 0.022) * (0.6 + f.d) + Math.sin(time * 0.6 + i) * 0.018) % 1;
        const tint = rgb(look.blooms[[3, 0, 3, 1][i % 4]]);
        add(from + x * across, top + y * deep, 3.4 + f.d * 4.2, 0, tint, Math.min(1, y * 8, (1 - y) * 8) * 0.95, time * (0.5 + f.c) + i, time * (1.1 + f.d * 1.4) + i * 2);
      }
      for (let i = 0; i < 16 * busy; i++) {
        const f = flakes[(i + 30) % flakes.length];
        const x = from + ((f.a + time * 0.006) % 1) * across, y = 190 + f.b * 150 + Math.sin(time * 0.4 + i) * 12;
        add(x, y, 3 + f.c * 5, 1, rgb(look.sun), 0.5 * Math.max(0, Math.sin(time * 0.7 + i * 1.9)));
      }
    } else if (look.drift === "fireflies") {
      for (let i = 0; i < 34 * busy; i++) {
        const f = flakes[i];
        const x = from + f.a * across + Math.sin(time * (0.3 + f.c * 0.3) + i) * 26 + Math.sin(time * 0.9 + i * 2) * 7;
        const y = 236 + f.b * 122 + Math.cos(time * (0.35 + f.d * 0.3) + i * 1.3) * 16;
        add(x, y, 7 + f.c * 9, 1, i % 4 ? [0.9, 1, 0.42] : [1, 0.82, 0.36], Math.max(0, Math.sin(time * (0.8 + f.d) + i * 2.1)));
      }
    } else {
      for (let i = 0; i < flakes.length * busy; i++) {
        const f = flakes[i];
        const near = f.c * f.c;
        const y = (f.b + time * (0.03 + near * 0.06)) % 1;
        const x = (f.a + time * (0.004 + wind * 0.02) * (0.5 + near) + Math.sin(time * 0.5 + i) * 0.014) % 1;
        add(from + x * across, top + y * deep, 1.5 + near * 5, 2, [1, 1, 1], (0.95 - near * 0.4) * Math.min(1, y * 10));
      }
    }
    if (rain > 0.02 && !look.snow) {
      for (let i = 0; i < 90 * busy; i++) {
        const a = roll(i, 21), b = roll(i, 22);
        const y = (b + time * (1.5 + a * 0.5)) % 1;
        add(from + ((a - y * 0.07 + 1) % 1) * across, top + y * deep, 8 + a * 8, 3, [0.92, 0.96, 1], 0.34 * rain);
      }
    }
    return list;
  };

  const draw = (box: ReturnType<typeof copies>, list: number[]) => {
    gl.bindVertexArray(box.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, box.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.DYNAMIC_DRAW);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, list.length / box.stride);
  };

  return {
    setTheme(name) {
      const next = LAND_LOOKS[name] ?? LAND_LOOKS["warm-linen"];
      if (next === look) return;
      look = next;
      plant();
    },
    setMood(next) {
      mood = next;
      measure();
      plant();
    },
    resize(nw, nh) {
      w = nw;
      h = nh;
      measure();
      plant();
    },
    frame(dt) {
      time += dt;
      const ease = first ? 1 : 1 - Math.exp(-dt * 1.6);
      const goals = {
        rain: mood.weather === "rain" ? 1 : 0,
        mist: mood.weather === "mist" ? 1 : mood.weather === "rain" ? 0.4 : 0,
        wind: mood.weather === "breeze" ? 1 : mood.weather === "rain" ? 0.5 : mood.weather === "clear" ? 0.12 : 0.25,
      };
      rise += (mood.rise - rise) * ease;
      bloom += (mood.bloom - bloom) * ease;
      orbX += (mood.orbX - orbX) * ease;
      rain += (goals.rain - rain) * ease;
      mist += (goals.mist - mist) * ease;
      wind += (goals.wind - wind) * ease;
      first = false;
      paint();

      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      gl.bindVertexArray(empty);
      grain.paint();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);

      common(land);
      grain.bind(land);
      const set3 = (name: string, hex: string) => gl.uniform3fv(land.at(name), rgb(hex));
      set3("sky1", look.sky[0]);
      set3("sky2", look.sky[1]);
      set3("sky3", look.sky[2]);
      for (const name of ["sun", "glow", "cloudLit", "cloudDark", "haze", "lake"] as const) set3(name, look[name]);
      gl.uniform3fv(land.at("ranges"), look.ranges.flat().flatMap(rgb));
      gl.uniform3fv(land.at("hills"), look.hills.flat().flatMap(rgb));
      gl.uniform3fv(land.at("blooms"), look.blooms.flatMap(rgb));
      gl.uniform2f(land.at("orb"), orbX, 198 - rise * 132);
      gl.uniform1f(land.at("night"), look.night);
      gl.uniform1f(land.at("snow"), look.snow);
      gl.uniform1f(land.at("cloudy"), look.cloud * (mood.weather === "clear" ? 0.5 : 1));
      gl.uniform1f(land.at("rays"), look.rays);
      gl.uniform1f(land.at("aurora"), look.aurora);
      gl.uniform1f(land.at("rain"), rain);
      gl.uniform1f(land.at("mist"), mist);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const cardsOf = (list: number[]) => {
        if (!list.length) return;
        common(sprite);
        bind(gl, 0, sheet, sprite.at("sheet"));
        gl.uniform3fv(sprite.at("light"), look.light);
        gl.uniform3fv(sprite.at("haze"), rgb(look.haze));
        draw(cards, list);
      };
      cardsOf(cardsNow());

      common(grass);
      gl.uniform3fv(grass.at("low"), rgb(look.hills[2][0]));
      gl.uniform3fv(grass.at("mid"), rgb(look.snow ? look.leaf[2] : look.leaf[1]).map((v, i) => v * look.light[i]));
      gl.uniform3fv(grass.at("high"), rgb(look.snow ? "#ffffff" : look.leaf[2]).map((v, i) => v * look.light[i]));
      gl.uniform3fv(grass.at("sun"), rgb(look.sun));
      gl.uniform1f(grass.at("night"), look.night);
      gl.bindVertexArray(blades.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 10, many);

      cardsOf(flowersNow());
      const loose = bitsNow();
      if (loose.length) {
        common(drift);
        draw(bits, loose);
      }
      gl.bindVertexArray(null);
    },
    dispose() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
