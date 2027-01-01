import { gear } from "./equipment.js";

export const isSupply = (a) => a.type === "dc" || a.type === "ac";
export const decades = [10000, 1000, 100, 10, 1];
const shuntDecades = [100, 10, 1, .1, .01, .001];
export const placesFor = type => type==="shunt" ? shuntDecades : decades;
export const knobX = (type,i) => type==="shunt" ? (i-2.5)*16 : (i-2)*20;
export const placeLabel = p => p>=1000 ? p/1000+"k" : String(p).replace(/^0\./,".");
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

// Map a board point into the plane of an instrument, including after rotation.
export function localControl(a, x, y) {
  const angle = (a.rotation * Math.PI) / 180,
    c = Math.cos(angle),
    s = Math.sin(angle);
  return { x: (x - a.x) * c + (y - a.y) * s, y: (y - a.y) * c - (x - a.x) * s };
}
export function startTurn(a, control, x, y, space = false) {
  const decade = control?.startsWith("decade-");
  if (!decade && !(control === "knob" && isSupply(a))) return null;
  const place = decade ? +control.slice(7) : 0;
  const cx = decade ? knobX(a.type,placesFor(a.type).indexOf(place)) : space ? 25 : 26;
  const cy = decade ? (space ? 2 : 0) : space ? 14 : 16;
  const p = localControl(a, x, y),
    dx = p.x - cx,
    dy = p.y - cy;
  return {
    cx,
    cy,
    place,
    start: a.p[0],
    angle: Math.atan2(dy, dx),
    degrees: 0,
    vertical: Math.hypot(dx, dy) < (decade ? 3 : 5),
  };
}
export function turnKnob(a, turn, x, y, dy, fine) {
  const { cx, cy, start, place } = turn;
  if (turn.vertical) turn.degrees = -dy * (place ? 3 : 1.8);
  else {
    const p = localControl(a, x, y),
      u = p.x - cx,
      v = p.y - cy;
    if (Math.hypot(u, v) < 2) return;
    const angle = Math.atan2(v, u),
      delta = angle - turn.angle;
    turn.degrees += (Math.atan2(Math.sin(delta), Math.cos(delta)) * 180) / Math.PI;
    turn.angle = angle;
  }
  const degrees = turn.degrees * (fine ? 0.1 : 1);
  if (place) {
    const old = digit(start, place);
    const d = Math.max(0, Math.min(9, old + Math.round(degrees / 30)));
    setValue(a, (start >= 100000 ? 0 : start) + (d - old) * place);
  } else setValue(a, start + degrees / 9);
}
// A loose probe can be brought to the wire by its tip. Keep the handle
// outside the scale and slide it along the local axis, even on a turned board.
export function touchBridge(a, parts) {
  if (a.type !== "jockey") return;
  const r = ((a.rotation + 40) * Math.PI) / 180;
  const x = a.x - 37 * Math.sin(r),
    y = a.y + 37 * Math.cos(r);
  for (const b of parts) {
    if (b.type !== "bridge" && b.type !== "pot") continue;
    const p = localControl(b, x, y);
    if (Math.abs(p.x) > 54 || Math.abs(p.y - 6) > 13) continue;
    const angle = (b.rotation * Math.PI) / 180;
    const tx = Math.min(49.9, Math.max(-49.9, p.x));
    const ax = a.x + Math.cos(angle) * (tx - p.x) - Math.sin(angle) * (6 - p.y);
    const ay = a.y + Math.sin(angle) * (tx - p.x) + Math.cos(angle) * (6 - p.y);
    if (ax < 65 || ax > 735 || ay < 64 || ay > 535) continue;
    setValue(b, p.x + 50);
    a.x = ax;
    a.y = ay;
    return b;
  }
}
