import { socketNames as sockets } from "./trainer-sockets.js";
import { gear, isAmmeter, currentFactor } from "./equipment.js";
import { nodes } from "./circuit.js";
import { pinName } from "./connections.js";

const source = (a) => ["dc", "ac", "battery", "cell"].includes(a.type);
const ammeter = (a) => isAmmeter(a.type) || (a.type === "multi" && [2, 6].includes(a.p[0]));
const voltmeter = (a) => a.type === "volt" || (a.type === "multi" && a.p[0] <= 1);
const closed = (a) => ["key", "tap", "switch"].includes(a.type) && !a.p[0];
const load = (a) =>
  ["wire", "r", "bulb", "box", "rheo", "bell", "ldr", "coil", "em", "diode", "led"].includes(a.type);

// Retain the physical edges, including parallel connections. The solver's
// merged node IDs alone cannot say which lead to unplug to break a short.
function trace(state, through, start, end) {
  const links = new Map();
  function link(a, b, edge) {
    for (const [u, v] of [
      [a, b],
      [b, a],
    ]) {
      if (!links.has(u)) links.set(u, []);
      links.get(u).push([v, edge]);
    }
  }
  for (const wire of state.wires) link(...wire, wire);
  for (const part of state.parts) if (through(part)) link(part.id + "a", part.id + "b", part);
  const queue = [[start, []]],
    seen = new Set([start]);
  for (const [u, path] of queue) {
    if (u === end) return path;
    for (const [v, edge] of links.get(u) || []) {
      if (seen.has(v)) continue;
      seen.add(v);
      queue.push([v, [...path, edge]]);
    }
  }
}

export function wiringFault(state, result, plan) {
  const { parts, wires, trainer } = state;
  if (!wires.length) return;
  const external = trainer ? wires.slice(2) : wires;
  const wrong = plan?.wrong.filter((w) => external.includes(w)) || [];
  const label = (pin) => (trainer ? sockets[pin] : pinName(pin, parts));
  const pair = (w) => w.map(label).join(" ↔ ");
  const name = (a) => gear[a.type].name + " " + (a.id + 1);
  const net = nodes(state);
  const sources = parts.filter(source);
  const meters = parts.filter(
    (a) =>
      ammeter(a) || voltmeter(a) || (a.type === "gal" && plan?.groups && !parts.some((p) => p.type === "bridge")),
  );
  const leads = (pins) => external.filter((w) => w.some((pin) => pins.includes(pin)));
  function disconnect(kind, title, reason, fix, path) {
    const choices = external.filter((w) => path.includes(w));
    const remove = choices.find((w) => wrong.includes(w)) || choices.at(-1);
    if (!remove) return;
    return { kind, title, reason, fix, detail: pair(remove), remove, wires: [remove], pins: remove };
  }

  // Check even with the supply switched off. A trainer's I− socket is
  // downstream of its internal protection resistor, unlike a bare meter.
  for (const supply of sources) {
    const path = trace(
      state,
      (a) => closed(a) || a.type === "fuse" || ammeter(a),
      trainer ? "1b" : supply.id + "a",
      supply.id + "b",
    );
    if (!path) continue;
    const meter = path.find(ammeter);
    const why = meter
      ? name(meter) + " has very low resistance. Across the supply it can draw enough current to damage the meter."
      : "The supply terminals are joined without a load. Current can rise sharply and overheat the leads.";
    return disconnect(
      "short",
      "Short circuit",
      why,
      meter
        ? "Disconnect power. Put the current meter in series with the load."
        : "Disconnect power and remove the highlighted lead. Route current through a load.",
      path,
    );
  }

  for (const part of parts.filter(load)) {
    if (net[part.id + "a"] !== net[part.id + "b"]) continue;
    const path = trace(state, () => false, part.id + "a", part.id + "b");
    if (plan && !path.some((w) => wrong.includes(w))) continue;
    return disconnect(
      "bypass",
      "Load bypassed",
      "A wire path joins both ends of " +
        name(part) +
        ". With no voltage across it, the load cannot draw current.",
      "Disconnect power and remove the shortcut. Keep the two ends on separate junctions.",
      path,
    );
  }

  // Compare both terminals with the chosen reference groups. This catches
  // reversed leads even with the key open, when the measured current is zero.
  const group = (pin) => plan?.groups?.find((g) => g.includes(pin));
  for (const meter of meters) {
    const current = ammeter(meter) || meter.type === "gal";
    const [plus, minus] = trainer && current ? ["2a", "3b"] : [meter.id + "a", meter.id + "b"];
    const pins = [plus, minus],
      attached = leads(pins);
    // An open probe can float slightly below zero in the nodal solver.
    // Check polarity and placement only once both meter terminals are wired.
    if (!pins.every(pin => attached.some(w => w.includes(pin)))) continue;
    const dc = meter.type !== "multi" || [0, 6].includes(meter.p[0]);
    const opposite = (pin, other) => {
      const ends = leads([pin]).map((w) => w.find((p) => p !== pin));
      return ends.length && ends.every((p) => group(other)?.includes(p));
    };
    const swapped = dc && !sources.some((s) => s.type === "ac") && opposite(plus, minus) && opposite(minus, plus);
    const val = result.out[meter.id]?.[current ? "I (A)" : "V (V)"];
    const reversed = dc && val * currentFactor(meter.type) < -1e-7;
    if (swapped || (!wrong.length && reversed)) {
      const instrument = trainer ? (current ? "Current meter" : "Voltmeter") : name(meter);
      return {
        kind: "polarity",
        title: "Reversed polarity",
        detail: instrument + " · + ↔ −",
        reason: current
          ? "Current should enter the + terminal. These leads reverse the sign of the reading."
          : "The + probe should go to the higher potential. Swapping the probes reverses the sign.",
        fix: current
          ? "Switch off and swap the current meter leads. Keep it in series."
          : "Switch off and swap the voltage probes. Keep them across the load.",
        wires: attached,
        pins,
        swap: pins,
      };
    }

    if (net[plus] === net[minus] && (wrong.length || !plan)) {
      const path = trace(state, () => false, plus, minus);
      return disconnect(
        "bypass",
        "Meter bypassed",
        "Both terminals of " + name(meter) + " share one junction. The meter cannot measure a difference there.",
        current
          ? "Break the bypass and insert the ammeter in series."
          : "Place one probe on each side of the component.",
        path,
      );
    }
    if (trainer) continue;
    if (ammeter(meter)) {
      const parallel = parts.find(
        (a) =>
          load(a) &&
          [net[a.id + "a"], net[a.id + "b"]].every((n) => n === net[plus] || n === net[minus]) &&
          net[a.id + "a"] !== net[a.id + "b"],
      );
      if (parallel) {
        const path = trace(state, (a) => a === meter, parallel.id + "a", parallel.id + "b");
        return disconnect(
          "parallel",
          "Ammeter across load",
          name(meter) + " gives current a low-resistance shortcut around " + name(parallel) + ".",
          "Switch off. Break the load branch and insert the meter in series.",
          path,
        );
      }
    }
    if (!current && sources.length === 1 && (wrong.length || !plan) && Math.abs(val) > 1e-6) {
      const conducts = (a) => closed(a) || ammeter(a) || load(a) || a.type === "fuse";
      const [s] = sources;
      const path = trace(state, (a) => conducts(a) || a === meter, s.id + "a", s.id + "b");
      if (path?.includes(meter) && path.some(load) && !trace(state, conducts, s.id + "a", s.id + "b")) {
        return disconnect(
          "series",
          "Voltmeter in series",
          name(meter) + " has high resistance and limits current through " + name(path.find(load)) + ".",
          "Reconnect the load in a closed loop. Put the voltage probes across it.",
          path.filter((w) => attached.includes(w)),
        );
      }
    }
  }

  if (trainer && plan?.blocked) {
    return disconnect(
      "wrong",
      "Leave room for the voltmeter",
      "The diode and current meter each take one plug per socket. This lead leaves no jack for the voltage probe.",
      "Unplug this lead. Use the two jacks on the same voltmeter adapter to connect the diode and current meter.",
      [plan.blocked],
    );
  }
  const bad = wrong[0];
  if (bad) {
    // Choose an expected neighbour, never infer it from a node that the
    // incorrect wire itself may already have merged.
    const pin = bad.find((p) => group(p)?.some((q) => q !== p && (!trainer || sockets[q]) && net[p] !== net[q]));
    const target = pin && group(pin)?.find((q) => q !== pin && (!trainer || sockets[q]) && net[pin] !== net[q]);
    const bridge = parts.find((a) => a.type === "bridge" && bad.some((p) => parseInt(p) === a.id));
    const diode = trainer && bad.some((p) => p === "4a" || p === "4b");
    const reason = diode
      ? trainer.reverse
        ? "Reverse bias puts the cathode K at higher potential than the anode A."
        : "Forward bias puts the anode A at higher potential than the cathode K."
      : bridge
        ? "L and R span the bridge wire. The galvanometer compares the jockey J with the junction between the two gaps."
        : "This lead joins two junctions that must stay separate for this experiment. It changes the path of the current.";
    return disconnect(
      "wrong",
      "Incorrect connection",
      reason,
      trainer
        ? "Unplug this lead and use the patch list to reconnect through free sockets."
        : target
          ? "Unplug this lead, then connect " + pair([pin, target]) + "."
          : "Remove this extra lead and follow the marked terminals.",
      [bad],
    );
  }

  if (!plan && sources.length === 1 && result.warnings.some((w) => w.startsWith("Open circuit"))) {
    const dangling = parts.flatMap((a) => {
      if (gear[a.type].ports.length !== 2) return [];
      const pins = [a.id + "a", a.id + "b"];
      return leads(pins).length ? pins.filter((p) => !leads([p]).length) : [];
    });
    if (dangling.length)
      return {
        kind: "open",
        title: "Open circuit",
        detail: dangling.slice(0, 2).map(label).join(" · "),
        reason: "A lead is missing from at least one terminal. Current needs a complete path back to the supply.",
        fix: "Check the marked sockets and complete the loop through the load.",
        pins: dangling,
        wires: [],
      };
  }

  if (plan?.needed?.length === 1) {
    const pins = plan.needed[0];
    const probe = meters.find((m) => voltmeter(m) && pins.some((p) => parseInt(p) === m.id));
    return {
      kind: "missing",
      title: "One connection left",
      detail: pair(pins),
      reason: probe
        ? "Both voltage probes must be connected to measure a potential difference."
        : "These terminals still need a conducting path between them.",
      fix: "Join the two sockets with a lead.",
      pins,
      wires: [],
    };
  }
}
