import { terminal, physicalLead } from "./trainer-sockets.js";
import { box, disc, path, text, range, screw } from "./drawing.js";

const red = "#b53124",
  dark = "#202431",
  silver = "url(#steel)",
  ebony = "url(#bakelite)";
const face = (x, y, msg, size = 10, color = dark) => text(x, y, msg, size, color);
const lug = (x, y) => `<g transform="translate(${x} ${y}) scale(2.45)">${screw(0, 0)}</g>`;
function button(key, label, art, pressed) {
  return `<g role="button" aria-label="${label}" tabindex="0" data-pn="${key}" ${pressed === undefined ? "" : 'aria-pressed="' + pressed + '"'}><title>${label}</title>${art}</g>`;
}
export function leadList(rev, returnMeter = false, wires = []) {
  const hi = rev ? "4b" : "4a",
    lo = rev ? "4a" : "4b";
  const directMinus = wires.some(w => w.includes("0b") && w.includes("5b"));
  if (returnMeter) return [
    ["5a", "1b", "V +  →  DC +"],
    ["1b", hi, "DC +  →  " + (rev ? "K" : "A")],
    [lo, "2a", (rev ? "A" : "K") + "  →  I +"],
    ["3b", "0b", "I −  →  DC −"],
    ["5b", lo, "V −  →  " + (rev ? "A" : "K")],
  ];
  return [
    ["1b", "2a", "DC +  →  I +"],
    ["3b", hi, "I −  →  " + (rev ? "K" : "A")],
    [lo, "0b", (rev ? "A" : "K") + "  →  DC −"],
    ["5a", hi, "V +  →  " + (rev ? "K" : "A")],
    directMinus ? ["5b", "0b", "V −  →  DC −"] : ["5b", lo, "V −  →  " + (rev ? "A" : "K")],
  ];
}
export function trainerMeter(a, angle) {
  const current = a.type !== "volt";
  const high = current ? a.type === "micro" : a.p[0] === 30;
  return `<svg class="meterPractice" viewBox="-110 117 224 182">${meter(0, current, high, angle)}</svg>`;
}
function meter(x, current, high, needle = -48) {
  const n = current ? 50 : 60,
    max = current ? 10 : 3;
  const ticks = range(n + 1, (i) => {
    const angle = (96 * i) / n - 48,
      rad = (angle * Math.PI) / 180;
    const label = (v, r, color) => face(r * Math.sin(rad), 119 - r * Math.cos(rad) + 3, v, 9.5, color);
    return (
      `<g class="pnTick" transform="translate(0 119) rotate(${angle})">${path("M0 -101V" + (i % 10 ? (i % 5 ? -94 : -90) : -87), dark, i % 5 ? 0.74 : 1.25)}</g>` +
      (i % 10
        ? ""
        : label((max * i) / n, 110, high ? "#686972" : dark) +
          label((10 * max * i) / n, 79, high ? red : "#727682"))
    );
  });
  const title = current ? (high ? "Microammeter" : "Milliammeter") : "Voltmeter";
  return `<g transform="translate(${x} 120)" data-id="${current ? 2 : 5}" aria-label="${title}">
 <title>${title}</title>
 ${box(-106, 2, 216, 174, "#2a35444a", 6)}${box(-106, 0, 212, 172, "url(#pnGlass)", 6)}
 ${box(-102, 4, 204, 164, "#696e78", 4)}${box(-100, 6, 200, 159, "#f7f6ef", 4)}
 ${path("M-75 51 Q0 -14 75 51", dark, 0.7)}${ticks}
 ${face(0, 91, current ? "mA / µA" : "V", current ? 17 : 21)}
 ${face(-72, 110, current ? "I    ⎓" : "V    ⎓", 10, "#5c626b")}
 ${face(75, 110, "1.5   ⊥", 9, "#5c626b")}
 <g transform="translate(0 119) scale(2.19) translate(0 -22)"><g class="meterNeedle" transform="translate(0 22) rotate(${needle})">
 ${path("M.6 0V-46", "#37271d40", 1.4)}${path("M0 0V-46", "#c12d1e", 0.87)}</g></g>
 ${box(-100, 118, 200, 47, "url(#steel)")}${box(-99, 119, 198, 45, "url(#pnCross)", 2)}
 ${disc(0, 141, 15, "#787f85")}${disc(0, 141, 12, ebony)}${path("M-8 139L8 143", "#939499", 3)}
 ${lug(-79, 142)}${lug(79, 142)}
 <path d="M-98 7H40L-76 116H-98Z" fill="#fff" opacity=".15"/>
 <rect x="-104" y="2" width="208" height="168" rx="6" fill="none" stroke="#ffffffab" stroke-width="2"/>
 </g>`;
}
function flip(x, key, top, lower, down) {
  return button(
    key,
    top + " / " + lower,
    `<g transform="translate(${x} 177)">
 ${box(-29, -40, 58, 76, "transparent")}
 ${face(0, -29, top, 11, down ? dark : red)}${face(0, 33, lower, 11, down ? red : dark)}
 ${disc(0, 2, 12, "#28303b66")}${disc(0, 0, 11, silver)}${disc(0, 0, 8, ebony)}
 ${box(-3.6, down ? 0 : -17, 7.2, 17, silver, 2)}${disc(0, down ? 16 : -16, 4.3, "#eae7d9")}
 ${disc(0.6, down ? 16 : -16, 3, ebony)}
 </g>`,
    down,
  );
}
function dial(x, v, high, active) {
  const max = high ? 30 : 3;
  return button(
    high ? "dialR" : "dialF",
    "Adjust " + max + " V output",
    `<g transform="translate(${x} 442)">
 ${range(31, (i) => `<g transform="rotate(${i * 9 - 135})">${box(-0.7, -42, 1.4, i % 5 ? 4 : 7, active ? dark : "#85848b", 0)}</g>`)}
 ${disc(1.5, 3, 32, "#33323877")}${disc(0, 0, 31, ebony)}
 ${range(32, (i) => `<g transform="rotate(${i * 11.25})">${box(-1, -31, 2, 7, "#060d18", 1)}</g>`)}
 ${disc(0, 0, 25, "#13151b")}${disc(0, 0, 23, "url(#pnKnob)")}
 <g transform="rotate(${(270 * v) / max - 135})">${box(-1.8, -27, 3.6, 16, "#ede8db", 1)}</g>
 ${face(0, 53, "SET VOLTS", 10)}${face(0, 66, "0–" + max + " V DC", 10, active ? red : dark)}
 </g>`,
  );
}
function diode(y, rev, active) {
  return `<g transform="translate(400 ${y})">
 ${face(0, -25, rev ? "REVERSE BIAS" : "FORWARD BIAS", 12, active ? red : dark)}
 <g transform="scale(${rev ? -1 : 1} 1)">
 ${path("M-43 0H43 M-11 -12L10 0L-11 12Z M10 -13V13", dark, 2.6)}
 </g>${face(-20, -9, rev ? "K" : "A")}${face(20, -9, rev ? "A" : "K")}
 </g>`;
}
function socket(key, x, y, positive, title, pending, connected) {
  const color = positive ? "#db3e27" : "#191c23";
  return button(
    key,
    title,
    `<g transform="translate(${x} ${y})">
 ${pending ? disc(0, 0, 22, "#ffcf53") : ""}
 ${disc(1, 2, 17, "#16161b66")}${disc(0, 0, 16, positive ? "url(#lacquer)" : ebony)}
 ${disc(0, 0, 13, color)}${disc(0, 0, 9, "#7d7670")}${disc(0, 0, 7.5, "#11121b")}
 ${disc(0, 0, 5, "#010407")}
 ${connected ? disc(0, 0, 11, positive ? "url(#lacquer)" : ebony) + disc(0, 0, 6, color) : ""}
 </g>`,
    pending,
  );
}
export function patchCurve(from, to, ports, rev) {
  const first = terminal(from), last = terminal(to);
  const order = leadList(rev).findIndex(([a, b]) => (a === first && b === last) || (a === last && b === first));
  const flip = order >= 0 && leadList(rev)[order][0] === last;
  const [x, y] = ports[flip ? to : from],
    [X, Y] = ports[flip ? from : to];
  const points =
    (rev
      ? ["603 392 620 283", "776 214 766 531", "413 543 538 539", "-7 290 128 556", "170 389 315 537"]
      : ["174 288 426 279", "865 265 606 469", "500 490 222 562", "-1 336 212 459", "154 480 382 458"])[order] ??
    [x, y + 70, X, Y + 70].join(" ");
  const negative = order < 0 ? !(ports[from][2] && ports[to][2]) : order === 2 || order === 4;
  return { x, y, X, Y, points, order, flip, negative };
}
function cable(i, from, to, ports, rev, wrong, moving) {
  const { x, y, X, Y, points, negative, flip } = patchCurve(from, to, ports, rev);
  const d = `M${x} ${y} C${points} ${X} ${Y}`;
  const pos = !negative,
    base = pos ? "#da3623" : "#20212a";
  return button(
    "patch-" + i,
    "Unplug lead " + (i - 1),
    `<g fill="none">
 <path d="${d}" stroke="transparent" stroke-width="17"/>
 <path d="${d}" stroke="#24190d4a" stroke-width="11" transform="translate(2 4)"/>
 ${path(d, wrong ? "#fcba2d" : pos ? "#901b18" : "#0c0c11", wrong ? 13 : 10)}
 ${path(d, base, 8.8)}<path transform="translate(-.8 -1.8)" d="${d}" stroke="${pos ? "#ff745d" : "#596170"}" stroke-width="2.7"/>
 ${moving ? `<path d="${d}" class="current" stroke="#fffae4" stroke-width="2" stroke-dasharray="5 27" style="animation-direction:${moving * (flip ? -1 : 1) > 0 ? "normal" : "reverse"}"/>` : ""}
 </g>`,
  );
}
export function trainerPorts({ reverse: rev }) {
  const dx = rev ? 290 : 0,
    dy = rev ? 102 : 0;
  return {
    "5a": [167, 319, true, "V +"],
    "5b": [274, 319, false, "V −"],
    "2a": [526, 319, true, "I +"],
    "3b": [633, 319, false, "I −"],
    "1b": [224 + dx, 378, true, "DC + left"],
    sparePlus: [286 + dx, 378, true, "DC + right"],
    "0b": [224 + dx, 480, false, "DC − left"],
    spareMinus: [286 + dx, 480, false, "DC − right"],
    "4a": [rev ? 446 : 354, 378 + dy, true, "Anode A"],
    "4b": [rev ? 354 : 446, 378 + dy, false, "Cathode K"],
  };
}
export function drawing(state, result, pending, plan) {
  const { reverse: rev, forwardV, reverseV } = state.trainer;
  const [source, , amp, , , volt] = state.parts;
  const high = amp.type === "micro",
    power = !source.off;
  const ports = trainerPorts(state.trainer);
  const fitted = new Set();
  const leads = state.wires.map((wire, i) => {
    if (i < 2) return "";
    const [a, b] = physicalLead(state, i);
    fitted.add(a);
    fitted.add(b);
    return cable(i, a, b, ports, rev, plan.wrong.includes(wire), result.flow?.[i]);
  }).join("");
  const radius = 12;
  return `<g id="benchScene" class="pnBoard">
 <defs>
 <linearGradient id="pnDeck" x2=".65" y2="1"><stop stop-color="#b0b8c6"/><stop offset=".26" stop-color="#e2e4ea"/><stop offset=".57" stop-color="#c7cbd5"/><stop offset="1" stop-color="#b6bbc5"/></linearGradient>
 <linearGradient id="pnGlass" x2=".2" y2="1"><stop stop-color="#fff"/><stop offset=".33" stop-color="#a1a4ad"/><stop offset=".68" stop-color="#e4e5ed"/><stop offset="1" stop-color="#575e6b"/></linearGradient>
 <linearGradient id="pnKnob" x2="1" y2="1"><stop stop-color="#585963"/><stop offset=".5" stop-color="#282931"/><stop offset="1" stop-color="#101218"/></linearGradient>
 <linearGradient id="pnRim" x2="0" y2="1"><stop stop-color="#fffdf5"/><stop offset=".64" stop-color="#edece5"/><stop offset="1" stop-color="#b8b6b1"/></linearGradient>
 <pattern id="pnCross" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 0L5 5M5 0L0 5" stroke="#ffffff90" stroke-width="1.35"/></pattern>
 </defs>
 ${box(43, 70, 722, 480, "#45301855", 15)}${box(40, 60, 720, 480, "#97968f", radius)}
 ${box(40, 57, 720, 476, "url(#pnRim)", radius)}${box(64, 72, 672, 446, "#87898c", 6)}${box(66, 75, 668, 441, "url(#pnDeck)", 3)}
 ${[42, 730].map((x) => box(x, 55, 28, 483, "url(#pnRim)", 7) + box(x + 2, 57, 3, 465, "#fffdf2aa")).join("")}
 ${[95, 705].map((x) => lug(x, 95) + lug(x, 496)).join("")}
 ${face(400, 96, "PN JUNCTION DIODE", 18, red)}${face(400, 112, "CHARACTERISTICS APPARATUS", 12, red)}
 ${meter(220, false, volt.p[0] === 30)}${meter(580, true, high)}
 ${flip(366, "volts", "3 V", "30 V", volt.p[0] === 30)}${flip(434, "amps", "10 mA", "100 µA", high)}
 ${button("power", "Trainer power", face(400, 232, "OFF", 10) + box(382, 237, 36, 49, ebony) + box(386, power ? 242 : 239, 28, 42, power ? "url(#lacquer)" : "#802820") + face(400, 255, "O", 12, "white") + face(400, 275, "I", 12, "white") + disc(425, 262, 5, power ? "#23805a" : "#858991") + disc(425, 262, 3, power ? "#73ffc0" : "#aaa"), power)}
 ${path("M167 292V319M274 292V319M526 292V319M633 292V319", dark, 1.5)}
 ${face(220, 323, "V", 14)}${face(580, 323, high ? "µA" : "mA", 14)}
 ${diode(378, false, !rev)}${diode(480, true, rev)}
 ${[224, 514]
   .map(
     (x, i) =>
       path(`M${x} 378h62M${x} 480h62M${i ? 606 : 194} 378V480`, dark, 1.4) +
       face(x + 31, 371, "+", 16) +
       face(x + 31, 496, "−", 16) +
       face(x + 31, 427, "DC", 11) +
       face(x + 31, 441, "OUTPUT", 11) +
       (i === +rev ? "" :
         socket("inactive", x + 62, 378, true, "Other output +") +
         socket("inactive", x + 62, 480, false, "Other output −")),
   )
   .join("")}
 ${socket("inactive", rev ? 224 : 514, 378, true, "Other output +")}${socket("inactive", rev ? 224 : 514, 480, false, "Other output −")}
 ${socket("inactive", 354, rev ? 378 : 480, rev, "Other diode terminal")}${socket("inactive", 446, rev ? 378 : 480, !rev, "Other diode terminal")}
 ${leads}
 ${dial(142, forwardV, false, !rev)}${dial(658, reverseV, true, rev)}
 ${Object.entries(ports)
   .map(([k, [x, y, pos, name]]) =>
     socket(
       k,
       x,
       y,
       pos,
       name,
       k === pending,
       fitted.has(k),
     ),
   )
   .join("")}
 </g>`;
}
