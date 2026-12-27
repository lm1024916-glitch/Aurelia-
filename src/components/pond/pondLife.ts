/**
 * How the fish think, apart from how they are drawn: they wander, keep a little
 * room between them, follow a mouse or finger, and rush to food.
 */

export const JOINTS = 9;

export interface Fish {
  coat: number;
  length: number;
  heading: number;
  wander: number;
  speed: number;
  swim: number;
  spine: { x: number; y: number }[];
}

export interface Crumb {
  x: number;
  y: number;
  age: number;
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export class PondLife {
  fish: Fish[] = [];
  food: Crumb[] = [];
  w = 0;
  h = 0;
  private lure: { x: number; y: number } | null = null;
  private letGo = 0;
  private clock = 0;
  private lastRipple = 0;

  /** `onTouch` hears about everything that disturbs the water. */
  constructor(
    private pond: HTMLElement,
    private onTouch: (x: number, y: number, size: number) => void
  ) {
    pond.addEventListener("pointermove", this.onMove);
    pond.addEventListener("pointerleave", this.onLeave);
    pond.addEventListener("click", this.onTap);
  }

  dispose() {
    this.pond.removeEventListener("pointermove", this.onMove);
    this.pond.removeEventListener("pointerleave", this.onLeave);
    this.pond.removeEventListener("click", this.onTap);
  }

  resize(w: number, h: number) {
    if (w < 2 || h < 2) return;
    if (w === this.w && h === this.h) return;
    const small = w < 560;
    const count = small ? 6 : 10;
    if (this.fish.length !== count) {
      this.fish = Array.from({ length: count }, (_, i) => this.hatch(i, w, h, small));
    } else {
      for (const p of this.fish.flatMap((f) => f.spine)) {
        p.x *= w / this.w;
        p.y *= h / this.h;
      }
    }
    this.w = w;
    this.h = h;
    // Swim a moment first, so nobody starts out as a straight line.
    for (let i = 0; i < 40; i++) this.step(0.04);
  }

  private hatch(i: number, w: number, h: number, small: boolean): Fish {
    const length = (small ? 56 : 74) + ((i * 7) % 4) * (small ? 5 : 8);
    const heading = i * 2.4;
    const x = w * (0.12 + ((i * 0.37) % 0.76));
    const y = h * (0.16 + ((i * 0.53) % 0.68));
    const gap = length / JOINTS;
    return {
      coat: i,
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

  step(dt: number) {
    const { w, h, fish } = this;
    this.clock += dt;
    if (this.letGo && this.clock > this.letGo) {
      this.lure = null;
      this.letGo = 0;
    }
    for (const p of this.food) p.age += dt;
    this.food = this.food.filter((p) => p.age < 14);

    fish.forEach((f, i) => {
      const head = f.spine[0];
      let goal = f.wander;
      let pace = 19 + (i % 3) * 6;
      let turn = 1;

      let meal: Crumb | null = null;
      let near = Infinity;
      for (const p of this.food) {
        const d = Math.hypot(p.x - head.x, p.y - head.y);
        if (d < near) {
          near = d;
          meal = p;
        }
      }

      if (meal) {
        goal = Math.atan2(meal.y - head.y, meal.x - head.x);
        pace = near > 46 ? 98 : 50;
        turn = 4;
        if (near < f.length * 0.2) {
          const eaten = meal;
          this.food = this.food.filter((p) => p !== eaten);
          this.onTouch(meal.x, meal.y, 0.5);
        }
      } else if (this.lure) {
        // Each fish keeps its own place in a loose, turning ring.
        const a = i * 2.4 + f.swim * 0.05;
        const reach = 42 + (i % 4) * 20;
        const tx = this.lure.x + Math.cos(a) * reach;
        const ty = this.lure.y + Math.sin(a) * reach;
        const d = Math.hypot(tx - head.x, ty - head.y);
        goal = Math.atan2(ty - head.y, tx - head.x);
        pace = Math.min(74, 24 + d * 0.35);
        turn = 2.4;
      } else {
        f.wander = wrap(f.wander + (Math.random() - 0.5) * dt * 2.4);
        const edge = 52;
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
        const ox = head.x - other.spine[2].x;
        const oy = head.y - other.spine[2].y;
        const d = Math.hypot(ox, oy) || 1;
        if (d < 46) {
          ax += (ox / d) * (1 - d / 46) * 1.6;
          ay += (oy / d) * (1 - d / 46) * 1.6;
        }
      }
      const bend = wrap(Math.atan2(ay, ax) - f.heading);
      f.heading = wrap(f.heading + Math.max(-turn * dt, Math.min(turn * dt, bend)));
      f.speed += (pace - f.speed) * Math.min(1, dt * 2.2);
      f.swim += dt * (2 + f.speed * 0.085);

      const waggle = f.heading + Math.sin(f.swim) * 0.24;
      head.x = Math.max(-24, Math.min(w + 24, head.x + Math.cos(waggle) * f.speed * dt));
      head.y = Math.max(-24, Math.min(h + 24, head.y + Math.sin(waggle) * f.speed * dt));
      const gap = f.length / JOINTS;
      for (let j = 1; j < JOINTS; j++) {
        const a = f.spine[j - 1];
        const b = f.spine[j];
        const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        b.x = a.x + ((b.x - a.x) / d) * gap;
        b.y = a.y + ((b.y - a.y) / d) * gap;
      }
    });
  }

  private place(e: MouseEvent) {
    const box = this.pond.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  }

  private onMove = (e: PointerEvent) => {
    this.lure = this.place(e);
    this.letGo = e.pointerType === "mouse" ? 0 : this.clock + 2.6;
    if (e.timeStamp - this.lastRipple > 45) {
      this.lastRipple = e.timeStamp;
      this.onTouch(this.lure.x, this.lure.y, 0.22);
    }
  };

  private onLeave = (e: PointerEvent) => {
    if (e.pointerType === "mouse") this.lure = null;
  };

  private onTap = (e: MouseEvent) => {
    if ((e.target as Element).closest("button, a")) return;
    const spot = this.place(e);
    this.onTouch(spot.x, spot.y, 1.6);
    for (let i = 0; i < 7; i++) {
      this.food.push({
        x: spot.x + Math.cos(i * 2.4) * i * 5,
        y: spot.y + Math.sin(i * 2.4) * i * 5,
        age: 0,
      });
    }
    this.food = this.food.slice(-28);
  };
}
