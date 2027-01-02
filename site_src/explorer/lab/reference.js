import { theory } from "./equations.js";
import { typeset } from "./math.js";
import { $, show, content } from "./ui.js";
import { diagram } from "./ray-diagram.js";

// These figures describe the target connection, independent of the way the
// leads happen to be routed on the desk. The optics figures follow the bench.
const path = (d, color = "currentColor") => `<path d="${d}" stroke="${color}"/>`;
const text = (x, y, t) => `<text x="${x}" y="${y}">${t}</text>`;
const dot = (x, y) => `<circle cx="${x}" cy="${y}" r="3" fill="currentColor"/>`;
const meter = (x, y, label) => `<circle cx="${x}" cy="${y}" r="14" class="meter"/>${text(x, y + 4.5, label)}`;
const resistor = (x, y, label, offset = -14) => `<g transform="translate(${x} ${y})">
  <path d="M-24 0h5l4-6 6 12 6-12 6 12 6-12 6 12 4-6h5" stroke="var(--trace)"/>
  ${text(0, offset, label)}</g>`;
function source(x, y) {
  return `<g transform="translate(${x} ${y})">${path("M-7-12V12 M7-7V7 M-24 0H-7 M7 0H24")}
 ${text(-18, -9, "+")}${text(18, -9, "−")}</g>`;
}
function vi(diode, trainer) {
  if (trainer?.returnMeter) {
    // The two positive jacks feed the diode and V+ directly. The meter
    // and protective resistor now follow the diode on the return path.
    return (
      path("M21 80V30H46 M94 30H193 M221 30H279V80H264 M216 80H127 M79 80H21 M58 80V123H89 M117 123H147V80") +
      source(70, 30) + meter(207, 30, trainer.reverse ? "µA" : "mA") + resistor(240, 80, "R", 26) +
      meter(103, 123, "V") + dot(58, 80) + dot(147, 80) +
      `<g transform="translate(-94 0) ${trainer.reverse ? "translate(394 0) scale(-1 1)" : ""}">${path("M173 80h14V70l18 10-18 10V80 M205 70v20m0-10h16", "var(--trace)")}</g>` +
      dot(127, 30) + dot(155, 30) + text(141, 19, "K") +
      path("M165 80h28m-6-5 6 5-6 5", "var(--trace)") + text(179, 69, "I")
    );
  }
  return (
    path("M21 80V30H79 M107 30H206 M254 30H279V80H221 M173 80H84 M36 80H21 M153 80V123H183 M211 123H242V80") +
    source(230, 30) +
    meter(93, 30, trainer ? trainer.reverse ? "µA" : "mA" : "A") +
    (trainer ? resistor(60, 80, "R", 26) : resistor(60, 80, "Rh", 26) + path("M45 92l30-24m-7 0h7v7")) +
    meter(197, 123, "V") +
    dot(153, 80) +
    dot(242, 80) +
    (diode ? `<g transform="${trainer?.reverse ? "translate(394 0) scale(-1 1)" : "translate(0 0)"}">${path("M173 80h14V70l18 10-18 10V80 M205 70v20m0-10h16", "var(--trace)")}</g>` : resistor(197, 80, "Wire")) +
    dot(145, 30) +
    dot(173, 30) +
    text(159, 19, "K") +
    path("M105 80h28m-6-5 6 5-6 5", "var(--trace)") +
    text(119, 69, "I")
  );
}
function bridge(id) {
  let x =
    path("M22 68V22H126 M174 22H278V113H22V68H42 M136 68H176 M224 68H278 M150 68V79 M150 107V113") +
    source(150, 22) +
    meter(150, 93, "G") +
    resistor(200, 68, "R") +
    dot(22, 68) +
    dot(278, 68) +
    dot(150, 68) +
    path("M22 113H278", "var(--trace)") +
    path("M144 106l6 7 6-7") +
    text(79, 135, "ℓ") +
    text(218, 135, "100 − ℓ");
  if (id === 2) return x + resistor(65, 68, "R₁") + resistor(112, 68, "R₂");
  if (id === 3)
    return (
      x +
      path("M42 68V51H64 M112 51H136V85H112 M64 85H42V68") +
      resistor(88, 51, "R₁") +
      resistor(88, 85, "R₂", 20) +
      dot(42, 68) +
      dot(136, 68)
    );
  return x + path("M42 68H64 M112 68H136") + resistor(88, 68, "X");
}
function half() {
  return (
    path("M19 82V29H53 M101 29H158 M206 29H281V82H202 M174 82H19 M104 82V121H126 M174 121H204 M236 121H257V82") +
    source(77, 29) +
    resistor(182, 29, "R", 24) +
    meter(188, 82, "G") +
    dot(104, 82) +
    dot(257, 82) +
    resistor(150, 121, "S") +
    dot(204, 121) +
    dot(236, 121) +
    path("M204 121l29-12") +
    text(221, 101, "K")
  );
}
export function circuitSketch(id, trainer) {
  const drawing =
    id === 0 || id === 16 ? vi(id === 16, trainer) : [1, 2, 3].includes(id) ? bridge(id) : id === 4 ? half() : "";
  if (!drawing) return "";
  return `<svg viewBox="0 0 300 148" role="img" aria-label="Circuit schematic" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7">${drawing}</svg>`;
}
const expand = `<svg viewBox="0 0 18 18" width="15" height="15" stroke="currentColor" fill="none" stroke-width="1.5"><path d="M7 3H3v4m8-4h4v4M3 11v4h4m4 0h4v-4"/></svg>`;
export function reference(container, l, result, trainer) {
  const optics = !!result.optics && !$("lightStrip").hidden && l.chapter === "Optics";
  const figure = optics ? diagram(result) : circuitSketch(l.id, trainer);
  if (!figure) return;
  const label = optics
    ? result.optics.kind === "diffraction"
      ? "Fringe pattern"
      : "Ray diagram"
    : trainer ? (trainer.reverse ? "Reverse bias" : "Forward bias") + " circuit" : "Circuit diagram";
  const button = document.createElement("button");
  button.type = "button";
  button.id = "guideFigure";
  button.setAttribute("aria-label", "Open " + label.toLowerCase());
  button.innerHTML = `<span class="figureHead">${label}${expand}</span><span class="${optics ? "raySample" : "schematic"}">${figure}</span>`;
  container.append(button);
  button.onclick = () => {
    if (optics) return $("opticalDetail").click();
    show("Circuit diagram", "circuitReference");
    const key = trainer ? label + " · K — Power switch · R — Series protection · V — Voltmeter" :
      l.id === 4
        ? "R — Series resistance · G — Galvanometer · S — Shunt · K — Shunt key"
        : [1, 2, 3].includes(l.id)
          ? "R — Resistance box · G — Galvanometer · ℓ — Balance length (cm)"
          : (l.id === 16
              ? "Forward bias shown. Reverse the diode leads and switch to µA for reverse bias. "
              : "") + "K — Plug key · A — Ammeter · V — Voltmeter · Rh — Rheostat";
    content.innerHTML = `<h2>${l.title}</h2><div class="schematic">${figure}</div><p>${key}</p><div class="formula">${l.theory}</div>`;
    typeset(content.querySelector(".formula"),theory(l),l.theory);
    const wires = $("wiring").cloneNode(true);
    wires.removeAttribute("id");
    content.insertAdjacentHTML("beforeend", "<h3>Connections</h3>");
    content.append(wires);
  };
}
