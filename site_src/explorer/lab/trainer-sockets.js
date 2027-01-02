// A jack accepts one plug. The two jacks on each DC output or voltmeter
// adapter share a node in the circuit solver, but have distinct positions.
export const paired = { "1b": "sparePlus", "0b": "spareMinus", "5a": "vPlusTap", "5b": "vMinusTap" };
const primary = new Map(Object.entries(paired).map(([pin, tap]) => [tap, pin]));
export const terminal = id => primary.get(id) ?? id;
export const isSocket = id => /^\d+[abcd]$/.test(terminal(id));
export const socketNames = {
  "1b": "DC +", "0b": "DC −", "2a": "I +", "3b": "I −",
  "4a": "A", "4b": "K", "5a": "V +", "5b": "V −",
};

export function physicalLead(state, index) {
  const t = state.trainer;
  return state.wires[index].map((pin, end) => {
    const spare = paired[pin];
    // Old saved benches used one global switch per colour.
    const second = t.outlets?.[index]?.[end] ?? t[spare];
    return spare && second ? spare : pin;
  });
}

export function occupied(state) {
  return new Set(state.wires.slice(2).flatMap((_, i) => physicalLead(state, i + 2)));
}

export function available(fitted, id) {
  if (!fitted.has(id)) return id;
  const other = primary.get(id) ?? paired[id];
  return other && !fitted.has(other) ? other : id;
}

export function socketProblem(state, from, to) {
  const fitted = occupied(state);
  const busy = [from, to].find(id => fitted.has(id));
  if (busy) return available(fitted, busy) !== busy
    ? "Socket occupied. Use the other jack in this pair."
    : "Socket occupied. Click the lead to unplug it first.";
  if (!from) return "";
  const a = terminal(from), b = terminal(to);
  if (a === b) return "These sockets are already linked.";
  if (state.wires.some(w => w.includes(a) && w.includes(b))) return "These terminals already have a lead.";
  return "";
}

export function fitLead(state, from, to) {
  if (!from || !to || socketProblem(state, from, to)) return false;
  const sockets = [from, to];
  const outlets = state.trainer.outlets ??= [];
  outlets[state.wires.length] = sockets.map(id => terminal(id) !== id);
  state.wires.push(sockets.map(terminal));
  return true;
}

export function unplugLead(state, index) {
  if (index < 2) return; // permanent internal links
  state.trainer.outlets?.splice(index, 1);
  state.wires.splice(index, 1);
}

// Choose a physical branching point for each side of the diode. A student
// may already have used the DC pair instead of the voltmeter adapter.
export function leadList(rev, returnMeter = false, wires = []) {
  const hi = rev ? "4b" : "4a", lo = rev ? "4a" : "4b";
  const connected = (a, b) => wires.some(w => w.includes(a) && w.includes(b));
  const pairs = returnMeter ? [
    ["5a", "1b"],
    [connected("5a", hi) ? "5a" : "1b", hi],
    ["5b", "2a"],
    ["3b", "0b"],
    ["5b", lo],
  ] : [
    ["1b", "2a"],
    ["3b", "5a"],
    ["5b", "0b"],
    ["5a", hi],
    [connected(lo, "0b") ? "0b" : "5b", lo],
  ];
  return pairs.map(([a,b]) => [a, b, socketNames[a] + "  →  " + socketNames[b]]);
}

// Older benches stacked a meter probe and a circuit lead on A or K.
// Move the circuit lead to the probe's twin jack, preserving the same node.
export function restoreSockets(state) {
  if (!state.trainer || occupied(state).size === 2 * (state.wires.length - 2)) return 0;
  const leads = state.wires.slice(2).map((_, i) => physicalLead(state, i + 2));
  for (const pin of ["4a", "4b"]) {
    const probe = leads.find(w => w.includes(pin) && w.some(id => ["5a", "5b"].includes(terminal(id))));
    if (!probe) continue;
    const meter = terminal(probe.find(id => id !== pin));
    for (const w of leads) {
      if (w !== probe && w.includes(pin)) w[w.indexOf(pin)] = paired[meter];
    }
  }
  state.wires.length = 2;
  state.trainer.outlets = [];
  for (const [a, b] of leads) {
    const fitted = occupied(state);
    fitLead(state, available(fitted, a), available(fitted, b));
  }
  return leads.length - (state.wires.length - 2);
}
