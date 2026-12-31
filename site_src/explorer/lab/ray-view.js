import { box, disc, path, text } from "./drawing.js";
import { tr, fmt } from "./ui.js";
import { cm, mirror } from "./optics.js";

const navy = "#193746",
  red = "#b53f27",
  green = "#007465",
  blue = "#235fa7";
const dashed = (p, c = navy, w = 1) => `<g stroke-dasharray="5 4">${path(p, c, w)}</g>`;
const group = (html, cls = "") => `<g pointer-events="none" class="${cls}">${html}</g>`;
function tag(x, y, label, c = navy) {
  if (!Number.isFinite(x + y) || x < 3 || x > 797 || y < 4 || y > 593) return "";
  const w = Math.max(20, label.length * 6.7 + 15);
  x = Math.max(w / 2 + 4, Math.min(796 - w / 2, x));
  return box(x - w / 2, y - 12, w, 20, "#fffcf4eb", 5) + text(x, y + 2, label, 11, c);
}
function arrow(x, y, d, c, size = 6) {
  return `<g transform="translate(${x} ${y}) rotate(${(d * 180) / Math.PI})">${path(`M${-size} ${-size * 0.6} L0 0 L${-size} ${size * 0.6}`, c, 1.4, c)}</g>`;
}
function ray(l) {
  const { x, y, X, Y, color, virtual, back } = l;
  const d = `M${x} ${y}L${X} ${Y}`,
    r = back ? 0.35 : 0.39;
  return virtual
    ? dashed(d, color, 1.6)
    : path(d, "#fdf8d9a8", 4) +
        (back ? dashed(d, color, 2.4) : path(d, color, 2.1)) +
        (Math.hypot(X - x, Y - y) > 55
          ? arrow(x + (X - x) * r, y + (Y - y) * r, Math.atan2(Y - y, X - x), color, 7)
          : "");
}
function normals(o) {
  let html = "";
  for (const [p, angle] of [
    [o.p, o.i],
    [o.q, o.normal],
  ]) {
    const dx = Math.cos(angle) * 72,
      dy = Math.sin(angle) * 72;
    html += dashed(`M${p.x - dx} ${p.y - dy}l${dx * 2} ${dy * 2}`, navy, 1.2) + disc(p.x, p.y, 3, navy);
  }
  if (o.kind === "prism" && !o.tir) {
    const { x, y } = o.q;
    html += dashed(`M${x} ${y}h142`) + angleArc({ x, y }, 0, o.deviation, 86, "δ", red);
  }
  return html;
}
export function angleArc(p, a, b, r, label, c) {
  const q = (angle) => [p.x + Math.cos(angle) * r, p.y + Math.sin(angle) * r];
  const mid = (a + b) / 2;
  return (
    path(`M${q(a)}A${r} ${r} 0 0 ${b > a ? 1 : 0} ${q(b)}`, c, 1.6) +
    text(p.x + Math.cos(mid) * (r + 15), p.y + Math.sin(mid) * (r + 15) + 4, label, 13, c)
  );
}
function rulerMarks(o, rail) {
  const y = o.axis,
    mid = o.primary;
  let html = dashed(`M15 ${y}H785`, navy);
  if (rail && rail.y - y > 60) {
    for (const a of [o.source, o.primary, o.inserted ? o.secondary : null, !o.returning ? o.screen : null].filter(
      Boolean,
    )) {
      html +=
        path(`M${a.x} ${a.y + 39}V${a.y + 47}M${a.x} ${a.y + 70}V${rail.y - 15}`, "#334755", 2.5) +
        path(`M${a.x - 5} ${rail.y - 18}h10l-5 8Z`, red, 1, red);
    }
  }
  const f = Math.abs(o.F) * cm;
  for (const sign of mirror(mid) ? [o.F > 0 ? -1 : 1] : [-1, 1]) {
    const x = mid.x + sign * f;
    if (
      x < 22 ||
      x > 778 ||
      (Math.abs(o.firstX - x) < 24 && o.secondary) ||
      [o.source, o.primary, o.inserted ? o.secondary : null, !o.returning ? o.screen : null].some(
        (a) => a && Math.abs(a.x - x) < 32,
      )
    )
      continue;
    html += disc(x, y, 3.3, green) + text(x, y - 9, mirror(mid) ? "F" : sign === 1 ? "F₂" : "F₁", 12, green);
  }
  return html;
}
function annotation(o) {
  const y = o.axis;
  let html = "";
  const second = o.secondary;
  if (second && Number.isFinite(o.firstX) && o.firstX > o.primary.x && o.firstX < 790) {
    const x = o.mark ?? o.firstX;
    html +=
      dashed(`M${x} ${y - 68}v108`, blue, 1.2) +
      tag(x, y - 78, (o.mark ? tr("Marked ", "अंकित ") : "") + "I₁", blue);
  }
  if (o.virtual && Number.isFinite(o.imageH) && o.imageX >= 12 && o.imageX < 788) {
    const x = o.imageX,
      h = Math.min(118, Math.max(-118, o.imageH));
    html +=
      dashed(`M${x} ${y}v${-h}`, blue, 2.2) +
      arrow(x, y - h, h < 0 ? Math.PI / 2 : -Math.PI / 2, blue, 9) +
      tag(x, y - h - 24, tr("Virtual", "आभासी"), blue);
  } else if (!o.infinite && Number.isFinite(o.imageX) && o.imageX >= 12 && o.imageX < 788) {
    const x = o.imageX,
      h = o.imageH;
    html += disc(x, y - h, 4.3, "white") + disc(x, y - h, 2.6, green);
    if (o.returning)
      html += tag(
        o.source.x,
        y - 70,
        Math.abs(o.returnError) < 0.5 ? tr("Coincidence", "संपात") : tr("Needle", "सुई"),
        green,
      );
    else if (!(second && !o.inserted)) html += tag(x, y - 78, second ? "I₂" : "I", green);
  }
  return html;
}
export function projection(o) {
  if (o?.kind !== "train" || !o.screen || o.returning || o.infinite || o.virtual || !Number.isFinite(o.imageH))
    return "";
  const scale = Math.max(-1.04, Math.min(1.18, o.imageH / 30)),
    blur = Math.min(10, Math.abs(o.focusError) * 1.2);
  return group(
    `<g style="filter:blur(${blur}px)" transform="translate(${o.screen.x} ${o.screen.y}) scale(1 ${scale || 1})">` +
      (o.h
        ? box(-5, -16, 10, 17, "#e5873b", 1) + path("M0 -16Q-9 -20 1 -26Q9 -16 0 -16", "#df741c", 1, "#ffcb30")
        : disc(0, 0, 4.5, red)) +
      "</g>",
    "projection",
  );
}
export function scene(result, parts, raysOn) {
  const o = result.optics;
  let html = "";
  if (o?.axis && o.primary && o.source && o.kind !== "diffraction")
    html += rulerMarks(
      o,
      parts.find((a) => a.type === "bench"),
    );
  if (raysOn) {
    html += result.lines.map(ray).join("");
    if (o?.p) html += normals(o);
    if (o?.kind === "train") html += annotation(o);
  }
  return group(html, "rayLayer");
}
export function overlay(o, raysOn) {
  if (!o) return "";
  let html = projection(o);
  if (o.p && raysOn) {
    html +=
      path(`M${o.p.x} ${o.p.y}L${o.q.x} ${o.q.y}`, blue, 2.2) +
      disc(o.p.x, o.p.y, 2.7, blue) +
      disc(o.q.x, o.q.y, 2.7, blue);
    html +=
      tag(o.p.x - 104, o.p.y - 25, "i = " + fmt((o.i * 180) / Math.PI) + "°") +
      tag(
        o.q.x + 105,
        o.q.y - 38,
        o.tir ? tr("Internal reflection", "आंतरिक परावर्तन") : "e = " + fmt((o.e * 180) / Math.PI) + "°",
      );
  }
  return group(html);
}
