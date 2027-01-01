// This module is only loaded when the student opens the tutor.
import { infer } from "./vendor/tfjs.js";
import { familyModel, leadModel } from "./circuit-weights.js";
import { features, families, familyOf } from "./circuit-features.js";
import { lessons } from "./lessons.js";
import { gear } from "./equipment.js";
import { connections, pinName } from "./connections.js";
import { leadList } from "./trainer-art.js";

const names = {
  0: "Resistance of a wire · V–I method",
  1: "Wire resistance · metre bridge",
  20: "Ammeter and voltmeter circuit",
  33: "Transformer turns ratio",
};
function leadName(state, wire) {
  if (!state.trainer) return wire.map((pin) => pinName(pin, state.parts)).join(" ↔ ");
  const labels = {};
  for (const [a, b, description] of leadList(state.trainer.reverse)) {
    [labels[a], labels[b]] = description.split(/\s*→\s*/);
  }
  return wire.map((pin) => labels[pin]).join(" ↔ ");
}

export function analyseCircuit({ state, l, plan, fault }) {
  const { circuit, leads } = features(state);
  const scores = infer(familyModel, [circuit])[0];
  const best = Math.max(...scores);
  const id = families[scores.indexOf(best)];
  const topic = lessons[id];
  const ranks = infer(leadModel, leads)
    .map((s, i) => ({ i, score: s[1] }))
    .sort((a, b) => b.score - a.score);
  // A high softmax value alone cannot establish that an unfamiliar bench
  // belongs to the training set. Require the electrical kit to match.
  const kit = topic.kit.filter((t) => gear[t].ports.length);
  const devices = state.parts.filter((a) => gear[a.type].ports.length);
  const candidate = best >= 0.82 && devices.length === kit.length && (!l || familyOf(l.id) === id);
  let reference = l ? plan : null;
  if (candidate && !l) {
    // A free bench can omit e.g. the lamp or compass. Compact the terminal
    // indices as well as the kit so each reference still points to its device.
    const slots = topic.kit.map((_, i) => i).filter(i => gear[topic.kit[i]].ports.length);
    const nets = topic.nets.replace(/\d+(?=[a-d])/g, n => slots.indexOf(Number(n)));
    reference = connections(state, { ...topic, kit, nets });
  }
  const match =
    candidate &&
    !reference.missing.length &&
    reference.groups &&
    reference.wrong.length <= Math.max(2, state.wires.length / 3);
  const title = match ? names[id] || topic.title : null;
  // Only discuss a high-scoring physical lead if independently confirmed
  // by the reference or solver. Never override an active safety warning.
  const verified = fault?.wires.length ? fault.wires : match ? reference.wrong : [];
  const suspect = ranks.find(({ i, score }) => score >= 0.7 && verified.includes(state.wires[i]));
  const response = { title, lesson: match ? topic : null };
  if (suspect) {
    response.lead = leadName(state, state.wires[suspect.i]);
    response.advice = fault?.wires.length
      ? "Trace this lead first. The wiring check also flagged it."
      : "For this setup, this lead joins separate junctions. Check both ends against the diagram.";
  } else if (fault) {
    response.advice = "Use the wiring check above before taking a reading.";
  } else if (match && reference.wrong.length) {
    response.advice =
      "Some junctions differ from this setup. Check the wiring against the diagram if this is your intended experiment.";
  } else if (match && reference.needed.length) {
    response.advice = "For this setup, connect " + leadName(state, reference.needed[0]) + ".";
  } else if (match) {
    response.advice = "The junctions match this circuit. " + (l || topic).method;
    if (!l && id === 0)
      response.advice =
        "The junctions match. Vary the rheostat and plot voltage against current. The slope gives the resistance.";
    if (!l && id === 20)
      response.advice =
        "The junctions match. Change the supply voltage and check whether the ratio of voltage to current stays constant.";
  } else {
    response.advice =
      "I can’t identify this circuit confidently. Check the equipment and complete more connections.";
  }
  return response;
}
