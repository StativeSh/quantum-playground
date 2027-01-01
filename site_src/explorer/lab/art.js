import { face } from "./faces.js";
import { opticalArt } from "./optical-art.js";
import { toolsArt } from "./tools-art.js";
import { range, dark, silver, brass, ink, box, disc, path, text, screw, wood, stand } from "./drawing.js";
import { gear } from "./equipment.js";

const red = "#bf3f2f",
  grip = "url(#bakelite)",
  steel = "url(#blade)",
  copper = "url(#copper)";
const leads = path("M-50 0H50", steel, 4);
function compass(a, angle) {
  const tangent = a.type === "tg";
  return (
    (tangent
      ? wood +
        range(
          3,
          (i) =>
            `<ellipse rx="${42 - i * 3}" ry="${37 - i * 3}" stroke="#c7642a" fill="none" stroke-width="2.5"/>`,
        )
      : "") +
    disc(0, 0, 34, grip) +
    disc(0, 0, 32, brass) +
    disc(0, 0, 29, "#fdf7e9") +
    range(36, (i) => `<g transform="rotate(${i * 10})">${box(-0.45, -28, 0.9, i % 3 ? 2 : 4, ink, 0)}</g>`) +
    text(0, -16, "N", 6, red) +
    text(0, 22, "S", 6) +
    text(20, 2, "E", 6) +
    text(-20, 2, "W", 6) +
    `<g transform="rotate(${angle})">` +
    path("M0 -25L4 0H-4Z", red, 1, red) +
    path("M-4 0H4L0 25Z", dark, 1, dark) +
    "</g>" +
    disc(0, 0, 4, brass) +
    screw(0, 0)
  );
}
function remaining(a, value, data) {
  const t = a.type,
    [v, w, z] = a.p,
    { icon } = gear[t];
  if (icon === "compass") return compass(a, value);
  if (t === "diode")
    return (
      leads +
      box(-23, -11, 46, 22, "url(#enamel)", 5) +
      box(11, -11, 5, 22, steel, 0) +
      text(-5, 2, "PN", 7, "#fff") +
      text(-35, -7, "A", 8) +
      text(36, -7, "K", 8)
    );
  if (t === "shunt")
    return (
      wood +
      box(-37, -11, 74, 20, steel) +
      box(-35, -8, 11, 23, brass) +
      box(24, -8, 11, 23, brass) +
      disc(-30, -8, 7, silver) +
      disc(30, -8, 7, silver) +
      screw(-30, -8) +
      screw(30, -8) +
      text(0, 2, +v.toFixed(3) + " Ω", 7)
    );
  if (t === "fuse")
    return (
      leads +
      box(-35, -11, 70, 22, "url(#glass)") +
      box(-38, -13, 15, 26, steel) +
      box(23, -13, 15, 26, steel) +
      path(data["Open fuse"] ? "M-23 0L-9 -1M9 3L23 0" : "M-23 0H23", red, 1.4) +
      text(0, -16, v + " A", 8)
    );
  if (t === "wood" || t === "rod")
    return (
      box(-47, -14, 94, 28, t === "wood" ? "url(#walnut)" : steel, 7) +
      box(37, -13, 9, 26, t === "wood" ? "#8c4a20" : silver, 5)
    );
  if (t === "cell" && z === 1)
    return (
      box(-40, -19, 80, 45, "url(#glass)", 4) +
      box(-36, -8, 72, 31, "#9acadb") +
      box(-27, -30, 8, 52, silver) +
      box(19, -30, 8, 52, copper) +
      box(-4, -16, 8, 41, "#efe5bd") +
      text(0, 37, "Zn   |   Cu", 8)
    );
  if (t === "battery" || t === "cell")
    return (
      box(-46, -20, 92, 40, "url(#enamel)", 5) +
      box(19, -20, 27, 40, copper, 2) +
      box(-48, -18, 4, 36, steel, 1) +
      box(46, -7, 6, 14, steel) +
      text(31, 5, "+", 16, "white") +
      text(-15, 4, v + " V", 13, "#f1f5ed")
    );
  if (t === "ldr")
    return (
      wood +
      disc(0, -6, 27, silver) +
      disc(0, -6, 24, "#f1d793") +
      path(
        "M-18 -12V-1Q-18 6 -12 5V-19Q-12 -25 -6 -19V6Q-6 13 0 6V-19Q0 -25 6 -19V6Q6 13 12 6V-18Q18 -15 18 -6V1",
        "#a15035",
        2.3,
      ) +
      disc(-9, -20, 4, "#fff9")
    );
  if (t === "cap")
    return (
      leads +
      box(-20, -28, 40, 56, "url(#enamel)") +
      box(-18, -32, 36, 6, silver) +
      box(-20, 24, 40, 6, silver) +
      box(10, -26, 7, 50, "#acc0d2", 0) +
      range(4, (i) => text(13.5, -17 + i * 12, "−", 7)) +
      text(-5, 0, v, 9, "white") +
      text(-5, 11, "µF", 7, "white")
    );
  if (t === "bell")
    return (
      stand +
      box(-32, -7, 64, 22, grip) +
      disc(0, -10, 28, brass) +
      disc(0, -10, 22, "#dfb158") +
      screw(0, -10) +
      path("M-31 -16L-40 20", steel, 4) +
      disc(-30, -16, 6, dark) +
      disc(-9, -22, 5, "#fef2cf")
    );
  if (icon === "transformer")
    return (
      wood +
      path("M-34 17V-26H34V17Z", dark, 14) +
      range(4, (i) =>
        path(`M${-29 - i * 3} ${12 + i * 3}V${-21 - i * 3}H${29 + i * 3}V${12 + i * 3}Z`, "#455565", 1),
      ) +
      (t === "tcore"
        ? ""
        : range(8, (i) => box(-50, -23 + i * 5, 31, 4, copper) + box(19, -23 + i * 5, 31, 4, "url(#lacquer)")))
    );
  if (t === "mag")
    return (
      box(-47, -12, 94, 30, dark) +
      box(-47, -15, 47, 28, "url(#lacquer)", 1) +
      box(0, -15, 47, 28, "#3164a6", 1) +
      box(-45, -13, 90, 3, "#ffffff57") +
      text(-23, 5, "N", 16, "white") +
      text(23, 5, "S", 16, "white")
    );
  if (t === "mass") {
    const n = Math.min(6, 1 + Math.ceil(v * 2));
    return (
      path("M0 28V-26q14 -15 0 -15q-9 0 -7 8", dark, 3) +
      box(-25, 28, 50, 4, ink) +
      range(n, (i) => box(-22, 19 - i * 8, 44, 7, brass, 1) + box(-5, 19 - i * 8, 4, 7, ink, 0))
    );
  }
  if (t === "balls") {
    const length = 57,
      x = Math.min(34, (length * v) / (2 * z)),
      y = length * Math.sqrt(1 - (x / length) ** 2) - 30;
    return (
      box(-22, -35, 44, 6, grip) +
      path(`M${-x} ${y}L0 -30L${x} ${y}`, ink, 1.25) +
      disc(-x, y, 8, silver) +
      disc(x, y, 8, silver)
    );
  }
  return "";
}
export function art(a, value = 0, data = {}, optics) {
  return opticalArt(a, data, optics) || toolsArt(a, data) || face(a, value, data) || remaining(a, value, data);
}
