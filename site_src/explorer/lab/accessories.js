import { action, $ } from "./ui.js";
import { nameOf, gear, isAmmeter } from "./equipment.js";

// Shortcuts model physical actions on existing parts. The resulting settings
// and terminal pairs are identical to a manual edit and remain undoable.
export function reverseLeads(state, a, changeRange = false) {
  const plus = a.id + "a",
    minus = a.id + "b";
  state.wires = state.wires.map((w) => w.map((k) => (k === plus ? minus : k === minus ? plus : k)));
  const meter = state.parts.find((p) => isAmmeter(p.type));
  if (changeRange && meter) {
    meter.type = meter.type === "micro" ? "milli" : "micro";
    meter.p = gear[meter.type].settings.map((s) => s[1]);
    meter.zeroed = false;
  }
}
export function nextWire(state) {
  const wire = state.parts.find((a) => a.type === "wire");
  if (!wire) return;
  wire.p[2] = wire.p[2] === 0.55 ? 1.1 : 0.55;
}
export function accessoryControls({ state, a, panel, checkpoint, render, changeRange, exam, select }) {
  const find = (t) => state.parts.find((b) => b.type === t),
    wire = find("wire");
  const quick = (title, id, fn) => {
    action(
      panel,
      title,
      () => {
        checkpoint();
        fn();
        render();
      },
      "wide",
    ).id = id;
  };
  const link = (part, caption) => {
    if (!part) return;
    action(panel, caption || nameOf(part.type), () => select(part.id), "wide").id = "linkedInstrument";
  };
  if (["diode", "led"].includes(a.type) && state.wires.some((w) => w.some((p) => parseInt(p) === a.id)))
    quick("Swap leads", "reverseLeads", () => reverseLeads(state, a, changeRange));
  if (a.type === "wire") {
    const gauge = find("gauge"),
      scale = find("scale");
    if (gauge || scale)
      quick("Measure with gauge and scale", "measureWire", () => {
        if (gauge) gauge.p[0] = wire.p[1];
        if (scale) scale.p[0] = wire.p[0];
      });
    quick("Change wire material", "wireMaterial", () => nextWire(state));
  }
  if (a.type === "gauge" && wire) quick("Fit jaws to wire", "fitGauge", () => (a.p[0] = wire.p[1]));
  if (a.type === "scale" && wire) quick("Measure wire length", "fitScale", () => (a.p[0] = wire.p[0]));
  if (a.type === "pro") {
    const element = find("prism") || find("hollow") || find("slab");
    if (element) quick("Measure incidence", "proMeasure", () => (a.p[0] = element.p[0]));
  }
  if (a.type === "graph" || a.type === "data") action(panel, "Open graph", () => $("book").click(), "wide");
  if (a.type === "rod" && find("coil")) quick("Insert iron core", "insertCore", () => (find("coil").p[1] = 1));
  if (a.type === "wood" && find("coil")) quick("Remove iron core", "removeCore", () => (find("coil").p[1] = 0));
  if (a.type === "jockey") link(find("bridge"), "Slide jockey on bridge");
  if (a.type === "ins" || a.type === "tcore") link(find("coil") || find("transformer"), "Adjust turns");
  if (a.type === "supports" || a.type === "paper") link(find("sono"), "Adjust vibrating length");
  if (a.type === "pulley") link(find("mass"), "Change load");
  if (a.type === "sand") link(find("scope"), "Focus microscope");
  if (a.type === "holder") link(find("convex") || find("concave"));
  if (["pins", "board", "ray", "bench", "laser", "slit"].includes(a.type) && !exam) {
    action(panel, "Open ray diagram", () => $("opticalDetail").click(), "wide").id = "seeDiagram";
  }
}
