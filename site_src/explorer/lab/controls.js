import { gear } from "./equipment.js";

export const isSupply = (a) => a.type === "dc" || a.type === "ac";
export const decades = [10000, 1000, 100, 10, 1];
export const digit = (v, place) => Math.floor((v + 1e-8) / place) % 10;
export function setValue(a, v) {
  const [, , min, max, step] = gear[a.type].settings[0];
  a.p[0] = Math.max(min, Math.min(max, +(Math.round(v / step) * step).toFixed(6)));
}
export function press(a, control, reverse = false) {
  if (control === "power" && isSupply(a)) {
    a.off = !a.off;
    return;
  }
  const step = reverse ? -1 : 1;
  if (control.startsWith("decade-")) {
    const place = +control.slice(7),
      v = a.p[0],
      n = digit(v, place);
    // Each selector turns independently, with no carry between decades.
    const next = (n + step + 10) % 10;
    setValue(a, (v >= 100000 ? 0 : v) + (next - n) * place);
  } else {
    const n = gear[a.type].settings[0][3] + 1;
    a.p[0] = (a.p[0] + step + n) % n;
  }
}
export const isButton = (control) =>
  ["toggle", "cycle", "power"].includes(control) || control?.startsWith("decade-");
// Displacement in local, unrotated bench units, common to both renderers.
export function adjust(a, control, start, dx, dy, fine) {
  const [, , min, max] = gear[a.type].settings[0];
  const travel = { rheo: 80, vernier: 67, scale: 96, sono: 80, scope: 56 }[a.type] || 100;
  const delta = control === "knob" ? (-dy * (max - min)) / 150 : (dx * (max - min)) / travel;
  setValue(a, start + delta * (fine ? 0.1 : 1));
}

export function brightness(a, data) {
  const power =
    a.type === "lamp"
      ? a.p[0] / 65
      : a.type === "led"
        ? Math.max(0, data["I (A)"] || 0) / 0.018
        : (data["Power (W)"] || 0) / 2;
  return power < 0.00001 ? 0 : Math.min(1, Math.pow(power, 0.44));
}
const code = [
  "#1c2731",
  "#884329",
  "#c73d31",
  "#ee8224",
  "#fad24d",
  "#278049",
  "#3168ab",
  "#86429f",
  "#828691",
  "#fbf8e7",
];
// Standard four-band code, rounded to two significant figures.
export function bands(ohms) {
  let power = Math.floor(Math.log10(ohms)) - 1;
  let n = Math.round(ohms / 10 ** power);
  if (n >= 100) {
    n = 10;
    power++;
  }
  return [
    code[Math.floor(n / 10)],
    code[n % 10],
    power === -1 ? "#c99b44" : power === -2 ? "#a9b4b9" : power === -3 ? "#df7891" : code[power],
    "#c99b44",
  ];
}
