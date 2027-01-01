import { tr, fmt } from "./ui.js";
import { box, path, text, disc, range } from "./drawing.js";
import { angleArc } from "./ray-view.js";
import { cm, intensity, mirror } from "./optics.js";

const light = "#e3f3fc",
  muted = "#a5b9ce",
  teal = "#59e1cc",
  amber = "#ffc36b",
  sky = "#87bbff",
  red = "#ff9079",
  ink = "#102032";
const dash = (d, c = muted, w = 1) => `<g stroke-dasharray="6 5">${path(d, c, w)}</g>`;
const tick = (x, y, label, c = light) => text(x, y, label, 13, c);
const degree = (angle) => fmt((angle * 180) / Math.PI) + "°";
const arrow = (x, y, r, c, size = 7) =>
  `<g transform="translate(${x} ${y}) rotate(${(r * 180) / Math.PI})">${path(`M${-size} -4L0 0L${-size} 4`, c, 1.8, c)}</g>`;
function segment(p, q, c, virt = false, back = false) {
  const d = `M${p.x} ${p.y}L${q.x} ${q.y}`;
  if (virt) return dash(d, c, 1.7);
  const r = back ? 0.35 : 0.39;
  return (
    (back ? dash(d, c, 2.6) : path(d, c, 2.3)) +
    (Math.hypot(q.y - p.y, q.x - p.x) > 37
      ? arrow(p.x + (q.x - p.x) * r, p.y + (q.y - p.y) * r, Math.atan2(q.y - p.y, q.x - p.x), c)
      : "")
  );
}
function measure(a, b, y, label, c = light) {
  if (!Number.isFinite(a + b) || a < 6 || b < 6 || a > 794 || b > 794) return "";
  return path(`M${a} ${y - 6}v12m0 -6H${b}m0 -6v12`, c, 1.2) + tick((a + b) / 2, y - 8, label, c);
}
function object(x, y, h, label, c, dotted = false) {
  if (!Number.isFinite(x + y + h) || x < 10 || x > 790) return "";
  const H = Math.sign(h) * Math.min(114, Math.abs(h));
  const d = `M${x} ${y}v${-H}`;
  return (
    (dotted ? dash(d, c, 2.2) : path(d, c, 2.2)) +
    (Math.abs(H) > 8 ? arrow(x, y - H, H < 0 ? Math.PI / 2 : -Math.PI / 2, c) : disc(x, y, 4, c)) +
    tick(x, Math.max(51, Math.min(268, y - H + (H < 0 ? 19 : -15))), label, c)
  );
}
function optic(a, y, label) {
  const s = a.type === "cm" ? 1 : -1;
  const d = mirror(a)
    ? `M${-12 * s} -85Q${12 * s} 0 ${-12 * s} 85`
    : a.type === "convex"
      ? "M0 -85Q26 0 0 85Q-26 0 0 -85Z"
      : "M-13 -85H13Q0 0 13 85H-13Q0 0 -13 -85Z";
  return (
    `<g transform="translate(${a.x} ${y})">` +
    path(d, sky, 2, mirror(a) ? "none" : "#76dfea36") +
    (mirror(a) ? range(15, (i) => path(`M${-11 * s * ((i - 7) / 7) ** 2} ${(i - 7) * 11}l7 -5`, muted, 1)) : "") +
    tick(0, -102, label, light) +
    "</g>"
  );
}
function train(o, lines) {
  const y = 153,
    a = o.primary,
    b = o.inserted ? o.secondary : null,
    z = 1.92;
  const xy = (x, v) => ({ x, y: y + (v - o.axis) * z });
  let s = dash("M17 153H783");
  if (!o.returning && o.screen && o.kind !== "liquid") {
    const sx = o.screen.x;
    s += box(sx - 2, y - 86, 4, 172, "#f6f9ffa6") + tick(sx, 35, tr("Screen", "पर्दा"), muted);
  }
  const x1 = o.mark ?? o.firstX;
  if (b && Number.isFinite(x1) && x1 > 0 && x1 < 790) {
    s += dash(`M${x1} 78V237`, sky) + tick(x1, 70, "I₁", sky);
  }
  s += optic(a, y, mirror(a) ? "P" : "L₁") + (b ? optic(b, y, mirror(b) ? "P" : "L₂") : "");
  for (const side of [-1, 1]) {
    if (mirror(a) && side !== (o.F > 0 ? -1 : 1)) continue;
    const x = a.x + side * cm * Math.abs(o.F);
    if (x > 18 && x < 780 && Math.abs(x - (b?.x ?? -100)) > 12)
      s += disc(x, y, 3, sky) + tick(x, y + 20, mirror(a) ? "F" : side < 0 ? "F₁" : "F₂", sky);
  }
  for (const l of lines)
    s += segment(
      xy(l.x, l.y),
      xy(l.X, l.Y),
      l.virtual ? sky : l.back || l.color === "#007e77" ? teal : amber,
      l.virtual,
      l.back,
    );
  s += object(o.source.x, y, (o.h || 0) * z, "O", amber);
  if (o.returning && Math.abs(o.imageX - o.source.x) < 25) s += tick(o.source.x + 20, y + 28, "O′", teal);
  else if (!o.infinite)
    s += object(o.imageX, y, o.imageH * z, o.returning ? "O′" : b ? "I₂" : "I", teal, o.virtual);
  if (b) {
    s += measure(b.x, x1, 304, (o.returning ? "R" : "u₂") + " = " + fmt((x1 - b.x) / cm) + " cm", sky);
    if (!o.returning) s += measure(b.x, o.imageX, 343, "v₂ = " + fmt(o.imageDistance) + " cm", teal);
    else s += measure(o.source.x, a.x, 304, "u = " + fmt(o.u) + " cm", amber);
  } else {
    s += measure(o.source.x, a.x, 304, "u = " + fmt(o.u) + " cm", amber);
    if (!o.infinite) s += measure(a.x, o.imageX, 343, "v = " + fmt(o.imageDistance) + " cm", teal);
  }
  return s;
}
function prism(o) {
  const center = { x: 365, y: 151 },
    factor = 1.57;
  const pos = (p) => ({ x: center.x + (p.x - o.primary.x) * factor, y: center.y + (p.y - o.primary.y) * factor });
  const p = pos(o.p),
    q = pos(o.q);
  const along = (p, a, r) => ({ x: p.x + r * Math.cos(a), y: p.y + r * Math.sin(a) });
  const start = { x: 20, y: p.y },
    end = o.tir ? pos(o.end) : along(q, o.deviation, 490);
  const normal = (p, a) => {
    const l = along(p, a, -105),
      r = along(p, a, 105);
    return dash(`M${l.x} ${l.y} L${r.x} ${r.y}`);
  };
  const points = o.polygon.map(pos);
  let s =
    path("M" + points.map((v) => v.x + " " + v.y).join("L") + "Z", sky, 2, "#63c3eb36") +
    normal(p, o.i) +
    normal(q, o.normal) +
    segment(start, p, amber) +
    segment(p, q, sky) +
    segment(q, end, o.tir ? red : teal);
  if (o.i > 0.025) s += angleArc(p, Math.PI, Math.PI + o.i, 78, "i", amber);
  if (o.kind === "prism" && !o.tir) {
    s += dash(`M${q.x} ${q.y}H780`, muted) + angleArc(q, 0, o.deviation, 107, "δ", teal);
    if (Math.abs(o.e) > 0.02) s += angleArc(q, o.normal, o.deviation, 59, "e", light);
    const apex = points[0];
    s += angleArc(apex, o.normal + Math.PI / 2, o.i + Math.PI / 2, 25, "A", sky);
  } else if (o.kind === "slab") {
    s += dash(`M${p.x} ${p.y}H778`);
    if (o.i > 0.025) s += angleArc(p, o.internal, o.i, 31, "r", sky);
    s += path(`M680 ${p.y}V${q.y}`, light, 1.3) + tick(690, (p.y + q.y) / 2, "d", light);
  }
  const rows =
    o.kind === "slab"
      ? [
          ["i", o.i],
          ["r", o.r],
          ["e", o.e],
        ]
      : [
          ["r₁", o.r],
          ["r₂", o.r2],
          ["A", o.A],
        ];
  rows.forEach(([k, v], i) => (s += tick(105, 237 + i * 26, k + " = " + degree(v), light)));
  if (o.tir) s += tick(625, 96, tr("Total internal reflection", "पूर्ण आंतरिक परावर्तन"), red);
  return s;
}
function diffraction(o) {
  const width = o.width,
    color = o.color,
    half = Math.max(8, Math.min(300, Math.ceil(width * 2.75)));
  let s = box(40, 38, 720, 83, "#030810");
  const point = (i) => intensity(((i - 360) * half) / 360, width);
  for (let i = 0; i < 720; i++)
    s += `<rect x="${40 + i}" y="42" width="1.1" height="75" fill="${color}" opacity="${point(i) ** 0.6}"/>`;
  s +=
    path("M40 165V288H760", muted, 1.2) +
    path("M" + range(721, (i) => i + 40 + " " + (288 - point(i) * 120) + " "), teal, 2);
  const side = (180 * width) / half;
  s += measure(400 - side, 400 + side, 151, fmt(width) + " mm", amber);
  for (const x of [400 - side, 400 + side]) s += dash(`M${x} 42V288`, amber);
  for (let i = -3; i <= 3; i++) s += tick(400 + i * 120, 310, fmt((i * half) / 3), light);
  return (
    s + tick(400, 339, tr("Distance from centre (mm)", "केंद्र से दूरी (mm)"), muted) + tick(24, 175, "I₀", light)
  );
}
function microscope(o) {
  const h = 190,
    d = (h * o.depth) / o.primary.p[2],
    mark = 80 + h,
    virtual = 80 + d;
  let s = box(165, 80, 455, h, "#6fcce044", 0) + path("M165 80H620M165 270H620", sky, 2);
  const x = 355;
  for (const sign of [-1, 1]) {
    const p = { x: x + sign * 54, y: 80 };
    s +=
      segment({ x, y: mark }, p, amber) +
      segment(p, { x: p.x + (sign * 54 * 63) / d, y: 17 }, teal) +
      segment(p, { x, y: virtual }, sky, true);
  }
  const pos = 80 + (h * o.scope.p[0]) / o.primary.p[2];
  s += dash(`M180 ${pos}H610`, red) + disc(x, mark, 5, amber) + disc(x, virtual, 5, teal);
  return (
    s +
    tick(x, 307, tr("Actual mark", "वास्तविक चिह्न"), amber) +
    tick(x + 127, virtual, tr("Apparent mark", "आभासी चिह्न"), teal) +
    tick(108, Math.min(333, pos), tr("Focus", "फोकस"), red)
  );
}
export function diagram(result) {
  const o = result.optics;
  if (!o) return "";
  const drawing = o.p
    ? prism(o)
    : o.kind === "diffraction"
      ? diffraction(o)
      : o.kind === "microscope"
        ? microscope(o)
        : train(o, result.lines);
  const grid =
    range(25, (i) => path(`M${i * 32} 0V360`, "#203348", 0.8)) +
    range(12, (i) => path(`M0 ${i * 32}H800`, "#203348", 0.8));
  return `<svg viewBox="0 0 800 360" role="img" aria-label="${tr("Live optical diagram", "प्रकाशिकी आरेख")}">${box(0, 0, 800, 360, ink, 0)}${grid}${drawing}</svg>`;
}
