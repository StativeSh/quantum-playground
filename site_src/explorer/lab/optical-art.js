import { action, box, brass, dark, disc, ink, path, range, screw, silver, text } from "./drawing.js";
import { wavelengthColor, intensity } from "./optics.js";

const glass = "url(#optic)",
  grip = "url(#bakelite)",
  steel = "url(#blade)",
  edge = "#356778",
  red = "#c33826";
const mount =
  box(-30, 38, 60, 6, dark, 2) +
  box(-29, 34, 58, 7, steel, 2) +
  box(-11, 28, 22, 10, grip) +
  box(-3, 7, 6, 26, silver, 1) +
  screw(-23, 38) +
  screw(23, 38) +
  box(7, 28, 9, 4, brass, 1);
const holes = range(6, (i) => box(-31 + i * 7, -18, 3, 11, "#0d1926", 1));
const cup = box(-29, 27, 58, 6, ink) + box(-26, 23, 52, 7, steel);
function lens(t) {
  const converging = t === "convex",
    flat = t === "plane";
  const d = converging ? "M0 -36 Q34 0 0 36Q-34 0 0 -36Z" : "M-16 -36H16Q1 0 16 36H-16Q-1 0 -16 -36Z";
  const body =
    path(d, edge, 1.3, glass) +
    path(converging ? "M-2 -31Q-20 -3 -10 17" : "M-11 -31Q-4 -7 -7 14", "#f1fdff", 2.5);
  const s = t === "cm" ? 1 : -1;
  const shape = flat
    ? "M-4 -35H2V35H-4Z"
    : `M${-11 * s} -35 Q${18 * s} 0 ${-11 * s} 35 L${-5 * s} 35 Q${24 * s} 0 ${-5 * s} -35Z`;
  const reflector =
    path(shape, ink, 2, silver) +
    path(flat ? "M-4 -34V34" : `M${-11 * s} -35 Q${18 * s} 0 ${-11 * s} 35`, "#d5f8ff", 2.4) +
    range(12, (i) => {
      const y = i * 5.7 - 31,
        x = flat ? 2 : (10 - 15 * (y / 35) ** 2) * s;
      return path(`M${x} ${y}l5 -3`, ink, 1.3);
    });
  return (
    mount +
    (["convex", "concave"].includes(t) ? body : reflector) +
    box(-12, 30, 24, 6, grip, 1) +
    screw(0, 33) +
    (["convex", "concave"].includes(t) ? box(-8, -38, 16, 4, steel) : "")
  );
}
function beamPolygon(info, a) {
  const prism = info.kind === "prism";
  const pts = info.polygon.map((p) => [p.x - a.x, p.y - a.y]);
  const outline = (points) => "M" + points.map(([x, y]) => x + " " + y).join("L") + "Z";
  const top = pts.map(([x, y]) => [x + 7, y - 8]);
  return (
    path(outline(top), edge, 1, glass) +
    pts
      .map(([x, y], i) => {
        const j = (i + 1) % pts.length;
        return path(outline([[x, y], pts[j], top[j], top[i]]), "#6fa0ae", 0.9, i % 2 ? "#cbe9ed88" : "#60b6c184");
      })
      .join("") +
    path(outline(pts), edge, 1.7, prism ? "#a0dce868" : "#98dfea60") +
    path(outline(pts.map(([x, y]) => [0.92 * x, 0.92 * y])), "#f7ffffcd", 1)
  );
}
function microscope(depth) {
  const y = depth * 2 - 12;
  return (
    box(-50, 29, 100, 12, grip) +
    box(-47, 28, 94, 6, steel) +
    box(-38, -39, 7, 69, silver) +
    box(-41, -40, 13, 6, grip) +
    range(23, (i) => box(-30, -32 + i * 2.5, i % 5 ? 4 : 7, 0.8, ink, 0)) +
    box(-43, y - 6, 64, 11, steel) +
    box(-42, y - 9, 14, 17, grip) +
    screw(-35, y) +
    box(3, y - 22, 22, 36, grip) +
    box(2, y - 26, 24, 5, brass) +
    box(6, y - 31, 16, 6, grip) +
    box(5, y + 11, 18, 8, silver) +
    box(7, y + 17, 14, 5, grip) +
    action("knob", disc(-9, y + 2, 9, brass) + disc(-9, y + 2, 7, grip) + screw(-9, y + 2)) +
    box(-18, 24, 47, 4, glass)
  );
}
function protractor(v) {
  return (
    path("M-52 24A52 52 0 0 1 52 24Z", ink, 1.5, "#faffefba") +
    path("M-30 19A30 30 0 0 1 30 19Z", ink, 0.8, "#fffbef7a") +
    range(37, (i) => {
      const d = i * 5 - 90,
        r = (d * Math.PI) / 180;
      return (
        `<g transform="translate(0 24) rotate(${d})">${box(-0.42, -52, 0.84, i % 2 ? 4 : 8, dark, 0)}</g>` +
        (i % 6 ? "" : text(39 * Math.sin(r), 25 - 39 * Math.cos(r), 180 - i * 5, 5.2))
      );
    }) +
    box(-53, 24, 106, 5, steel) +
    `<g transform="translate(0 24) rotate(${90 - v})">${path("M0 0V-47", red, 1.6)}</g>` +
    disc(0, 24, 3, brass)
  );
}
function rail(a) {
  const start = -a.x;
  return (
    `<g transform="translate(${start} 0)">` +
    box(28, -13, 744, 34, dark, 4) +
    box(30, -20, 740, 5, silver, 2) + box(30, 15, 740, 5, silver, 2) +
    box(30, -16, 740, 32, steel, 4) +
    box(33, -12, 734, 22, "#eff0e8", 1) +
    range(121, (i) => {
      const j = i + 7;
      return box(6 * j - 0.25, -12, 0.7, j % 5 ? 5 : 9, ink, 0) + (j % 10 ? "" : text(j * 6, 6, j, 8));
    }) +
    text(23, 5, "cm", 7) +
    range(4, (i) => box(40 + i * 237, 16, 10, 7, grip)) +
    screw(33, -3) +
    screw(767, -3) +
    "</g>"
  );
}
export function pattern(width, color) {
  return (
    box(-39, -38, 78, 76, "#0d1623", 2) +
    range(75, (i) => {
      const z = intensity((i - 37) / 4, width);
      return `<rect x="${i - 37.5}" y="-32" width="1.2" height="64" fill="${color}" opacity="${Math.pow(z, 0.57)}"/>`;
    })
  );
}
export function opticalArt(a, data = {}, info) {
  const t = a.type,
    [v] = a.p;
  if (["convex", "concave", "vm", "cm", "plane"].includes(t)) return lens(t);
  if (t === "candle") {
    const h = 6 * v;
    return (
      mount +
      box(-16, 0, 32, 8, brass) +
      box(-9, 6 - h, 18, Math.max(3, h - 3), "url(#ivory)") +
      path(`M0 ${9 - h}v-8`, ink, 1.7) +
      `<g transform="translate(0 ${1 - h})">` +
      disc(0, 0, 24, "url(#lampLight)") +
      path("M0 7Q-10 5 -3 -7L1 -14Q3 -6 6 -1Q9 6 0 7Z", "#da6121", 0.9, "#ffb631") +
      path("M-1 5Q-5 3 1 -5Q6 4 -1 5Z", "none", 0, "#fff9bd") +
      "</g>"
    );
  }
  if (t === "needle")
    return (
      mount +
      box(-7, 14, 14, 15, grip) +
      box(-1.6, 0, 3.2, 21, silver) +
      disc(0, 0, 4.4, red) +
      disc(-1, -1, 1.5, "#ffc1ae")
    );
  if (t === "screen")
    return (
      mount +
      box(-39, -38, 78, 72, grip) +
      box(-36, -35, 72, 65, "#fffcf4", 1) +
      (info?.kind === "diffraction" ? pattern(info.width, info.color) : path("M-36 0h6M36 0h-6", "#9ca7a7", 0.8))
    );
  if (t === "bench") {
    if (info?.kind === "train") return rail(a);
    return (
      box(-56, -10, 112, 25, dark) +
      box(-55, -12, 110, 21, steel) +
      range(21, (i) => box(-50 + i * 5, -11, 0.8, i % 5 ? 4 : 8, dark, 0)) +
      range(
        3,
        (i) =>
          box(i * 37 - 46, 2, 18, 12, grip) +
          box(i * 37 - 40, -29, 6, 34, silver) +
          box(i * 37 - 43, -30, 12, 6, brass),
      )
    );
  }
  if (t === "prism" || t === "hollow" || t === "slab") {
    if (info?.primary === a && info.polygon) return beamPolygon(info, a);
    if (t === "slab")
      return (
        path("M-46 -20L-34 -30H46V20L35 30H-46Z", edge, 1.3, glass) +
        path("M-46 -20H35V30M35 -20L46 -30", "#f6fbff", 1.8) +
        path("M-40 11L-8 -17M-28 13L-4 -8", "#fff9", 3)
      );
    return (
      path("M-45 33L-2 -35L11 -40L51 22L42 33Z", edge, 1.4, glass) +
      path("M-2 -35L42 33M-30 22L-3 -25M-17 25L-4 3", "#fbffff", 2.7) +
      (t === "hollow" ? path("M-30 17H27L35 30H-39Z", edge, 1, "#4dabbc99") : "")
    );
  }
  if (t === "scope") return microscope(v);
  if (t === "pro") return protractor(v);
  if (t === "ray")
    return (
      mount +
      box(-46, -25, 79, 50, grip, 5) +
      box(-43, -24, 74, 43, "url(#enamel)", 5) +
      holes +
      box(-42, 3, 60, 12, dark) +
      text(-12, 12, "RAY BOX", 8, "#e1e6e7") +
      screw(26, -18) +
      screw(26, 13) +
      box(30, -13, 10, 26, brass) +
      box(38, -9, 6, 18, silver) +
      box(42, -4, 4, 8, "#fff1af")
    );
  if (t === "laser")
    return (
      mount +
      box(-44, -13, 77, 26, "url(#enamel)", 5) +
      box(-45, -10, 9, 20, silver, 1) +
      box(-23, -10, 36, 20, "#f3ce68", 1) +
      text(-5, 3, v + " nm", 7) +
      range(4, (i) => box(i * 3 + 20, -12, 1, 24, dark, 0)) +
      box(31, -8, 11, 16, steel) +
      box(40, -5, 5, 10, wavelengthColor(v))
    );
  if (t === "slit") {
    const gap = 1.4 + v * 9;
    return (
      mount +
      box(-33, -37, 66, 70, grip) +
      box(-27, -32, 54, 55, steel) +
      box(-24, -30, 24 - gap / 2, 50, ink, 1) +
      box(gap / 2, -30, 24 - gap / 2, 50, ink, 1) +
      box(-gap / 2, -30, gap, 50, "#fff", 0) +
      screw(-28, -32) +
      screw(28, -32) +
      action(
        "knob",
        box(32, -6, 13, 12, brass) +
          box(39, -13, 13, 26, grip) +
          range(6, (i) => box(40, -10 + i * 4, 11, 1, silver)),
      )
    );
  }
  if (t === "liquid")
    return (
      box(-38, -21, 76, 55, "url(#glass)", 8) +
      box(-35, -4, 70, 35, v > 1.39 ? "#e8ac509c" : "#38acc08a", 7) +
      path("M-39 -21 Q0 -12 39 -21 M-33 -11V20", "#f2fffe", 2.7) +
      path("M-34 -4 Q0 4 34 -4", edge, 1) +
      range(6, (i) => box(17, 22 - 6 * i, i % 2 ? 7 : 13, 0.9, dark))
    );
  return "";
}
