import { occupied } from "./trainer-sockets.js";
import * as T from "./vendor/three.module.min.js";
import { trainerPorts, patchCurve } from "./trainer-art.js";

const black = "#18202b",
  red = "#c62819",
  metal = "#a6b6c0",
  cream = "#e7e3d9";
const rad = Math.PI / 180;

// Layout coordinates match the printed panel in plan view. Heights are measured
// from the tabletop so the sockets, lamp, controls and meter lenses cast shadows.
export function buildTrainer(state, pending, kit) {
  const { part, box, housing, flat, drum, grip, oval, screw, display } = kit;
  const ports = trainerPorts(state.trainer);
  const { reverse } = state.trainer;
  const highV = state.parts[5].p[0] === 30,
    highI = state.parts[2].type === "micro",
    power = !state.parts[0].off;
  const needles = new Map(),
    knobs = [],
    targets = [];
  function control(key, ...objects) {
    for (const o of objects) o.userData.pn = key;
  }
  function target(id, x, h, z, label) {
    targets.push({ id, label, point: new T.Vector3(x - 400, h, z - 300) });
  }
  part.position.set(-400, 0, -300);
  housing(400, 28, 298, 712, 49, 475, cream, 13);
  housing(400, 52, 298, 688, 5, 452, "#b0b6bf", 7);
  for (const x of [56, 744]) {
    housing(x, 32, 298, 32, 61, 483, cream, 8);
    for (const z of [96, 500]) drum(x, 3, z, 11, 6, black);
    for (let j = 0; j < 9; j++) box(x + (x < 400 ? -16 : 16), 29, 240 + j * 14, 1, 6, 9, black);
  }
  const label = (x, z, str, size = 11, fg = black, w = 95) =>
    display(x, 55, z, w, size * 1.4, str, "transparent", fg);
  label(400, 89, "PN JUNCTION DIODE", 18, red, 240);
  label(400, 105, "CHARACTERISTICS APPARATUS", 10, red, 166);
  for (const x of [93, 707]) for (const z of [94, 499]) screw(x, 55, z);
  function meter(x, id, high) {
    const start = part.children.length;
    const current = id === 2,
      max = current ? 10 : 3,
      divisions = current ? 50 : 60;
    housing(x, 64, 205, 215, 19, 173, black, 7);
    housing(x, 74, 205, 212, 5, 170, metal, 6);
    flat(x, 77, 181, 201, 119, (g) => {
      g.fillStyle = "#fffcf1";
      g.fillRect(-101, -60, 202, 120);
      g.fillStyle = black;
      g.textAlign = "center";
      g.font = "bold 16px sans-serif";
      g.fillText(current ? "mA / µA" : "V", 0, 30);
      g.translate(0, 58);
      for (let i = 0; i <= divisions; i++) {
        const a = ((i / divisions) * 96 - 48) * rad;
        g.save();
        g.rotate(a);
        g.fillRect(-0.5, -101, i % 5 ? 0.8 : 1.5, i % 10 ? (i % 5 ? 7 : 11) : 15);
        g.restore();
        if (i % 10 === 0) {
          g.font = "bold 10px sans-serif";
          for (const inner of [false, true]) {
            const r = inner ? 78 : 110;
            g.fillStyle = inner === high ? (inner ? red : black) : "#777b85";
            g.fillText(((inner ? 10 : 1) * i * max) / divisions, r * Math.sin(a), 4 - r * Math.cos(a));
          }
          g.fillStyle = black;
        }
      }
      g.strokeStyle = black;
      g.beginPath();
      g.arc(0, 0, 97, -138 * rad, -42 * rad);
      g.stroke();
    });
    const arm = new T.Group();
    arm.position.set(x, 80, 239);
    part.add(arm);
    const needle = box(0, 0, -48, 1.65, 1, 104, red);
    needle.castShadow = false;
    arm.add(needle);
    needles.set(id, arm);
    housing(x, 80, 263, 201, 10, 46, metal, 3);
    drum(x, 86, 261, 13, 5, black);
    box(x, 89, 261, 19, 1, 3, metal).rotation.y = -0.3;
    for (const s of [-1, 1]) screw(x + 80 * s, 85, 265);
    box(x, 86, 180, 203, 2, 121, "#d5efff", 0.12).castShadow = false;
    for (const s of [-1, 1]) {
      box(x + 102 * s, 82, 205, 3, 11, 164, metal);
      box(x, 82, 205 + 83 * s, 205, 11, 3, metal);
    }
    for (const item of part.children.slice(start)) item.position.z += 10;
    for (const dx of [-53, 53]) box(x + dx, 55, 305, 2, 1, 25, black);
    label(x, 320, current ? (high ? "µA" : "mA") : "V", 15);
  }
  meter(220, 5, highV);
  meter(580, 2, highI);
  for (const [x, color] of [[141.5, red], [299.5, black]]) {
    box(x, 57, 319, 86, 5, 36, color);
    box(x, 60, 319, 12, 1, 2, "#ffffff");
    if (color === red) box(x, 60, 319, 2, 1, 12, "#ffffff");
  }
  function lever(x, key, down, top, bottom) {
    label(x, 134, top, 11, down ? black : red, 60);
    label(x, 211, bottom, 11, down ? red : black, 60);
    const dir = down ? 1 : -1;
    const base = drum(x, 59, 177, 13, 8, metal);
    const seat = drum(x, 64, 177, 9, 5, black);
    const rod = drum(x, 74, 177 + dir * 7, 3.6, 25, metal);
    rod.rotation.x = dir * 0.61;
    control(key, base, seat, rod, oval(x, 84, 177 + dir * 14, 5.2, metal));
    target(key, x, 80, 177 + dir * 11, top + " / " + bottom);
  }
  lever(366, "volts", highV, "3 V", "30 V");
  lever(434, "amps", highI, "10 mA", "100 µA");
  label(400, 231, "OFF");
  const rocker = box(400, 65, 261, 29, 14, 41, power ? red : "#8e241a");
  rocker.rotation.x = power ? 0.2 : -0.2;
  control("power", housing(400, 58, 261, 37, 9, 50, black, 4), rocker);
  for (const s of [-1, 1]) {
    const mark = display(
      400,
      73 - s * (power ? 2 : -2),
      261 + s * 10,
      16,
      14,
      s > 0 ? "I" : "O",
      "transparent",
      "#fff",
    );
    mark.rotation.x += rocker.rotation.x;
    control("power", mark);
  }
  target("power", 400, 70, 261, "Trainer power");
  drum(427, 57, 261, 6, 6, black);
  oval(427, 60, 261, 4, new T.MeshBasicMaterial({ color: power ? "#55ffac" : "#606c7d" }));
  for (const [x, key, high] of [
    [142, "dialF", false],
    [658, "dialR", true],
  ]) {
    flat(x, 55, 442, 92, 92, (g) => {
      g.fillStyle = black;
      for (let i = 0; i <= 30; i++) {
        g.save();
        g.rotate((i * 9 - 135) * rad);
        g.fillRect(-0.8, -44, 1.6, i % 5 ? 4 : 8);
        g.restore();
      }
    });
    const stem = drum(x, 60, 442, 32, 9, metal);
    const handle = grip(x, 75, 442, 30, 26, black, 36);
    const cap = drum(x, 89, 442, 26, 4, "#303441");
    const index = box(x, 92, 442, 3, 2, 18, "#fff6da");
    knobs.push({ index, x, high });
    control(key, stem, handle, cap, index);
    target(key, x, 91, 442, high ? "30 V dial" : "3 V dial");
    label(x, 495, "SET VOLTS");
    label(x, 509, high ? "0–30 V DC" : "0–3 V DC", 11, high === reverse ? red : black);
  }
  for (const [i, x] of [224, 514].entries()) {
    for (const z of [378, 480]) box(x + 31, 55, z, 62, 1, 2, black);
    label(x + 31, 362, "+", 16);
    label(x + 31, 499, "−", 16);
    label(x + 31, 424, "DC", 12);
    label(x + 31, 440, "OUTPUT", 12);
    box(i ? 607 : 193, 55, 429, 2, 1, 103, black);
  }
  for (const rev of [false, true]) {
    const z = rev ? 480 : 378;
    label(400, z - 29, rev ? "REVERSE BIAS" : "FORWARD BIAS", 12, rev === reverse ? red : black, 150);
    label(379, z - 12, rev ? "K" : "A");
    label(421, z - 12, rev ? "A" : "K");
    flat(400, 55, z, 100, 30, (g) => {
      g.scale(rev ? -1 : 1, 1);
      g.strokeStyle = black;
      g.lineWidth = 2.6;
      g.beginPath();
      g.moveTo(-48, 0);
      g.lineTo(48, 0);
      g.moveTo(-11, -12);
      g.lineTo(11, 0);
      g.lineTo(-11, 12);
      g.closePath();
      g.moveTo(11, -13);
      g.lineTo(11, 13);
      g.stroke();
    });
  }
  const used = occupied(state);
  function socket(id, x, z, pos, name) {
    const color = pos ? red : black;
    const fitted = used.has(id);
    if (id === pending) drum(x, 56, z, 21, 3, "#ffc228");
    control(id, drum(x, 59, z, 16, 8, color), drum(x, 63, z, 11, 3, metal), drum(x, 65, z, 9, 2, "#06070c"));
    if (fitted) control(id, grip(x, 71, z, 10, 14, color), drum(x, 80, z, 8, 5, color));
    if (id !== "inactive") target(id, x, fitted ? 82 : 66, z, name);
  }
  for (const [id, port] of Object.entries(ports)) socket(id, ...port);
  for (const x of [224, 286, 514, 576])
    for (const z of [378, 480]) {
      if (Object.values(ports).some(([u, v]) => u === x && v === z)) continue;
      socket("inactive", x, z, z === 378);
    }
  socket("inactive", 354, reverse ? 378 : 480, reverse);
  socket("inactive", 446, reverse ? 378 : 480, !reverse);
  function turn(t) {
    for (const { index, x, high } of knobs) {
      const angle = (high ? t.reverseV * 9 - 135 : t.forwardV * 90 - 135) * rad;
      index.rotation.y = -angle;
      index.position.set(x + 17 * Math.sin(angle), 92, 442 - 17 * Math.cos(angle));
    }
  }
  turn(state.trainer);
  return { part, ports, targets, needles, turn };
}

// Sweep a real tube through the same Bézier route as the patch lead in plan.
// Each plug comes out vertically. Longer loops rise above neighbouring leads.
export function patchRoute(a, b, board, reverse) {
  const { x, y, X, Y, order, points, flip, negative } = patchCurve(a, b, board.ports, reverse);
  const [u, v, U, V] = points.split(" ").map(Number);
  const route = Array.from({ length: 25 }, (_, i) => {
    const t = (flip ? 24 - i : i) / 24,
      s = 1 - t;
    return {
      x: s ** 3 * x + 3 * s * s * t * u + 3 * s * t * t * U + t ** 3 * X,
      y: s ** 3 * y + 3 * s * s * t * v + 3 * s * t * t * V + t ** 3 * Y,
    };
  });
  return { route, negative, arch: 27 + Math.max(0, order) * 8 };
}
