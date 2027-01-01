// Distances are in cm. On the optical rail 6 board units represent 1 cm.
// Ray slopes and heights use a local axis pointing along propagation,
// with height positive above the axis. A reflection reverses that axis.
export const cm = 6;
export const elements = ["convex", "concave", "cm", "vm"];
export const railParts = [...elements, "candle", "needle", "screen", "slit", "laser"];
export const mirror = (a) => a.type === "cm" || a.type === "vm";
export const focal = (a) => a.p[0] * (["concave", "vm"].includes(a.type) ? -1 : 1);
const rad = Math.PI / 180;
const finite = Number.isFinite;
const nearZero = (x) => Math.abs(x) < 1e-9;
const inverse = (x) => (nearZero(x) ? Infinity : 1 / x);
const amber = "#dc6716",
  blue = "#246cbe",
  teal = "#007e77",
  light = "#a66833";
const shift = (p, angle, length) => ({ x: p.x + Math.cos(angle) * length, y: p.y + Math.sin(angle) * length });
const pt = (x, y) => ({ x, y });
export function wavelengthColor(nm) {
  // Approximate visible hues for a narrow band of light.
  const hue =
    nm < 440
      ? 271 - (nm - 400) * 0.84
      : nm < 490
        ? 237 - (nm - 440) * 1.54
        : nm < 530
          ? 160 - (nm - 490) * 1.15
          : nm < 580
            ? 114 - (nm - 530) * 1.34
            : Math.max(0, 47 - (nm - 580) * 0.7);
  return "hsl(" + Math.round(hue) + ", 92%, 46%)";
}
export function intensity(mm, width) {
  const phase = (2 * Math.PI * mm) / width;
  return nearZero(phase) ? 1 : Math.pow(Math.sin(phase) / phase, 2);
}
// The first and second face normals differ by the prism's apex angle.
// Rotate the prism to vary incidence while keeping the source horizontal.
function refraction(element, source, fluid, out, line, warn) {
  const {
    x,
    y,
    type,
    p: [incidence, index, dimension],
  } = element;
  const slab = type === "slab",
    n = type === "hollow" && fluid ? fluid.p[0] : index;
  const i = incidence * rad,
    A = slab ? 0 : dimension * rad;
  const r = Math.asin(Math.sin(i) / n),
    r2 = A - r;
  const internal = i - r,
    normal = i - A;
  const sinExit = n * Math.sin(r2),
    tir = Math.abs(sinExit) > 1 + 1e-12;
  const e = slab ? i : tir ? null : Math.asin(Math.min(1, Math.max(-1, sinExit)));
  const deviation = slab ? 0 : tir ? null : i + e - A;
  const at = (out[element.id] = { "i (°)": incidence });
  if (slab)
    Object.assign(at, {
      "r (°)": r / rad,
      "Shift (cm)": (dimension * Math.sin(internal)) / Math.cos(r),
      "Depth (cm)": dimension / n,
    });
  else if (!tir)
    Object.assign(at, {
      "Deviation (°)": deviation / rad,
      Index: n,
      "e (°)": e / rad,
      "r₁ (°)": r / rad,
      "r₂ (°)": r2 / rad,
    });
  if (tir) warn("Total internal reflection · change incidence.");
  if (!source) return;
  if (source.x >= element.x - 55 || Math.abs(source.y - y) > 8 || source.rotation !== 0 || element.rotation !== 0)
    warn("Place the ray box to the left and align its centre.");
  const side = 120,
    L = (0.52 * side) / Math.max(1, Math.cos(r) / Math.cos(r2));
  const span = slab ? (27 + 3.7 * dimension) / Math.cos(r) : (L * Math.sin(A)) / Math.cos(r2);
  const p = shift({ x, y }, internal, -span / 2),
    q = shift(p, internal, span);
  // Centre the entrance on the incident beam.
  q.y += y - p.y;
  p.y = y;
  let polygon;
  if (slab) {
    const d = (q.x - p.x) * Math.sin(i) - (q.y - p.y) * Math.cos(i);
    polygon = [
      shift(p, i - Math.PI / 2, 54 + d / 2),
      shift(q, i - Math.PI / 2, 54 - d / 2),
      shift(q, i + Math.PI / 2, 54 + d / 2),
      shift(p, i + Math.PI / 2, 54 - d / 2),
    ];
  } else {
    const apex = shift(p, i - Math.PI / 2, L);
    polygon = [apex, shift(apex, normal + Math.PI / 2, side), shift(apex, i + Math.PI / 2, side)];
  }
  const start = pt(source.x + 34, source.y);
  line(start, p, amber);
  line(p, q, blue);
  const end = tir ? shift(q, 2 * normal + Math.PI - internal, 31) : shift(q, deviation, 390);
  line(q, end, tir ? "#b63822" : amber);
  return {
    kind: slab ? "slab" : "prism",
    primary: element,
    source,
    p,
    q,
    end,
    polygon,
    start,
    n,
    i,
    r,
    r2,
    e,
    A,
    normal,
    internal,
    deviation,
    tir,
    medium: type,
    focus: null,
  };
}
function diffraction(laser, slit, screen, out, line, warn) {
  const nm = laser.p[0],
    gap = slit.p[0],
    distance = (screen.x - slit.x) / cm;
  if (
    distance <= 0 ||
    laser.x >= slit.x ||
    Math.abs(laser.y - slit.y) > 8 ||
    Math.abs(screen.y - slit.y) > 8 ||
    [slit, screen].some((p) => p.rotation % 180) ||
    laser.rotation !== 0
  ) {
    warn("Align laser → slit → screen. Keep their centres level.");
    return;
  }
  const width = (2 * nm * 1e-6 * distance * 10) / gap;
  out[slit.id] = { "D (cm)": distance, "Central width (mm)": width, "First minimum (mm)": width / 2 };
  const color = wavelengthColor(nm);
  line(laser, slit, color);
  for (const i of [-1, 0, 1]) line(slit, pt(screen.x, screen.y + i * Math.min(35, width * 2)), color, i !== 0);
  return { kind: "diffraction", source: laser, primary: slit, screen, width, distance, color, axis: slit.y };
}
function immersion(source, a, plane, fluid, sphere, out, line, warn) {
  const F = focal(a),
    reflector = mirror(a),
    u = (a.x - source.x) / cm;
  const [l, s] = sphere?.p || [3, 0.375],
    R = (l * l) / (0.6 * s) + s / 20;
  const target = reflector ? (2 * F) / fluid.p[0] : inverse(1 / F - (fluid.p[0] - 1) / R);
  if (!(target > 0 && finite(target))) {
    warn("This combination cannot return a real image. Adjust the liquid or curvature.");
    return;
  }
  const error = u - target;
  for (const sign of [-1, 1]) {
    const p = pt(a.x, a.y + sign * 27);
    line(source, p, amber);
    line(p, pt(source.x, a.y - (sign * 54 * error) / target), teal, false, true);
  }
  out[fluid.id] = {
    "Air (cm)": reflector ? 2 * F : F,
    "Liquid (cm)": target,
    "Return error (cm)": error,
    Index: fluid.p[0],
    ...(!reflector ? { "Radius (cm)": R } : {}),
  };
  return {
    kind: "liquid",
    source,
    primary: a,
    fluid,
    plane,
    axis: a.y,
    u,
    F,
    returnError: error,
    targetX: a.x - target * cm,
  };
}
function train(state, source, glass, screen, out, line, warn) {
  const [a, extra] = glass,
    b = extra?.parked ? null : extra;
  const axis = a.y,
    F = focal(a),
    u = (a.x - source.x) / cm;
  const needle = source.type === "needle",
    h = needle ? 0 : cm * source.p[0];
  const reflection = mirror(a),
    sign = reflection ? -1 : 1;
  const info = { kind: "train", rail: state.parts.some(p=>p.type==="bench"), primary: a, source, secondary: extra, inserted: !!b, screen, axis, F, u, h };
  if (glass.length > 2) warn("Use at most two powered optical elements.");
  if (a.rotation % 180 || b?.rotation % 180 || source.rotation || screen?.rotation % 180)
    warn("Keep the optical axis horizontal.");
  if (u <= 0 || Math.abs(axis - source.y) > 8) {
    warn("Place the object left of the optic on its axis.");
    return info;
  }
  if (b && reflection) warn("Place a lens before the second optical element.");
  if (b && (Math.abs(axis - b.y) > 8 || b.x <= a.x)) warn("Align the optical elements.");
  const get = (t) => state.parts.find((p) => p.type === t);
  if (get("liquid") && get("plane"))
    return immersion(source, a, get("plane"), get("liquid"), get("spher"), out, line, warn) || info;
  const v = inverse(1 / F - 1 / u),
    x1 = a.x + sign * cm * v;
  const first = (out[a.id] = { "u (cm)": u, "f (cm)": F });
  if (finite(v)) Object.assign(first, { "v (cm)": v, Magnification: -v / u });
  info.firstX = x1;
  // Use two independent incident heights. At every thin element the slope
  // changes by -height/f. Propagate rays even for an image at infinity.
  const heights = needle ? [30, -30] : [Math.min(h, 36), 0];
  const rays = heights.map((z) => {
    const p = pt(a.x, axis - z);
    line(pt(source.x, source.y - h), p, amber);
    return { z, slope: (z - h) / (u * cm) - z / (F * cm) };
  });
  let last = a,
    direction = sign;
  function through(next, d) {
    for (const ray of rays) {
      const from = pt(last.x, axis - ray.z);
      ray.z += ray.slope * d * cm;
      line(from, pt(next.x, axis - ray.z), direction > 0 ? amber : teal, false, direction < 0);
      ray.slope -= ray.z / (cm * focal(next));
    }
    last = next;
    direction = mirror(next) ? -1 : direction;
  }
  const returning = b && mirror(b) && !reflection;
  if (b && !reflection) {
    const d = (b.x - a.x) / cm,
      s = d - v,
      f = focal(b);
    info.distance = d;
    info.virtualObject = -s;
    const second = (out[b.id] = { "Spacing (cm)": d });
    if (nearZero(s)) warn("Change the lens separation.");
    const v2 = nearZero(s) ? 0 : inverse(1 / f - 1 / s);
    if (finite(v2)) second["v₂ (cm)"] = v2;
    if (finite(s)) second["u₂ (cm)"] = -s;
    if (!mirror(b) && !nearZero(F + f - d)) second["F pair (cm)"] = (F * f) / (F + f - d);
    through(b, d);
    if (finite(x1) && x1 > b.x) {
      for (const ray of rays) line(pt(b.x, axis - ray.z), pt(x1, axis + (h * v) / u), blue, true);
    }
    if (returning) {
      if (finite(s)) {
        info.returnError = -s + 2 * f;
        second["Mirror to image (cm)"] = -s;
        second["Return error (cm)"] = info.returnError;
      }
      info.targetX = x1 + 2 * f * cm;
      through(a, d);
    }
  }
  const [top, bottom] = rays,
    ds = top.slope - bottom.slope;
  const distance = nearZero(ds) ? Infinity : (bottom.z - top.z) / ds;
  const imageX = last.x + distance * direction,
    imageH = top.z + distance * top.slope;
  const virtual = distance < 0;
  info.virtual = virtual;
  info.infinite = !finite(distance);
  if (info.infinite) warn("Parallel rays · image at infinity.");
  else {
    info.imageX = imageX;
    info.imageH = imageH;
    info.imageDistance = distance / cm;
    if (h) info.magnification = imageH / h;
  }
  if (Math.abs(distance) > 1e-7) {
    for (const ray of rays) {
      const from = pt(last.x, axis - ray.z);
      const point = (d) => pt(last.x + d * direction, axis - ray.z - ray.slope * d);
      if (virtual) line(from, point(Math.max(-1350, distance)), blue, true);
      const to = virtual ? 360 : Math.min(distance, 1400);
      line(from, point(to), returning || reflection ? teal : amber, false, returning);
      if (!virtual && !returning && screen && direction * (screen.x - last.x) > to + 1)
        line(point(to), point(direction * (screen.x - last.x)), light);
    }
  }
  if (returning) {
    info.returning = true;
    if (finite(distance)) out[b.id]["Needle error (cm)"] = (imageX - source.x) / cm;
    if (screen) out[screen.id] = { "Screen removed": 1 };
  } else if (screen && !info.infinite) {
    if (Math.abs(screen.y - axis) > 8) warn("Move the screen onto the axis.");
    info.focusError = (screen.x - imageX) / cm;
    const screenDistance=direction*(screen.x-last.x);
    if(!virtual && distance>0 && screenDistance>0 && Math.abs(screen.y-axis)<=8 &&
       !(screen.rotation%180) && !(a.rotation%180) && !(b?.rotation%180) && Math.abs((b?.y??axis)-axis)<=8){
      // Trace the chief ray through the centre of the first lens and the
      // marginal rays from its 35-unit aperture to the actual screen plane.
      const fromCentre=needle ? 0 : bottom.z+bottom.slope*screenDistance;
      const spread=Math.abs((top.z-bottom.z)+(top.slope-bottom.slope)*screenDistance);
      info.projection={height:fromCentre,radius:35*spread/(heights[0]-heights[1])};
    }
    out[screen.id] = virtual
      ? { "Virtual image": 1 }
      : { "Focus error (cm)": info.focusError, "Image height (cm)": imageH / cm };
  }
  return info;
}
export function simulateOptics(state, out, warnings, lines) {
  const { parts } = state,
    get = (t) => parts.find((a) => a.type === t);
  const warn = (message) => warnings.push(message);
  const line = (from, to, color, virtual = false, back = false) => {
    const coords = [from.x, from.y, to.x, to.y];
    if (!coords.every(finite)) return;
    lines.push({ x: from.x, y: from.y, X: to.x, Y: to.y, color, virtual, back });
  };
  const source = get("candle") || get("needle"),
    screen = get("screen");
  const glass = parts.filter((a) => elements.includes(a.type)).sort((a, b) => a.x - b.x);
  for (const a of glass) out[a.id] = { "Power (D)": 100 / focal(a) };
  let info;
  for (const a of parts)
    if (["prism", "hollow", "slab"].includes(a.type)) {
      const beam = refraction(a, get("ray"), get("liquid"), out, line, warn);
      if (beam) info = beam;
      if (a.type === "slab" && get("scope")) {
        const scope = get("scope"),
          depth = out[a.id]["Depth (cm)"],
          error = scope.p[0] - depth;
        out[a.id]["Focus error (cm)"] = error;
        info = { kind: "microscope", primary: a, scope, depth, focusError: error };
      }
    }
  if (get("laser") && get("slit") && screen)
    info = diffraction(get("laser"), get("slit"), screen, out, line, warn) || info;
  if (source && glass.length) {
    info = train(state, source, glass, screen, out, line, warn);
    const m = state.imageMark;
    if (
      m &&
      m.object === source.x &&
      m.lens === info.primary.x &&
      m.f === info.F &&
      Math.abs(m.x - info.firstX) <= 3
    )
      info.mark = m.x;
  }
  return info;
}

// Estimate the turning point from *observations*. Only interpolate locally
// when the least deviation is bracketed by two higher readings.
export function minimumDeviation(points) {
  const samples = [...new Map(points.map(([x, y]) => [x, y])).entries()].sort((a, b) => a[0] - b[0]);
  if (samples.length < 3) return;
  const i = samples.reduce((best, p, j) => (p[1] < samples[best][1] ? j : best), 0);
  if (i === 0 || i === samples.length - 1) return;
  const [x, y] = samples[i],
    [xl, yl] = samples[i - 1],
    [xr, yr] = samples[i + 1];
  const left = (y - yl) / (x - xl),
    right = (yr - y) / (xr - x);
  const a = (right - left) / (xr - xl);
  if (!(a > 0)) return;
  const b = left + a * (x - xl),
    offset = -b / (2 * a);
  const incidence = x + offset;
  if (incidence < xl || incidence > xr) return;
  return { incidence, delta: y + offset * (a * offset + b), sampled: y, xl, xr, a };
}
