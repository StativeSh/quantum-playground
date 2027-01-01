import { range, ink, dark, brass, silver, box, disc, path, action, text, wood, stand, screw } from "./drawing.js";
const grip = "url(#bakelite)",
  steel = "url(#blade)",
  brown = "url(#walnut)",
  inkRed = "#b43726";
const graduations = (left, top, n, w, step, max) =>
  range(n + 1, (i) => {
    const x = left + (i * w) / n;
    return (
      box(x - 0.27, top, 0.54, i % 5 ? 4 : 7, ink, 0) +
      (i % step ? "" : text(x, top + 13, Math.round((i * max) / n), 5.3))
    );
  });
function vernier(v) {
  const x = -39 + (v * 67) / 150;
  return (
    path("M-48 -8V-23L-39 -34V-9H-34V8H-41V32L-48 24Z", ink, 1, silver) +
    box(-45, -9, 101, 16, steel, 1) +
    graduations(-39, -8, 75, 89, 15, 200) +
    action(
      "slide",
      `<g transform="translate(${x} 0)">` +
        path("M0 -34L8 -24V-11H17V9H7V24L0 32V8H-1V-9H0Z", ink, 1, silver) +
        box(0, 3, 18, 8, "#eaf1ed", 0) +
        range(11, (i) => box(i * 1.65, 3, 0.48, i % 5 ? 3 : 5, ink, 0)) +
        box(9, -16, 7, 6, brass, 1) +
        screw(12, -3) +
        "</g>",
    )
  );
}
function micrometer(v) {
  const x = 9 + 4 * v;
  return (
    path("M-48 -8Q-48 27 -23 27Q0 27 0 -5", dark, 12) +
    path("M-49 1Q-46 22 -26 23", "#677887", 1) +
    box(-53, -16, 16, 12, steel, 1) +
    box(-37 + v * 6, -13, 48 - v * 6, 7, steel, 1) +
    box(-5, -18, 48, 17, "#e6dbc2", 1) +
    path("M-5 -10H40", ink, 0.7) +
    range(11, (i) => box(7 + 2 * i, i % 2 ? -10 : -15, 0.5, 5, ink, 0)) +
    action(
      "knob",
      path(`M${x} -18l8 -6h14v28h-14l-8 -6Z`, ink, 1, steel) +
        box(x + 20, -17, 8, 14, brass, 1) +
        range(5, (i) => box(x + 8 + i * 2.35, -22, 1, 24, "#526574", 0)) +
        range(7, (i) => box(x + 1, -17 + 2.3 * i, i % 3 ? 3 : 6, 0.6, ink, 0)) +
        text(x + 5, -12, Math.round(v * 100) % 50, 4.4),
    )
  );
}
function scale(a, data) {
  const t = a.type,
    v = data["Contact (cm)"] ?? data["Length (cm)"] ?? a.p[0];
  if (t === "scale" || t === "paperScale") {
    const end = t === "scale" ? (v > 100 ? 200 : 100) : v;
    const x = -48 + Math.min(1, v / end) * 96;
    return (
      box(-56, -11, 112, 26, t === "scale" ? brown : "#e0d2ac") +
      box(-55, -13, 110, 23, t === "scale" ? "#f4d695" : "#fffbe7", 2) +
      graduations(-48, -13, t === "scale" ? 100 : a.p[1], 96, t === "scale" ? 20 : 10, end) +
      text(0, 8, "cm", 6) +
      (t === "scale"
        ? action(
            "slide",
            box(x - 5, -22, 10, 36, "#4c8ea73b", 1) +
              path(`M${x} -17v30`, inkRed, 1) +
              box(x - 6, -23, 12, 6, brass, 1),
          )
        : "")
    );
  }
  if (t === "flex")
    return (
      path("M-47 -14Q0 6 47 -14", "#9c652e", 8) +
      range(17, (i) => box(-40 + i * 5, -9 - 8 * ((i - 8) / 8) ** 2, 1, 4, dark, 0)) +
      path("M0 -3V21", ink, 1.6) +
      box(-12, 20, 24, 14, brass) +
      box(-50, -11, 8, 30, grip) +
      box(42, -11, 8, 30, grip)
    );
  const x = Math.max(-50, Math.min(50, v - 50));
  const strips=t==="bridge"?box(-88,-43,176,88,"#653b22",6)+box(-88,-45,176,86,brown,6)+
    path("M-50 24H-76V-27H-51M-31 -27H31M51 -27H76V24H50","url(#copper)",10)+
    [-76,-58,-25,25,58,76].map(n=>disc(n,-27,4.5,brass)+screw(n,-27)).join("")+
    text(-41,-25,"X",7,"white")+text(41,-25,"R",7,"white")+text(0,-36,"METRE BRIDGE",6,"white"):"";
  return (
    (strips || wood) +
    box(-56, -18, 112, 30, brown) +
    box(-54, -16, 108, 17, "#fff0c6", 1) +
    graduations(-50, -16, 100, 100, 20, 100) +
    disc(-50, 6, 4, brass) +
    disc(50, 6, 4, brass) +
    path("M-50 6H50", "#873c1b", 1.8) +
    action(
      "slide",
      box(-53, -32, 106, 38, "transparent") +
        box(x - 1.8, -28, 3.6, 33, silver) +
        box(x - 7, -37, 14, 18, grip) +
        path(`M${x - 3} -19h6l-3 23Z`, inkRed, 0.9, "#f5d792"),
    ) +
    text(0, 18, +v.toFixed(1) + " cm", 7)
  );
}
function motorWheel(t) {
  const cast = t === "pulley";
  return (
    (cast ? path("M-31 33V-3A31 31 0 0 1 31 -3V33", "#815125", 2.6) : box(-45, 28, 90, 6, brown)) +
    disc(0, 0, 31, dark) +
    disc(0, 0, 27, cast ? brass : steel) +
    disc(0, 0, 22, grip) +
    range(6, (i) => `<g transform="rotate(${i * 60})">${box(-2, -25, 4, 25, cast ? brass : silver, 0)}</g>`) +
    disc(0, 0, 9, dark) +
    disc(0, 0, 6, silver) +
    screw(0, 0)
  );
}
function grid(t) {
  const dots =
    t === "data"
      ? range(5, (i) => disc(i * 13 - 32, 18 - 9 * i, 2.5, inkRed)) + path("M-38 23L32 -26", "#2d7092", 1.6)
      : "";
  return (
    box(-44, -32, 88, 66, "#f9faf3", 1) +
    range(17, (i) => box(-40 + i * 5, -30, i % 4 ? 0.34 : 0.7, 60, "#81b1ba", 0)) +
    range(13, (i) => box(-40, -30 + i * 5, 80, i % 4 ? 0.34 : 0.7, "#81b1ba", 0)) +
    dots
  );
}
export function toolsArt(a, data) {
  const {
    type: t,
    p: [v],
  } = a;
  switch (t) {
    case "gauge":
      return micrometer(data["Diameter (mm)"] ?? v);
    case "vernier":
      return vernier(data["Opening (mm)"] ?? v);
    case "spher":
      return (
        range(3, (i) => path(`M${(i - 1) * 30} 0v${i === 1 ? 32 : 23}`, dark, 4)) +
        path("M-36 0L0 11L36 0L0 -11Z", ink, 1, brass) +
        box(-4, -28, 8, 58, silver, 1) +
        box(-29, -30, 58, 15, grip) +
        range(23, (i) => box(-26 + 2.34 * i, -30, 0.7, i % 5 ? 4 : 8, "#ffebc2")) +
        box(-6, -38, 12, 10, brass) +
        path("M-18 0V-28", ink, 2)
      );
    case "scale":
    case "paperScale":
    case "bridge":
    case "pot":
    case "flex":
      return scale(a, data);
    case "jockey":
      return (
        `<g transform="rotate(40)">` +
        path("M0 12V33L-2 37L2 37Z", "#85613c", 2, silver) +
        box(-6, -8, 12, 24, brass) +
        box(-10, -36, 20, 31, grip, 5) +
        range(5, (i) => box(-9, -29 + 4 * i, 18, 1, "#567282")) +
        screw(0, 3) +
        "</g>"
      );
    case "pulley":
    case "roller":
      return motorWheel(t);
    case "board":
      return (
        box(-51, -36, 102, 75, "#895527") +
        box(-50, -36, 100, 72, brown) +
        box(-43, -31, 86, 61, "#fbf7e9", 1) +
        range(4, (i) => disc(i % 2 ? 39 : -39, i < 2 ? -27 : 26, 2.5, brass)) +
        box(-14, -36, 28, 7, grip, 1)
      );
    case "pins":
      return range(
        4,
        (i) =>
          `<g transform="translate(${i * 18 - 27} 0) rotate(${i * 7 - 10})">` +
          path("M0 -25V27", ink, 1.5) +
          path("M.7 -18V29", "#fbfcf3", 0.7) +
          disc(0, -25, 5, i % 2 ? "#007970" : inkRed) +
          disc(-1.5, -27, 1.4, "#fff7dc") +
          "</g>",
      );
    case "paper":
      return (
        path("M-34 22L-22 -24L12 -21L34 19L2 26L-17 -14L-27 24Z", "#a19e8c", 1.4, "#fffdef") +
        path("M-17 -14L12 -21", "#bca77b", 1)
      );
    case "supports":
      return range(
        2,
        (i) =>
          `<g transform="translate(${i * 52 - 26} 0)">${path("M-19 24L0 -20L18 24Z", "#734424", 1, brown)}${box(-23, 19, 46, 9, grip)}${box(-6, -20, 12, 4, brass)}</g>`,
      );
    case "stand":
    case "tubesHolder":
      return (
        stand +
        box(-9, -24, 45, 5, silver) +
        box(-7, -28, 14, 15, grip) +
        screw(0, -20) +
        box(27, -26, 10, 9, brass) +
        box(-4, -39, 8, 12, silver)
      );
    case "holder":
      return (
        stand +
        disc(0, -11, 27, grip) +
        disc(0, -11, 23, "#cfd7cb") +
        disc(0, -11, 20, ink) +
        box(-5, -42, 10, 7, brass) +
        screw(0, -31)
      );
    case "clamp":
      return (
        path("M27 -31H2Q-30 -30 -30 -8V5Q-30 16 -18 16H29", ink, 11) +
        path("M22 -10V36M10 34H34", silver, 4) +
        box(10, -13, 24, 7, brass)
      );
    case "sand":
      return (
        box(-20, -21, 40, 54, "url(#glass)", 6) +
        box(-23, -30, 46, 12, grip) +
        box(-18, 3, 36, 28, "#ba976e", 6) +
        range(27, (i) => disc(((i * 11) % 31) - 15, ((i * 7) % 22) + 6, 1, i % 3 ? "#66402d" : "#ecbf92"))
      );
    case "graph":
    case "data":
      return grid(t);
    case "sample":
      return v
        ? path("M-34 -18L20 -28L41 20L-28 27Z", ink, 1.4, steel)
        : range(
            7,
            (i) =>
              `<ellipse cx="${i * 4 - 12}" cy="0" rx="20" ry="29" fill="none" stroke="#af592c" stroke-width="2.4"/>`,
          ) + path("M32 0L52 14", "#af592c", 2.4);
    case "surface":
      return path("M-46 10 Q0 -35 46 10L39 19H-39Z", "#497382", 1.3, "url(#optic)") + box(-48, 19, 96, 8, grip);
    case "weigh":
      return (
        box(-46, -12, 92, 48, grip, 8) +
        box(-41, -16, 82, 46, steel, 6) +
        box(-32, -28, 64, 12, dark) +
        box(-37, -31, 74, 8, steel) +
        box(-31, -7, 50, 22, "#d6eac4") +
        text(-6, 8, (data["Display (g)"] ?? v).toFixed(2) + " g", 10) +
        disc(29, 3, 6, inkRed) +
        text(29, 5, "T", 6, "#fff")
      );
    case "pivot":
      return (
        path("M-18 33L0 -10L18 33Z", ink, 1, brass) +
        box(-53, -14, 106, 8, brown) +
        box(-41, -30, 15, 16, grip) +
        box(27, -30, 15, 16, grip)
      );
    case "caliperBody":
      if (v === 1) return disc(0, 0, 30, silver) + disc(-10, -15, 8, "#fff8");
      if (v === 2) return box(-23, -32, 46, 64, silver, 5) + box(-21, -33, 42, 5, steel);
      break;
  }
  return "";
}
