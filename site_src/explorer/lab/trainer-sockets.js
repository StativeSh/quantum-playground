// Each output pair shares an electrical node. Only the renderer needs to
// know which physical jack a particular end of a lead was plugged into.
export const paired = { "1b": "sparePlus", "0b": "spareMinus" };
export const terminal = id => id === "sparePlus" ? "1b" : id === "spareMinus" ? "0b" : id;
export const isSocket = id => /^\d+[abcd]$/.test(terminal(id));

export function physicalLead(state, index) {
  const t = state.trainer;
  return state.wires[index].map((pin, end) => {
    const spare = paired[pin];
    // Old saved benches used one global switch per colour.
    const second = t.outlets?.[index]?.[end] ?? t[spare];
    return spare && second ? spare : pin;
  });
}

export function fitLead(state, from, to) {
  const sockets = [from, to];
  const outlets = state.trainer.outlets ??= [];
  outlets[state.wires.length] = sockets.map(id => terminal(id) !== id);
  state.wires.push(sockets.map(terminal));
}

export function unplugLead(state, index) {
  if (index < 2) return; // permanent internal links
  state.trainer.outlets?.splice(index, 1);
  state.wires.splice(index, 1);
}
