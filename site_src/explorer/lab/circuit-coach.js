import { $, read, write, action, panel } from "./ui.js";
import { gear } from "./equipment.js";

// Count explicit new lead placements only. Loading a draft, dragging a
// part, changing the voltage, an example or undo must never count as a try.
const key = "wiring-practice";
const practice = {
  short: [
    "Short circuits",
    "Which path can cause a short?",
    "A wire across the supply",
    "A lamp in series",
    "A bare wire offers very little resistance. Disconnect power before changing a lead.",
  ],
  voltage: [
    "Voltage polarity",
    "Which side gets the + probe for a positive DC reading?",
    "Higher potential",
    "Lower potential",
    "A voltmeter reads the potential at + minus the potential at −. Reverse bias changes the diode orientation, not the probe convention.",
  ],
  polarity: [
    "Current polarity",
    "Where should conventional current enter a DC ammeter?",
    "The + terminal",
    "The − terminal",
    "Follow the path from the positive supply terminal through the external circuit.",
  ],
  series: [
    "Voltage measurements",
    "Where do voltage probes go?",
    "Across the load",
    "In the supply loop in series",
    "A voltmeter compares two potentials. Its high resistance would restrict current in series.",
  ],
  parallel: [
    "Current measurements",
    "Where should the ammeter go?",
    "In the load branch in series",
    "Across the load",
    "An ammeter has low resistance. In parallel it gives current a shortcut.",
  ],
  bypass: [
    "Bypasses",
    "What voltage appears across a resistor bridged by an ideal wire?",
    "Zero",
    "The full supply voltage",
    "The wire makes the two ends a single junction, so both ends have the same potential.",
  ],
  wrong: [
    "Junctions",
    "Which two sockets must have equal potential?",
    "Two joined by an ideal wire",
    "Two marked with the same colour",
    "Follow the actual wire path. A colour alone does not define a junction.",
  ],
};
let history = read(key, {}) || {};
function skill(ctx) {
  const fault = ctx?.fault;
  if (fault?.kind === "polarity") {
    const meter = ctx.state.parts.find((a) => a.id === parseInt(fault.pins[0]));
    if (meter.type === "volt" || (meter.type === "multi" && meter.p[0] === 0)) return "voltage";
  }
  return fault?.kind;
}
export function rememberLead(ctx) {
  if (!ctx || !ctx.personal) return;
  const lead = ctx.state.wires.at(-1);
  const category = ctx.fault?.wires.includes(lead) ? skill(ctx) : ctx.plan.wrong.includes(lead) ? "wrong" : null;
  if (!practice[category]) return;
  history = { ...history, [category]: Math.min(9999, (Number(history[category]) || 0) + 1) };
  write(key, history);
}

function practiceCard(kind) {
  const host = $("coachPractice");
  const repeated = Object.keys(practice)
    .filter((k) => history[k] >= 2)
    .sort((a, b) => history[b] - history[a]);
  const topic = practice[kind] ? kind : repeated[0];
  host.replaceChildren();
  $("coachReset").hidden = !Object.keys(history).length;
  if (!practice[topic]) return;
  const [label, question, right, wrong, why] = practice[topic];
  const count = history[topic] || 0;
  const title = document.createElement("strong");
  title.textContent = count >= 2 ? label + " · " + count + " flagged attempts" : "Quick check · " + label;
  host.append(title);
  const prompt = document.createElement("p");
  prompt.textContent = question;
  host.append(prompt);
  const choices = document.createElement("div"),
    feedback = document.createElement("p");
  feedback.setAttribute("role", "status");
  host.append(choices, feedback);
  for (const answer of Math.random() < 0.5 ? [right, wrong] : [wrong, right]) {
    action(choices, answer, () => {
      feedback.textContent = (answer === right ? "Correct. " : "Try again. ") + why;
      if (answer === right) choices.hidden = true;
    });
  }
}

export function createCoach(context) {
  const host = $("circuitCoach");
  host.innerHTML = `<div class="row"><strong>Circuit coach</strong><small>On device</small></div>
    <div id="coachPrediction" role="status">
      <h3 id="coachFamily"></h3><div id="coachLead" hidden></div><p id="coachAdvice"></p>
    </div>
    <div id="coachPractice"></div>
    <details><summary>How it works</summary>
    <p>Two offline neural networks estimate the circuit family and rank unusual leads. A circuit check verifies suggestions. The models can be unsure, especially on custom circuits.</p>
    <p>Practice uses counts of flagged connections on this browser. Clearing counts leaves your notebook untouched.</p>
    <button id="coachReset" class="link">Clear practice counts</button></details>`;
  let previous,
    prediction,
    generation = 0;
  $("coachReset").onclick = () => {
    history = {};
    write(key, history);
    practiceCard(skill(context()));
  };
  $("coachLink").onclick = () => {
    panel("tutor");
    refresh();
    host.scrollIntoView({ block: "nearest" });
  };
  document.querySelector('[data-panel="tutor"]').addEventListener("click", refresh);
  function refresh() {
    const ctx = context();
    const relevant = ctx && ctx.state.parts.some((a) => gear[a.type].ports.length);
    $("coachLink").hidden = !relevant || !ctx.fault;
    if (!relevant || $("tutor").hidden) {
      previous = prediction = null;
      generation++;
      host.hidden = true;
      return;
    }
    const { state, l, fault } = ctx;
    const stamp = JSON.stringify([
      l?.id,
      state.parts.map((a) => [a.id, a.type, a.type === "multi" ? a.p[0] : null]),
      state.wires,
      state.trainer?.reverse,
      fault?.kind,
      fault?.detail,
      ctx.personal,
      history,
    ]);
    if (previous === stamp) return;
    if (previous === null) host.querySelector("details").open = false;
    previous = stamp;
    const ticket = ++generation;
    prediction = null;
    host.hidden = false;
    $("coachLead").hidden = true;
    $("coachFamily").textContent = "";
    $("coachAdvice").textContent = "Checking connections…";
    if (ctx.personal) practiceCard(skill(ctx));
    $("coachPractice").hidden = !ctx.personal;
    $("coachReset").hidden = !ctx.personal || !Object.keys(history).length;
    if (state.wires.length < 2) {
      $("coachAdvice").textContent = "Connect at least two leads to get a circuit suggestion.";
      return;
    }
    import("./circuit-model.js")
      .then(({ analyseCircuit }) => {
        if (ticket !== generation || !context()) return;
        prediction = analyseCircuit(ctx);
        $("coachFamily").textContent = prediction.title ? "Likely setup · " + prediction.title : "";
        $("coachLead").hidden = !prediction.lead;
        $("coachLead").textContent = prediction.lead || "";
        $("coachAdvice").textContent = prediction.advice;
      })
      .catch(() => {
        if (ticket !== generation) return;
        $("coachAdvice").textContent = "Neural suggestions unavailable. The wiring checker still works.";
      });
  }
  return {
    refresh,
    get prediction() {
      return prediction;
    },
  };
}
