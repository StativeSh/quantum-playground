import "./mechanics.js";
import "./chemistry.js";
import {stations} from "./stations.js";
// Settings are [label, default, minimum, maximum, increment, optional names].
export const gear = {};
export const nameOf = type => gear[type].name;
export const choice = (label, ...names) => [label, 0, 0, names.length - 1, 1, names];
const ohms = ["Resistance (Ω)", 10, 0.01, 100000, 0.01];
const volts = ["Voltage (V)", 6, 0, 30, 0.1];
const hz = ["Frequency (Hz)", 50, 1, 500, 1];
const turns = ["Turns", 500, 10, 2000, 10];
const core = choice("Core", "Air", "Iron");
const closed = choice("Key", "Closed", "Open");
const length = ["Length (cm)", 100, 1, 200, 1];
const diameter = ["Diameter (mm)", 0.5, 0.01, 5, 0.01];
const focal = ["Focal length magnitude (cm)", 20, 2, 100, 0.5];
const index = ["Refractive index", 1.5, 1, 2, 0.01];
const angle = ["Incidence (°)", 45, 0, 89, 0.5];
let group = "Electricity";
function add(key, name, icon, ...settings) {
  gear[key] = { name, icon, group, settings, ports: group === "Electricity" ? ["+", "−"] : [] };
}
add("dc", "DC supply", "power", volts, ["Internal R (Ω)", 0.1, 0.01, 10, 0.01]);
add("key", "Plug key", "key", closed);
add("amp", "Ammeter", "A", ["Range (A)", 2, 0.01, 20, 0.01]);
add("milli","Milliammeter","A",["Range (mA)",50,1,500,1]);
add("micro","Microammeter","A",["Range (µA)",1,0.1,500,0.1]);
export const currentFactor=type=>type==="micro"?1e6:type==="milli"?1e3:1;
export const isAmmeter=type=>["amp","milli","micro"].includes(type);
export const currentUnit=type=>type==="micro"?"µA":type==="milli"?"mA":"A";
add("volt", "Voltmeter", "V", ["Range (V)", 10, 0.1, 50, 0.1]);
add("rheo", "Rheostat", "coil", ["Resistance (Ω)", 15, 0.1, 100, 0.1]);
add("wire", "Resistance wire", "wire", length, diameter, ["Resistivity (µΩ m)", 1.1, 0.01, 2, 0.01]);
add("r", "Resistor", "resistor", ohms);
add("gal", "Galvanometer", "G", ["Coil R (Ω)", 50, 1, 200, 1], ["µA / division", 10, 1, 100, 1]);
add("box", "Resistance box", "box", ohms);
add("bridge", "Metre bridge", "scale", ["Jockey (cm)", 50, 0.1, 99.9, 0.1]);
gear.bridge.ports = ["L", "J", "R"];
add("shunt", "Shunt", "resistor", ["Resistance (Ω)", 0.015, 0.001, 500, 0.001]);
add("ac", "AC supply", "power", volts, hz);
add(
  "cell",
  "Cell",
  "cell",
  ["EMF (V)", 1.5, 0.1, 3, 0.05],
  ["Internal R (Ω)", 1, 0.1, 10, 0.1],
  choice("Type", "Leclanché", "Daniell"),
);
add("battery", "Battery", "cell", volts, ["Internal R (Ω)", 0.5, 0.1, 10, 0.1]);
add("multi", "Multimeter", "M", choice("Mode", "DC V", "AC V", "AC A", "Ω", "Continuity", "Diode", "DC A"));
add("switch", "Switch", "key", closed);
add("tap", "Tapping key", "key", closed);
add("bulb", "Bulb", "bulb", ["Resistance (Ω)", 20, 1, 100, 1]);
add("fuse", "Fuse", "resistor", ["Limit (A)", 2, 0.1, 20, 0.1]);
add("pot", "Potentiometer", "scale", ["Contact (cm)", 50, 0, 100, 1], ohms);
gear.pot.ports = ["L", "J", "R"];
add("diode", "PN diode", "diode", choice("Condition", "Working", "Broken"));
add("led", "LED", "led", choice("Condition", "Working", "Broken"));
add("ldr", "LDR", "ldr");
add("cap", "Capacitor", "cap", ["Capacitance (µF)", 100, 1, 1000, 1]);
add("coil", "Inductor", "coil", turns, core, ohms);
add("bell", "Electric bell", "bell");
add(
  "transformer",
  "Transformer",
  "transformer",
  ["Primary turns", 500, 10, 2000, 10],
  ["Secondary turns", 250, 10, 2000, 10],
);
gear.transformer.ports = ["P+", "P−", "S+", "S−"];
add("tg", "Tangent galvanometer", "compass", ["Turns", 10, 1, 100, 1], ["Radius (cm)", 10, 1, 50, 1]);
add("em", "Electromagnet", "coil", ohms);
group = "Optics";
add("candle", "Candle", "candle", ["Height (cm)", 5, 1, 15, 1]);
add("convex", "Convex lens", "convex", focal);
add("concave", "Concave lens", "concave", focal);
add("cm", "Concave mirror", "cm", focal);
add("vm", "Convex mirror", "vm", focal);
add("plane", "Plane mirror", "plane");
add("screen", "Screen", "screen");
add("bench", "Optical bench", "scale");
add("needle", "Object needle", "needle");
add("prism", "Glass prism", "prism", angle, index, ["Apex (°)", 60, 10, 80, 1]);
add("hollow", "Hollow prism", "prism", angle, ["Fluid index", 1.33, 1, 1.6, 0.01], ["Apex (°)", 60, 10, 80, 1]);
add("slab", "Glass slab", "slab", angle, index, ["Thickness (cm)", 3, 1, 10, 0.1]);
add("scope", "Travelling microscope", "scope", ["Focus depth (cm)", 2, 0, 12, 0.01]);
add("liquid", "Liquid vessel", "liquid", ["Index · water 1.33 / oil 1.47", 1.33, 1, 1.6, 0.01]);
add("lamp", "Lamp", "bulb", ["Power (W)", 60, 1, 200, 1]);
add("ray", "Ray box", "power");
add("laser", "Laser", "laser", ["Wavelength (nm)", 650, 400, 750, 1]);
add("slit", "Single slit", "slit", ["Width (mm)", 0.1, 0.01, 1, 0.01]);
group = "Waves & fields";
add(
  "sono",
  "Sonometer",
  "wire",
  ["Vibrating length (cm)", 50, 5, 150, 0.1],
  ["Linear mass (g/m)", 0.98, 0.1, 5, 0.01],
);
add("mass", "Slotted weights", "mass", ["Mass (kg)", 1, 0.05, 5, 0.05]);
add("mag", "Bar magnet", "mag", ["Moment (A m²)", 0.2, 0.01, 2, 0.01]);
add("compass", "Compass", "compass");
add(
  "balls",
  "Pith balls",
  "balls",
  ["Separation (cm)", 5, 1, 18, 0.1],
  ["Mass (g)", 0.5, 0.1, 5, 0.1],
  ["Thread (cm)", 20, 10, 50, 1],
);
group = "Tools";
add("gauge", "Screw gauge", "gauge", diameter);
add("vernier", "Vernier callipers", "gauge", ["Opening (mm)", 10, 0, 150, 0.1]);
add("scale", "Metre scale", "scale", length);
add("pro", "Protractor", "pro", angle);
add("spher", "Spherometer", "needle", ["Leg spacing (cm)", 3, 1, 5, 0.1], ["Sag (mm)", 0.375, 0.1, 2, 0.001]);
for (const [key, name, icon] of [
  ["jockey", "Jockey", "needle"],
  ["pulley", "Pulley", "wheel"],
  ["supports", "Movable bridges", "stand"],
  ["stand", "Retort stand", "stand"],
  ["holder", "Lens holder", "stand"],
  ["clamp", "Clamp", "gauge"],
  ["pins", "Optical pins", "needle"],
  ["board", "Drawing board", "screen"],
  ["graph", "Graph paper", "grid"],
  ["rod", "Iron rod", "mag"],
  ["wood", "Wooden cylinder", "cell"],
  ["ins", "Insulated wire", "coil"],
  ["tcore", "Transformer core", "transformer"],
  ["paper", "Paper rider", "grid"],
  ["sand", "Marking powder", "liquid"],
])
  add(key, name, icon);
Object.assign(gear, stations);
export function item(type, id, x, y) {
  return { type, id, x, y, rotation: 0, p: gear[type].settings.map((s) => s[1]) };
}

// Describe what is adjustable and which accessories belong to a larger assembly.
const instructions = {
  dc: "Turn the rim or drag the centre up and down. Hold Shift for fine control. The red switch toggles power.",
  ac: "Turn the rim or drag the centre to change RMS voltage. Use the red switch to turn the supply on and off.",
  key: "Open to disconnect the path. Close to let current flow.",
  amp: "Connect in series. Start with a high current range.",
  milli:"A sensitive series meter for small currents. Use it in the forward bias experiment.",
  micro:"Use this sensitive range for reverse leakage only. Switch back to a higher range before forward bias.",
  volt: "Connect across the component. Choose a range above the expected voltage.",
  rheo: "A sliding contact changes the series resistance and controls current.",
  wire: "Choose the material resistivity, diameter and measured length.",
  gal: "Zero indicates a balanced bridge. The scale extends to 30 divisions either way.",
  box: "Turn a dial or click it to increase one digit. Shift-click to turn back. Enter fractional ohms below.",
  bridge:
    "Fit the unknown and known resistors across the supply. Connect G between their junction and J. Slide the jockey here. The null detector has a 2 kΩ protection resistor.",
  jockey: "Drag the metal tip onto the bridge wire and slide it along the scale. Shift-drag the mounted slider for fine adjustment.",
  shunt: "Turn the shunt box dials or click a digit to change resistance. Shift-click to step back. The box is connected across the galvanometer.",
  multi:
    "Use voltage mode in parallel or current mode in series. Remove supplies for diode, continuity and resistance tests.",
  pot: "Connect L and R to a source. Measure L to J while moving the contact.",
  diode: "Anode at + and cathode at −. The model has a 0.65 V knee and 2 Ω forward slope resistance.",
  led: "An LED glows under forward bias. The model uses a 1.8 V knee.",
  ldr: "Move a lamp nearer to lower resistance. The lamp has an inverse-square illumination model.",
  coil: "Choose the winding and core here. The model uses 10 mH at 500 turns in air and a tenfold iron-core factor.",
  transformer: "Connect AC to P and measure S. The model assumes ideal coupling.",
  tg: "Single circular coil in a horizontal Earth field of 30 µT.",
  em: "Use AC to drive the sonometer at twice the supply frequency.",
  screen: "Slide along the optical axis to minimise focus error.",
  bench: "Horizontal scale for the optical layout. Six position units represent one centimetre.",
  plane: "Reference mirror for the return-image liquid experiments.",
  liquid: "Set the liquid index for an immersed mirror, lens or hollow prism.",
  lamp: "Move relative to an LDR. Change power to vary the incident light.",
  ray: "Align with a prism or slab. Set incidence on the optical element.",
  slit: "Move the screen and change width to study diffraction.",
  sono: "Adjust bridge separation and linear density here. Attach slotted weights for tension.",
  mass: "The suspended load sets the tension in the sonometer.",
  mag: "Horizontal dipole. Move a compass around it to sample field directions.",
  balls: "Set thread length and equilibrium separation to infer equal charges.",
  scope: "Set the focus depth to match the apparent depth through a slab.",
  spher: "Use the leg spacing and central sag to determine the radius of the lens.",
  gauge: "Drag the thimble vertically to adjust the opening. Hold Shift for fine adjustment.",
  vernier:"Drag the moving jaw to adjust the opening. The vernier resolves 0.1 mm.",
  pro:"Read the incident angle against the normal to the glass.",
  prism:"Set incidence, glass index and apex angle. Use Ray diagram to follow the normal at each face.",
  convex:"Slide on the optical rail. Parallel rays converge at the far focus.",
  concave:"A diverging lens spreads parallel rays. A converging incident beam can still form a real image.",
  vm:"Place the mirror in the converging beam. Adjust it until the return rays retrace the incident paths.",
  cm:"The reflecting side faces left. Keep the screen on the same side as the object.",
  scale: "Measure the length of the sample in centimetres.",
  graph: "Use Notebook to plot recorded readings and fit a straight line.",
  rod: "Select Inductor and change its core setting to Iron.",
  ins: "Use the winding controls on the coil or transformer to choose the turns.",
  supports: "Select Sonometer to adjust the distance between bridges.",
  tcore: "The transformer model includes an ideal closed core.",
  paper: "The rider indicates resonance. Read Relative amplitude on the sonometer.",
  pulley: "The ideal pulley transfers the weight of the load to the string.",
};
for (const [key, g] of Object.entries(gear)) {
  g.description = g.description ||
    instructions[key] ||
    (g.ports.length
      ? "Connect the two terminals in a circuit and inspect the readings."
      : g.settings.length
        ? "Select a setting below, then observe how the readings change."
        : "This accessory marks the setup. Its position does not change the calculation.");
}
