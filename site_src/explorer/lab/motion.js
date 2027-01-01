import { scaleSpec } from "./instruments.js";
import { route } from "./leads.js";

// The solver and notebook always see the measured value. Only the pointer
// has inertia. Integrate the underdamped movement analytically at any FPS.
export function meterAngle(a, value) {
  const f = value / (a.type === "gal" ? 30 : a.p[0]);
  return Math.max(-50, Math.min(50, 48 * (a.type === "gal" ? f : 2 * f - 1)));
}
export function advanceMeter(m, dt) {
  const d = m.position - m.target,
    decay = 11,
    omega = 12,
    k = (m.velocity + decay * d) / omega;
  const c = Math.cos(omega * dt),
    s = Math.sin(omega * dt),
    v = Math.exp(-decay * dt);
  m.position = m.target + v * (d * c + k * s);
  m.velocity = v * ((k * omega - decay * d) * c - (d * omega + decay * k) * s);
  if (Math.abs(m.position) > 50) {
    m.position = Math.sign(m.position) * 50;
    m.velocity = 0;
  }
  if (Math.abs(m.position - m.target) < 0.025 && Math.abs(m.velocity) < 0.4) {
    m.position = m.target;
    m.velocity = 0;
    return false;
  }
  return true;
}

const length = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const N = 20;
function shape(a, b, parts) {
  const [p, q] = route(a, b, parts);
  return Array.from({ length: N + 1 }, (_, i) => {
    const t = i / N,
      u = 1 - t;
    const at = (k) => u ** 3 * a[k] + 3 * u * u * t * p[k] + 3 * u * t * t * q[k] + t ** 3 * b[k];
    return { x: at("x"), y: at("y") };
  });
}
export function leadPath(points) {
  // Convert the discrete string to a smooth, interpolating Catmull-Rom spline.
  let d = "M" + points[0].x + " " + points[0].y;
  for (let i = 1; i <= N; i++) {
    const a = points[i - 1],
      b = points[i],
      p = points[i - 2] || a,
      q = points[i + 1] || b;
    d +=
      " C" +
      [a.x + (b.x - p.x) / 6, a.y + (b.y - p.y) / 6, b.x - (q.x - a.x) / 6, b.y - (q.y - a.y) / 6, b.x, b.y]
        .map((x) => +x.toFixed(2))
        .join(" ");
  }
  return d;
}
export class Lead {
  constructor(rest) {
    this.rest = rest;
    this.settle();
  }
  settle() {
    this.points = this.rest.map((p) => ({ ...p, dx: 0, dy: 0 }));
    this.active = false;
  }
  reroute(rest) {
    if (rest.every((p, i) => length(p, this.rest[i]) < 0.001)) return;
    const a = this.points[0],
      b = this.points[N];
    // Transport each point with its nearest end, leaving a little inertia.
    const dx = rest[0].x - a.x,
      dy = rest[0].y - a.y,
      ex = rest[N].x - b.x,
      ey = rest[N].y - b.y;
    this.rest = rest;
    this.points.forEach((p, i) => {
      const t = i / N,
        weight = 1 - 0.45 * Math.sin(Math.PI * t);
      p.x += weight * ((1 - t) * dx + t * ex);
      p.y += weight * ((1 - t) * dy + t * ey);
    });
    this.active = true;
  }
  grab(x, y) {
    const distances = this.points.slice(1, -1).map((p) => length(p, { x, y }));
    this.handle = { index: distances.indexOf(Math.min(...distances)) + 1, x, y };
  }
  move(x, y) {
    if (!this.handle) return;
    Object.assign(this.handle, { x, y });
    this.active = true;
  }
  release() {
    this.handle = null;
    this.active = true;
  }
  step(dt) {
    const { points, rest, handle } = this;
    // A flexible jacket pulls towards the collision-clearing route. Short
    // fixed substeps and segment constraints keep nearby beads together.
    const steps = Math.max(1, Math.ceil(dt * 120)),
      h = dt / steps;
    let error = 0;
    for (let n = 0; n < steps; n++) {
      const friction = Math.exp(-14 * h);
      error = 0;
      for (let i = 1; i < N; i++) {
        const p = points[i],
          r = rest[i],
          u = points[i - 1],
          v = points[i + 1];
        p.dx =
          (p.dx +
            h * (105 * (r.x - p.x) + 620 * (u.x + v.x - 2 * p.x - rest[i - 1].x - rest[i + 1].x + 2 * r.x))) *
          friction;
        p.dy =
          (p.dy +
            h * (105 * (r.y - p.y) + 620 * (u.y + v.y - 2 * p.y - rest[i - 1].y - rest[i + 1].y + 2 * r.y))) *
          friction;
        p.x += p.dx * h;
        p.y += p.dy * h;
        error = Math.max(error, length(p, r), Math.hypot(p.dx, p.dy) / 12);
      }
      if (handle) Object.assign(points[handle.index], { x: handle.x, y: handle.y, dx: 0, dy: 0 });
      for (let pass = 0; pass < 6; pass++)
        for (let j = 1; j <= N; j++) {
          const i = pass % 2 ? N + 1 - j : j;
          const a = points[i - 1],
            b = points[i],
            d = length(a, b),
            limit = length(rest[i - 1], rest[i]) * 1.045;
          if (d <= limit) continue;
          const left = i > 1 && handle?.index !== i - 1,
            right = i < N && handle?.index !== i;
          const factor = (1 - limit / d) * (left && right ? 0.5 : 1);
          const x = (b.x - a.x) * factor,
            y = (b.y - a.y) * factor;
          if (left) {
            a.x += x;
            a.y += y;
          }
          if (right) {
            b.x -= x;
            b.y -= y;
          }
        }
    }
    if (!handle && error < 0.12) this.settle();
  }
}

export function benchMotion(bench, inspector, view, repaintGlass) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const meters = new Map(),
    cables = new Map();
  let last = 0,
    frame = 0,
    held,
    layout = "";
  function schedule() {
    if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  function pointer(m) {
    for (const el of m.nodes) el.setAttribute("transform", "translate(0 22) rotate(" + m.position + ")");
    view()?.needle(m.id, m.position);
  }
  function paint(w) {
    const d = leadPath(w.points);
    for (const path of w.paths) path.setAttribute("d", d);
    view()?.bend(w.index, w.points);
  }
  function tick(now) {
    frame = 0;
    const dt = Math.min(0.06, Math.max(0.001, (now - last) / 1000));
    last = now;
    let again = false;
    for (const m of meters.values()) {
      if (m.position === m.target && !m.velocity) continue;
      if (advanceMeter(m, reduced.matches ? 2 : dt)) again = true;
      pointer(m);
    }
    for (const w of cables.values())
      if (w.active) {
        if (reduced.matches && !w.handle) w.settle();
        else w.step(dt);
        paint(w);
        again ||= w.active && !reduced.matches;
      }
    if (view()) repaintGlass();
    if (again) frame = requestAnimationFrame(tick);
  }
  function cablesFor(state, pins) {
    const stamp = JSON.stringify(state.parts.map((a) => [a.id, a.type, a.x, a.y, a.rotation, a.positiveLeft]));
    const keep = new Set(state.wires);
    for (const pair of cables.keys()) if (!keep.has(pair)) cables.delete(pair);
    const wires = state.wires.map((pair, index) => {
      let w = cables.get(pair);
      if (!w || stamp !== layout) {
        const rest = shape(pins[pair[0]], pins[pair[1]], state.parts);
        if (!w) {
          w = new Lead(rest);
          w.pair = pair;
          cables.set(pair, w);
        } else if (reduced.matches) {
          w.rest = rest;
          w.settle();
        } else {
          w.reroute(rest);
          schedule();
        }
      }
      w.index = index;
      return w;
    });
    layout = stamp;
    return wires;
  }
  function bind(state, data, selected) {
    const keep = new Set();
    for (const a of state.parts) {
      if (!["amp", "milli", "micro", "volt", "gal"].includes(a.type)) continue;
      keep.add(a);
      const target = meterAngle(a, data[a.id]?.[scaleSpec(a)[0]] ?? 0);
      const m = meters.get(a) || { id: a.id, position: target, velocity: 0 };
      m.nodes = [...bench.querySelectorAll('[data-id="' + a.id + '"] .meterNeedle')];
      if (selected === a.id) m.nodes.push(...inspector.querySelectorAll(".meterNeedle"));
      m.target = target;
      if (reduced.matches) {
        m.position = target;
        m.velocity = 0;
      }
      meters.set(a, m);
      pointer(m);
      if (m.position !== target || m.velocity) schedule();
    }
    for (const key of meters.keys()) if (!keep.has(key)) meters.delete(key);
    const paths = bench.querySelectorAll("[data-wire]");
    for (const w of cables.values()) w.paths = paths[w.index].querySelectorAll("path");
  }
  return {
    bind,
    cablesFor,
    pull(index, x, y) {
      if (held && !cables.has(held.pair)) held = null;
      if (!held) {
        held = Array.from(cables.values()).find((w) => w.index === index);
        if (!held) return;
        held.grab(x, y);
      }
      held.move(Math.max(5, Math.min(795, x)), Math.max(5, Math.min(595, y)));
      schedule();
    },
    drop() {
      if (held) {
        held.release();
        held = null;
        schedule();
      }
    },
  };
}
