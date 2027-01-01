// The generator and the browser must use the same features. No lesson IDs,
// component IDs, screen coordinates, simulator warnings or answer keys.
import { gear, isAmmeter } from "./equipment.js";
import { nodes } from "./circuit.js";

export const families = [0, 1, 2, 3, 4, 5, 6, 7, 16, 17, 18, 19, 20, 21, 24, 25, 30, 31, 33, 36, 37, 39];
export const familyOf = (id) => ({ 38: 0, 40: 1, 41: 4, 22: 20, 45: 33 })[id] ?? id;
const types =
  "dc ac cell battery key amp volt rheo wire r gal box bridge shunt em coil multi fuse switch bulb pot diode led ldr transformer tg".split(
    " ",
  );
const type = (a) => (isAmmeter(a.type) ? "amp" : a.type);
const oriented = new Set("dc cell battery amp volt gal bridge pot multi diode led transformer".split(" "));
const counts = (list) => types.map((t) => Math.min(3, list.filter((k) => k === t).length));

export function features(state) {
  const devices = state.parts.filter((a) => gear[a.type].ports.length);
  const byId = new Map(devices.map((a) => [a.id, type(a)]));
  const kind = (p) => byId.get(parseInt(p));
  const net = nodes(state),
    pins = Object.keys(net);
  const degree = Object.fromEntries(pins.map((p) => [p, 0]));
  for (const w of state.wires) for (const p of w) degree[p]++;
  const groups = new Map();
  for (const p of pins) {
    if (!groups.has(net[p])) groups.set(net[p], []);
    groups.get(net[p]).push(p);
  }
  const junctions = [...groups.values()];
  const shared = (a, b) =>
    junctions.filter((g) => g.some((p) => kind(p) === a) && g.some((p) => kind(p) === b)).length;
  const circuit = [
    ...counts([...byId.values()]),
    ...[1, 2, 3, 4].map((n) => junctions.filter((g) => Math.min(4, g.length) === n).length / 4),
    junctions.filter((g) => g.filter((p) => kind(p) === "r").length >= 2).length,
    shared("r", "bridge"),
    shared("r", "gal"),
    shared("amp", "r"),
    shared("volt", "r"),
    shared("volt", "wire"),
    shared("volt", "diode"),
    shared("gal", "box"),
  ];
  function end(p) {
    const k = kind(p),
      group = groups.get(net[p]);
    const peers = group.filter((q) => q !== p);
    return [
      ...counts([k]),
      ...[..."abcd"].map((c) => +(oriented.has(k) && p.endsWith(c))),
      Math.min(4, degree[p]),
      Math.min(6, group.length),
      ...counts(peers.map(kind)),
    ];
  }
  const leads = state.wires.map(([p, q]) => {
    const [a, b] = [end(p), end(q)].sort((x, y) => x.join("").localeCompare(y.join("")));
    return [...circuit, +(parseInt(p) === parseInt(q)), ...a, ...b];
  });
  return { circuit, leads };
}
