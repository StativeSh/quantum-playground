import { paired, socketProblem, fitLead, unplugLead, occupied, available, leadList, socketNames } from "./trainer-sockets.js";
import { layout, lessons } from "./lessons.js";
import { $ } from "./ui.js";
import { drawing } from "./trainer-art.js";
import { startTurn, turnKnob } from "./controls.js";

const inside = [
  ["0a", "1a"],
  ["2b", "3a"],
];
const socketIds = new Set([...Object.values(paired), ...Object.keys(socketNames)]);

function patchSetup(s, wired) {
  delete s.trainer.outlets;
  delete s.trainer.sparePlus;
  delete s.trainer.spareMinus;
  s.wires = inside.map(w => [...w]);
  if (!wired) return;
  for (const [a, b] of leadList(s.trainer.reverse)) {
    const fitted = occupied(s);
    fitLead(s, available(fitted, a), available(fitted, b));
  }
}

export function trainerSetup(state, reverse = false, wired = true) {
  const settings = state.trainer ?? { forwardV: 1.5, reverseV: 12 };
  const { parts } = layout(lessons[16]);
  const off = !!state.trainer && !!state.parts[0].off;
  if (state.trainer) parts[5].zeroed = state.parts[5].zeroed;
  const voltage = reverse ? settings.reverseV : settings.forwardV;
  // The panel contains the key and 250 Ω of series protection. The external
  // terminals are the exposed ends of these branches, not ideal jumpers.
  parts[0].p[0] = voltage;
  parts[0].off = off;
  parts[2].type = reverse ? "micro" : "milli";
  parts[2].p = [reverse ? 100 : 10];
  parts[5].p = [reverse ? 30 : 3];
  Object.assign(state, { parts, trainer: { forwardV: settings.forwardV, reverseV: settings.reverseV, reverse } });
  patchSetup(state, wired);
  return state;
}

export function trainerProblem(state) {
  const { reverse } = state.trainer;
  const [source, , meter, , , volt] = state.parts;
  if (source.off) return "Switch on the trainer.";
  if (volt.p[0] !== (reverse ? 30 : 3)) return "Set the voltmeter to " + (reverse ? "30 V." : "3 V.");
  if (meter.type !== (reverse ? "micro" : "milli"))
    return "Select " + (reverse ? "100 µA for reverse bias." : "10 mA for forward bias.");
  return "";
}

export function setTrainer({ leadAdded, read, checkpoint, render, update, reset, notify }) {
  const bench = $("bench");
  let pending = null,
    drag = null;
  const active = () => read().trainer;
  const panel = $("pnControls");
  panel.innerHTML = `<div class="row"><h2>Diode trainer</h2></div>
 <div class="mono">Bias</div><div class="pnPair"><button id="pnF">Forward</button><button id="pnR">Reverse</button></div>
 <div class="row"><label for="pnSet">DC output</label><output id="pnValue"></output></div>
 <input id="pnSet" type="range" min="0" aria-label="DC output voltage">
 <div class="row pnLimits"><span>0 V</span><span id="pnMax"></span></div>
 <div class="row"><span class="mono">Patch leads</span><b id="pnCount"></b></div>
 <div id="pnList"></div>
 <div class="pnPair"><button id="pnClear">Unplug all</button><button id="pnWire">Wire setup</button></div>
 <p>One plug per socket. Each V+ or V− adapter has two linked jacks. Use one for the diode and the other for the circuit. Drag or click to connect. Click a lead to unplug it.</p>
 <button id="pnLoose" class="wide">Use separate components</button>`;
  const voltage = (value) => {
    const s = read(),
      t = s.trainer;
    const capped = Math.max(0, Math.min(t.reverse ? 30 : 3, value));
    s.parts[0].p[0] = t[t.reverse ? "reverseV" : "forwardV"] = +capped.toFixed(t.reverse ? 1 : 2);
  };
  const adjust = (fn) => {
    checkpoint();
    pending = null;
    fn(read());
    render();
  };
  function bias(reverse) {
    if (active().reverse === reverse) return;
    adjust((s) => trainerSetup(s, reverse, s.wires.length > inside.length));
  }
  function wire(wired) {
    adjust((s) => patchSetup(s, wired));
  }
  $("pnF").onclick = () => bias(false);
  $("pnR").onclick = () => bias(true);
  $("pnClear").onclick = () => wire(false);
  $("pnWire").onclick = () => wire(true);
  $("pnLoose").onclick = () =>
    adjust((s) => {
      delete s.trainer;
    });
  $("pnReturn").onclick = () => reset();
  let sliding = false;
  $("pnSet").oninput = (e) => {
    if (!sliding) checkpoint();
    sliding = true;
    voltage(+e.target.value);
    update();
  };
  $("pnSet").onchange = () => {
    sliding = false;
    render();
  };
  function unplug(i) {
    if (i >= inside.length) adjust((s) => unplugLead(s, i));
  }
  function example() {
    adjust((s) => {
      trainerSetup(s, s.trainer.reverse);
      s.parts[0].off = false;
      if (!s.parts[0].p[0]) voltage(s.trainer.reverse ? 12 : 1.5);
    });
  }
  function push(key) {
    const s = read();
    if (key === "power") adjust((s) => (s.parts[0].off = !s.parts[0].off));
    else if (key === "volts") adjust((s) => (s.parts[5].p[0] = s.parts[5].p[0] === 3 ? 30 : 3));
    else if (key === "amps")
      adjust((s) => {
        const m = s.parts[2],
          micro = m.type === "micro";
        m.type = micro ? "milli" : "micro";
        m.p = [micro ? 10 : 100];
        m.zeroed = false;
      });
    else if (key === "inactive")
      notify("Select " + (s.trainer.reverse ? "Forward" : "Reverse") + " to use these sockets.");
    else if (key.startsWith("patch-")) unplug(Number(key.slice(6)));
    else if (socketIds.has(key)) {
      const from = pending;
      const problem = socketProblem(s, from, key);
      pending = null;
      if (problem || !from) {
        if (!problem) pending = key;
        update();
        if (problem && from !== key) notify(problem);
        return;
      }
      adjust((s) => fitLead(s, from, key));
      leadAdded();
    }
  }
  const target = (e) => e.target.closest("[data-pn]")?.dataset.pn;
  function down(e, p, key = target(e), spatial = false) {
    if (!key) return;
    e.preventDefault();
    if (key !== "dialF" && key !== "dialR") {
      push(key);
      return;
    }
    if ((key === "dialR") !== active().reverse) {
      notify("Select " + (active().reverse ? "Forward" : "Reverse") + " to use this dial.");
      return;
    }
    const factor = active().reverse ? 1 : 10;
    const a = {
      x: (key === "dialR" ? 658 : 142) - 26,
      y: 442 - 16,
      rotation: 0,
      type: "dc",
      p: [read().parts[0].p[0] * factor],
    };
    drag = { a, factor, turn: startTurn(a, "knob", p.x, p.y), y: p.y, moved: false };
    if(!spatial)bench.setPointerCapture(e.pointerId);
  }
  function move(e, p) {
    if (!drag) return;
    if (!drag.moved) {
      checkpoint();
      drag.moved = true;
    }
    const { a, factor, turn, y } = drag;
    turnKnob(a, turn, p.x, p.y, p.y - y, e.shiftKey);
    voltage(a.p[0] / factor);
    update();
  }
  function up() {
    if (drag) {
      drag = null;
      render();
    }
  }
  function keydown(e) {
    const key = target(e);
    if (!key) return;
    if (key.startsWith("dial") && e.key.startsWith("Arrow")) {
      e.preventDefault();
      if ((key === "dialR") !== active().reverse) return;
      const dir = ["ArrowRight", "ArrowUp"].includes(e.key) ? 1 : -1;
      adjust((s) => voltage(s.parts[0].p[0] + dir * (active().reverse ? 0.1 : 0.01) * (e.shiftKey ? 10 : 1)));
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      push(key);
    } else return;
    bench.querySelector('[data-pn="' + key + '"]')?.focus();
  }
  function show(enabled, values, plan) {
    $("shelf").classList.toggle("trainer", enabled);
    panel.hidden = !enabled;
    if (!enabled) {
      pending = null;
      drag = null;
      return;
    }
    const s = read(),
      t = s.trainer,
      rev = t.reverse;
    const dc = s.parts[0].p[0];
    $("pnF").setAttribute("aria-pressed", String(!rev));
    $("pnR").setAttribute("aria-pressed", String(rev));
    $("pnSet").max = rev ? 30 : 3;
    $("pnSet").step = rev ? 0.1 : 0.01;
    $("pnSet").value = dc;
    $("pnValue").value = dc.toFixed(rev ? 1 : 2) + " V";
    $("pnMax").textContent = rev ? "30 V" : "3 V";
    const leads = leadList(rev, plan.returnMeter, s.wires);
    const fitted = occupied(s);
    $("pnList").innerHTML = "";
    for (const [a, b, label] of leads) {
      const i = s.wires.findIndex((w) => w.includes(a) && w.includes(b));
      const button = document.createElement("button");
      button.textContent = (i >= 0 ? "✓  " : "○  ") + label;
      button.className = i >= 0 ? "connected" : "";
      button.title = i >= 0 ? "Unplug this lead" : "Connect this lead";
      button.onclick = () => {
        if (i >= 0) return unplug(i);
        pending = available(fitted, a);
        push(available(fitted, b));
      };
      $("pnList").append(button);
    }
    $("pnCount").textContent = s.wires.length - inside.length + " fitted";
    bench.innerHTML = drawing(s, values, pending, plan);
  }
  return {
    show,
    push,
    patch(from, to) {
      pending = from;
      push(to);
    },
    down,
    move,
    up,
    keydown,
    bias,
    wire,
    example,
    clear() {
      pending = null;
      drag = null;
      sliding = false;
    },
    get pending() {
      return pending;
    },
  };
}
