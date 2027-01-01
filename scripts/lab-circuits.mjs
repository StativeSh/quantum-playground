// Generate reproducible circuit corruptions from the lab's actual templates.
import { lessons, layout } from "../site_src/explorer/lab/lessons.js";
import { gear } from "../site_src/explorer/lab/equipment.js";
import { connections } from "../site_src/explorer/lab/connections.js";
import { families, features } from "../site_src/explorer/lab/circuit-features.js";

let seed = 76213;
const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
const pick = (list) => list[Math.floor(rand() * list.length)];
function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
function variant(l) {
  const s = layout(l);
  const pins = s.parts.flatMap((a) => gear[a.type].ports.map((_, i) => a.id + "abcd"[i]));
  const flip = new Set(
    s.parts
      .filter(
        (a) =>
          ["r", "wire", "box", "switch", "key", "bulb", "rheo", "diode", "led", "shunt"].includes(a.type) &&
          rand() < 0.5,
      )
      .map((a) => a.id),
  );
  const invert = (p) => p.slice(0, -1) + (p.endsWith("a") ? "b" : "a");
  const nets = l.kind === "pair" && rand() < 0.5 ? "0a1a 1b2a3a4a 2b3b0b4b" : l.nets;
  s.wires = nets.split(" ").flatMap((net) => {
    const g = shuffle(net.match(/\d+[a-d]/g).map((p) => (flip.has(parseInt(p)) ? invert(p) : p)));
    return g.slice(1).map((p, i) => [p, pick(g.slice(0, i + 1))]);
  });
  const meters = s.parts.filter((a) => ["amp", "milli", "volt", "gal", "multi"].includes(a.type));
  if (meters.length && rand() < 0.2) {
    const id = pick(meters).id;
    s.wires = s.wires.map((w) => w.map((p) => (parseInt(p) === id ? invert(p) : p)));
  }
  const edits = pick([0, 1, 1, 1, 2, 2, 3]);
  for (let i = 0; i < edits; i++) {
    const op = rand();
    if (op < 0.62 && s.wires.length > 1) s.wires.splice(Math.floor(rand() * s.wires.length), 1);
    if (op > 0.24) {
      const a = pick(pins),
        b = pick(pins);
      if (a !== b && !s.wires.some((w) => w.includes(a) && w.includes(b))) s.wires.push([a, b]);
    }
  }
  shuffle(s.wires);
  return s;
}
const seen = new Set();
for (const id of families) {
  const lesson = lessons[id];
  // The lighting board has many equivalent permutations of its switches.
  for (let i = 0; i < (id === 19 ? 70 : 750); i++) {
    const state = variant(lesson);
    const key =
      id +
      "|" +
      state.wires
        .map((w) => w.sort().join("-"))
        .sort()
        .join(",");
    if (seen.has(key)) continue;
    seen.add(key);
    const plan = connections(state, lesson);
    const { circuit, leads } = features(state);
    const labels = state.wires.map((w) => +plan.wrong.includes(w));
    console.log(JSON.stringify([families.indexOf(id), circuit, leads, labels]));
  }
}
