import { gear } from "./equipment.js";
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const path = (d, fill = "none", stroke = "#344557", w = 2) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
const rect = (x, y, w, h, c, r = 4) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
const circle = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const label = (y, s, size = 12, c = "#283648") =>
  `<text x="0" y="${y}" text-anchor="middle" font-size="${size}" font-weight="700" fill="${c}">${s}</text>`;
const dark = "#29384b",
  metal = "#95a6b2",
  red = "#e35244",
  gold = "#f7b947",
  white = "#fff",
  glass = "#b8edfa",
  wood = "#c58347";
const base = rect(-31, 28, 62, 8, dark) + rect(-4, 0, 8, 30, metal);
const leads = path("M-50 0H50", "none", metal, 5);
const woodBase = rect(-51, 6, 102, 19, "#8b5029") + rect(-51, 4, 102, 15, "#d69857");
const coil =
  rect(-45, -12, 90, 24, dark) +
  repeat(20, (i) => rect(i * 4 - 40, -15, 3, 30, "#dc8744", 1) + rect(i * 4 - 40, -10, 3, 5, "#ffd18d", 1));
export function art(a, value = 0) {
  const { icon } = gear[a.type],
    v = a.p?.[0] || 0;
  switch (icon) {
    case "power":
      return (
        rect(-54, -34, 108, 72, dark, 8) +
        rect(-51, -33, 102, 64, "#546574", 7) +
        rect(-45, -26, 90, 32, "#192b38") +
        label(-4, a.type === "ray" ? "LIGHT" : v.toFixed(1) + " V", 18, "#82f1ca") +
        circle(25, 18, 10, dark) +
        path("M25 17l4 -6", "none", white) +
        rect(-34, 12, 14, 11, red, 2) +
        circle(-8, 17, 3, "#6af0ac")
      );
    case "A":
    case "V":
    case "G":
    case "M": {
      const ratio = Math.min(1, Math.max(-1, value / (icon === "G" ? 30 : v || 1)));
      return (
        rect(-53, -36, 106, 76, dark, 10) +
        rect(-49, -33, 98, 64, "#47586b", 8) +
        rect(-43, -28, 86, 53, "#fff9e8", 5) +
        path("M-35 -6Q0 -36 35 -6") +
        repeat(
          21,
          (i) =>
            `<g transform="translate(0,26) rotate(${(i - 10) * 4.6})">${rect(-0.65, -48, 1.3, i % 5 ? 4 : 8, dark, 0)}</g>`,
        ) +
        label(9, icon, 15) +
        `<g transform="translate(0,22) rotate(${icon === "G" ? ratio * 43 : ratio * 82 - 41})">${path("M0 0V-43", "none", red, 1.6)}</g>` +
        circle(0, 22, 4, dark)
      );
    }
    case "key":
    case "diode":
      return icon === "key"
        ? woodBase +
            rect(-39, -6, 21, 16, "#b88625") +
            rect(18, -6, 21, 16, gold) +
            path(v ? "M-28 -6L23 -30" : "M-28 -6H28", "none", "#b79550", 7) +
            circle(-28, -6, 6, dark) +
            rect(15, v ? -36 : -14, 17, 14, dark)
        : leads + rect(-21, -11, 42, 22, dark) + rect(10, -11, 5, 22, white);
    case "coil":
      return (
        woodBase +
        coil +
        rect(-48, -29, 96, 4, metal) +
        rect(a.type === "rheo" ? -46 + v * 0.8 : -6, -35, 13, 23, dark)
      );
    case "wire":
      return (
        woodBase +
        rect(-46, -14, 92, 22, "#efcd91") +
        repeat(17, (i) => rect(-40 + i * 5, -14, 1, i % 4 ? 5 : 9, dark)) +
        path("M-48 1H48", "none", "#ae5227", 3) +
        circle(-44, 1, 5, gold) +
        circle(44, 1, 5, gold)
      );
    case "resistor":
      return (
        leads +
        rect(-30, -12, 60, 24, "#deb782", 10) +
        ["#98412a", dark, red, "#b18e38"].map((c, i) => rect(-21 + i * 12, -12, 5, 24, c, 0)).join("")
      );
    case "scale":
      if (["bridge", "pot"].includes(a.type))
        return (
          woodBase +
          rect(-50, -13, 100, 21, "#eabe79") +
          repeat(21, (i) => rect(i * 5 - 50, -13, 1, i % 5 ? 6 : 11, dark)) +
          path("M-50 3H50", "none", dark) +
          path("M" + (v - 50) + " 2v-30", "none", red, 4) +
          circle(v - 50, -28, 6, dark)
        );
      return rect(-55, -9, 110, 22, "#eabe79") + repeat(21, (i) => rect(i * 5 - 50, -9, 1, i % 5 ? 6 : 11, dark));
    case "cell":
      return (
        rect(-35, -22, 70, 44, dark) +
        rect(12, -22, 23, 44, wood) +
        rect(35, -9, 6, 18, metal) +
        label(5, "+", 18, white)
      );
    case "box":
      return woodBase + rect(-48, -23, 96, 34, dark) + repeat(5, (i) => circle(i * 17 - 34, -7, 6, gold));
    case "bulb":
    case "led":
    case "ldr":
      return (
        rect(-12, 8, 24, 20, dark) +
        circle(0, -7, 24, icon === "led" ? (value ? red : "#8e3028") : value ? "#ffda66" : "#eedcb5") +
        path("M-7 12L-10 -7L0 -2L10 -7L7 12") +
        circle(-9, -17, 5, "#fff9")
      );
    case "cap":
      return leads + rect(-12, -26, 24, 52, "#3974a1") + rect(4, -26, 6, 52, glass);
    case "bell":
      return base + path("M-30 0 A30 30 0 0 1 30 0Z", gold) + circle(0, 6, 6, dark);
    case "transformer":
      return (
        rect(-39, -30, 78, 60, dark) +
        rect(-21, -13, 42, 26, white) +
        repeat(7, (i) => rect(-46, i * 7 - 24, 30, 5, wood) + rect(15, i * 7 - 24, 30, 5, red))
      );
    case "candle":
      return base + rect(-10, -9, 20, 40, "#efaf68") + path("M0 -10Q-17 -15 1 -36Q17 -13 0 -10", gold, "#ed8329");
    case "convex":
    case "concave":
    case "cm":
    case "vm":
    case "plane":
      return (
        base +
        path(
          {
            convex: "M0 -38Q32 -9 0 22Q-32 -9 0 -38",
            concave: "M-17 -38H17Q0 -9 17 22H-17Q0 -9 -17 -38",
            cm: "M0 -38Q30 -9 0 22",
            vm: "M0 -38Q-30 -9 0 22",
            plane: "M0 -38V22",
          }[icon],
          glass,
          "#407d98",
          4,
        )
      );
    case "prism":
      return path("M0 -35L-40 29H40Z", glass, "#5298ae") + path("M0 -35L-9 17L40 29", "none", white);
    case "slab":
    case "liquid":
      return rect(-35, -24, 70, 52, "#7bbccc") + rect(-31, -22, 62, 42, glass) + rect(-31, 0, 62, 20, "#68c2e7");
    case "laser":
      return rect(-37, -12, 55, 24, dark) + rect(16, -5, 37, 8, red);
    case "slit":
      return rect(-20, -32, 17, 64, dark) + rect(3, -32, 17, 64, dark);
    case "mag":
      return rect(-44, -13, 44, 26, red) + rect(0, -13, 44, 26, "#4378b2") + label(5, "N　　　 S", 13, white);
    case "compass":
    case "wheel":
    case "pro":
      return (
        circle(0, 0, 34, dark) +
        circle(0, 0, 29, "#fffaed") +
        '<g transform="rotate(' +
        value +
        ')">' +
        path("M0 -26L8 1H-8Z", red, red) +
        path("M0 26L8 1H-8Z", dark) +
        "</g>"
      );
    case "mass":
      return base + repeat(4, (i) => rect(-22, 14 - 12 * i, 44, 10, dark));
    case "balls":
      return path("M-20 20L0 -30L20 20") + circle(-20, 20, 10, wood) + circle(20, 20, 10, wood);
    case "gauge":
      return (
        path("M-28 -10Q-28 37 4 14V0", "none", dark, 9) +
        rect(-42, -16, 80, 12, metal) +
        rect(9, -20, 30, 20, wood)
      );
    case "scope":
      return base + rect(-12, -34, 24, 45, dark) + rect(-17, -37, 34, 8, metal);
    case "stand":
    case "needle":
      return (
        base +
        rect(-2, -37, 4, 60, dark) +
        (icon === "stand" ? rect(-20, -20, 40, 5, metal) : circle(0, -33, 5, red))
      );
    default:
      return (
        base +
        rect(-36, -33, 72, 51, metal) +
        rect(-33, -30, 66, 45, "#f8fbfd") +
        (icon === "grid" ? repeat(6, (i) => rect(-33, i * 7 - 29, 66, 1, metal)) : "")
      );
  }
}
