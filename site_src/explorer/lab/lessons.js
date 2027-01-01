import { item } from "./equipment.js";
import {courses} from "./stations.js";
export const lessons = [];
let section = "A · Experiments";
function lesson(title, kit, nets, method, theory, viva, settings = {}, kind = "") {
  lessons.push({ section, title, kit: kit.split(" "), nets, method, theory, viva, settings, kind });
}
// Each space-separated net joins the listed device indices and port letters.
const vi = "0a1a 1b2a 2b3a 3b4a5a 0b4b5b";
const bridge = "0a1a4a 1b2a3a 2b4c0b 3b4b";
const balance = "Slide the jockey until G reads zero. Change the box and repeat. Keep the null near the centre.";
const nullLaw = "X = R l/(100 − l) at balance";
const nullQ = "Why is a balance near 50 cm preferable?";
lesson(
  "Resistivity of two wires by V–I graph",
  "dc key amp rheo wire volt gauge scale",
  vi,
  "Close the key. Measure each wire’s diameter and length. Vary the rheostat and plot voltage against current. Notebook groups the two wires automatically.",
  "ρ = slope × πd²/(4L)",
  "Why measure diameter at several points?",
  {},
  "rho",
);
lesson(
  "Wire resistance and resistivity by metre bridge",
  "dc wire box gal bridge jockey gauge scale",
  bridge,
  balance+" Measure wire diameter and length, then calculate resistivity from the balanced resistance.",
  nullLaw+" · ρ = Xπd²/(4L)",
  nullQ,
  { 1: [100, 0.5, 1.1], 2: [5.602254] },
  "bridge",
);
lesson(
  "Series resistance by metre bridge",
  "dc r box gal bridge r jockey",
  bridge.replace("1b", "1b5a 5b"),
  balance + " Compare with the sum.",
  "R = R₁ + R₂. " + nullLaw,
  nullQ,
  { 2: [20] },
  "bridge",
);
lesson(
  "Parallel resistance by metre bridge",
  "dc r box gal bridge r jockey",
  bridge.replace("1a", "1a5a").replace("1b", "1b5b"),
  balance + " Compare with reciprocal addition.",
  "1/R = 1/R₁ + 1/R₂. " + nullLaw,
  nullQ,
  { 2: [5] },
  "bridge",
);
lesson(
  "Galvanometer resistance by half deflection",
  "dc box gal shunt key",
  "0a1a 1b2a3a 3b4a 4b2b0b",
  "Open the key and note θ. Close it and tune the shunt S until θ halves. Use a large series R.",
  "G = RS/(R − S), k = E/[(R + G)θ]",
  "Why use a high series resistance?",
  { 1: [20000], 3: [49.875], 4: [1] },
  "half",
);
lesson(
  "Galvanometer to voltmeter",
  "dc box gal volt",
  "0a1a3a 1b2a 2b3b0b",
  "Choose a range V. Set series R for 30 divisions and compare at different voltages.",
  "R = V/(30k) − G",
  "Why must a voltmeter have high resistance?",
  { 1: [33283.33] },
  "convertV",
);
lesson(
  "Galvanometer to ammeter",
  "dc rheo amp gal shunt",
  "0a1a 1b2a 2b3a4a 3b4b0b",
  "Choose a range I. Set shunt S for 30 divisions. Vary resistance and compare meters.",
  "S = 30kG/(I − 30k)",
  "Why connect the shunt in parallel?",
  {},
  "convertA",
);
lesson(
  "AC frequency by sonometer",
  "ac em sono mass pulley supports paper",
  "0a1a 0b1b",
  "Adjust the bridges for maximum vibration. Repeat with another load. Use only simulated AC.",
  "f = √(mg/μ)/(4L) for twice-frequency attraction",
  "Why does the electromagnet pull twice per cycle?",
);
section = "B · Experiments";
const focus = "Slide the object along the rail. Bring the screen into focus, record u and v and repeat at three positions.";
const lens = "1/f = 1/v + 1/u using real distance magnitudes";
const imageQ = "When does the image become virtual?";
lesson("Concave mirror focal length", "candle cm screen bench", "", focus, lens, imageQ);
lesson(
  "Convex mirror focal length using a convex lens",
  "needle convex vm screen bench",
  "",
  "Lift the mirror and focus the needle image I₁ on the screen. Mark I₁, insert the mirror and slide it until the reflected spot returns to the needle. Repeat at another object distance.",
  "f = half the distance from mirror to original image at coincidence",
  "Why does a ray through the centre retrace its path?",
);
lesson("Convex lens focal length", "candle convex screen bench", "", focus + " Plot v against u.", lens, imageQ);
lesson(
  "Concave lens focal length using a convex lens",
  "candle convex concave screen bench",
  "",
  "Lift the concave lens and focus the screen. Mark I₁. Insert the concave lens before I₁ and refocus on I₂. Measure u₂ and v₂ to the right of the concave lens.",
  "1/f₂ = 1/v₂ − 1/u₂, where u₂ = L₂I₁ and v₂ = L₂I₂",
  imageQ,
);
const prism = "Trace the rays at several angles of incidence. Plot δ against i and bracket the lowest point. At minimum deviation, i = e.";
lesson(
  "Prism minimum deviation by i–δ graph",
  "ray prism board pins pro",
  "",
  prism,
  "n = sin[(A + Dmin)/2]/sin(A/2)",
  "When is the ray path symmetric?",
);
lesson(
  "Glass slab by travelling microscope",
  "scope slab sand",
  "",
  "Focus on the mark through the slab. Compare apparent depth to thickness. Avoid parallax.",
  "n = real depth / apparent depth",
  "Why does the mark appear raised?",
);
lesson(
  "Liquid index with convex lens",
  "needle convex plane liquid spher",
  "",
  "Compare coincidence in air and with liquid. Measure radius R with the spherometer. Avoid bubbles.",
  "n = 1 + R(1/f − 1/F)",
  "What shape does the liquid form?",
);
lesson(
  "Liquid index with concave mirror",
  "needle cm plane liquid",
  "",
  "Compare the centre of curvature in air and under a thin liquid layer. Keep the needle vertical.",
  "n ≈ R / apparent R for shallow liquid",
  "Why use the plane mirror as reference?",
);
lesson(
  "PN junction I–V curve in forward and reverse bias",
  "dc key amp rheo diode volt",
  vi,
  "Use mA for forward bias. Reverse the diode leads only, switch the current meter to µA and repeat. Keep a series resistor.",
  "I rises rapidly above the forward knee. Reverse leakage is small.",
  "Why use a microammeter in reverse bias?",
  { 0: [1], 3: [100] },
  "iv",
);
section = "A · Activities";
lesson(
  "Inductor impedance",
  "ac coil amp volt",
  "0a2a 2b1a3a 1b3b0b",
  "Compare DC resistance with AC impedance. Toggle the iron core.",
  "Z = √(R² + (2πfL)²)",
  "What changes when iron is inserted?",
);
lesson(
  "Using a multimeter",
  "dc r multi",
  "0a1a2a 0b1b2b",
  "Measure voltage across the load. Try AC, rewire in series for current and isolate the resistor for Ω or continuity.",
  "V = IR",
  "Why isolate components before testing?",
  {},
  "multi",
);
lesson(
  "Household lighting",
  "dc fuse switch bulb switch bulb switch bulb",
  "0a1a 1b2a4a6a 2b3a 4b5a 6b7a 3b5b7b0b",
  "Toggle each switch separately. Reduce fuse rating to investigate overload.",
  "I = I₁ + I₂ + I₃",
  "Why use parallel branches?",
);
lesson(
  "Assemble a circuit",
  "battery key amp r volt",
  "0a1a 1b2a 2b3a4a 3b4b0b",
  "Route current through the ammeter. Connect V across the load. Open the key before rewiring.",
  "R = V/I",
  "What happens with an open key?",
);
lesson(
  "Potential drop along a wire",
  "dc pot volt",
  "0a1a2a 1b2b 1c0b",
  "Move the sliding contact at constant current. Plot drop against length.",
  "V = Iρl/A",
  "Why keep current steady?",
);
lesson(
  "Correct a faulty circuit",
  "battery key amp r volt",
  "0a1a 1b2a 2b3a4a 3b4b0b",
  "Sketch the circuit in your notes. Correct reversed meter leads, then close the key.",
  "A in series, V in parallel",
  "Why should an ammeter never span a supply?",
  {},
  "repair",
);
section = "B · Activities";
lesson(
  "Identify components",
  "diode led r cap",
  "",
  "Compare polarity marks, bands and plates. Select each part to inspect it.",
  "A diode conducts mainly in one direction.",
  "Which components are polarised?",
  {},
  "identify",
);
lesson(
  "Test a diode or LED",
  "multi led",
  "0a1a 0b1b",
  "Use diode mode. Reverse the probes. Repeat with a PN diode and a broken device.",
  "Forward drop depends on material.",
  "What does OL in both directions suggest?",
  { 0: [5] },
  "test",
);
const light = [
  "Move the lamp and vary its power separately. Keep ambient light fixed.",
  "Illuminance ∝ P/d²",
  "Why does resistance fall in bright light?",
];
lesson("LDR and light intensity", "lamp ldr multi", "1a2a 1b2b", ...light, { 2: [3] });
lesson(
  "Lateral displacement",
  "ray slab pins board pro",
  "",
  "Vary incidence and compare the parallel outgoing beam. Trace the normals.",
  "d = t sin(i − r)/cos r",
  "What happens at normal incidence?",
);
lesson(
  "Single-slit diffraction",
  "laser slit screen",
  "",
  "Align source, slit and screen. Narrow the slit and measure the bright band. Never look into a laser.",
  "Central width ≈ 2λD/a",
  "Why does a narrower slit broaden the band?",
);
lesson(
  "Image nature and size",
  "candle convex screen bench",
  "",
  focus + " Repeat with a concave mirror or bring the object inside F to inspect a virtual image.",
  "|m| = |v/u|",
  imageQ,
  {},
  "image",
);
lesson(
  "Combine two lenses",
  "candle convex convex screen bench",
  "",
  "Choose powers and spacing for a target focal length. Check separation carefully.",
  "1/F = 1/f₁ + 1/f₂ − d/(f₁f₂)",
  "When can powers simply be added?",
);
section = "Projects";
lesson(
  "Cell EMF and internal resistance",
  "cell rheo amp volt",
  "0a1a3a 1b2a 2b0b3b",
  "Change the load. Plot terminal voltage against current for several cells.",
  "V = E − Ir",
  "What does the intercept measure?",
);
lesson("Photocurrent and distance", "lamp ldr dc amp", "2a1a 1b3a 3b2b", ...light);
lesson(
  "Water and oil indices",
  "needle convex plane liquid spher",
  "",
  "Compare effective focal lengths with water and oil. Use the same lens.",
  "n = 1 + R(1/f − 1/F)",
  "Which liquid has greater optical density?",
);
const transformer = [
  "ac transformer volt tcore ins",
  "0a1a 0b1b 1c2a 1d2b",
  "Change secondary turns, then primary turns. Compare voltages under negligible load.",
  "Vs/Vp = Ns/Np",
  "Why is AC necessary?",
];
lesson("Transformer turns ratio", ...transformer);
lesson(
  "Hollow prism with fluids",
  "ray hollow pro liquid",
  "",
  prism + " Repeat for different fluid indices.",
  "D = i + e − A",
  "How does index affect deviation?",
);
lesson(
  "Charge on pith balls",
  "balls stand scale",
  "",
  "Measure equilibrium separation for identical charged balls. Keep threads equal.",
  "q = r√(mg tan θ/kₑ)",
  "Why assume equal charges?",
);
lesson(
  "Self-inductance of a coil",
  "ac coil bulb amp",
  "0a1a 1b2a 2b3a 3b0b",
  "Change turns, core and frequency. Compare current and brightness.",
  "L ∝ μN², X = 2πfL",
  "Why does the lamp dim?",
);
lesson(
  "Earth’s magnetic field",
  "mag compass tg dc rheo",
  "3a4a 4b2a 2b3b",
  "Move the compass around the magnet. Compare tangent readings for different currents.",
  "Bₕ = μ₀NI/(2r tan θ)",
  "Why align the coil in the magnetic meridian?",
);
section = "Accessible practicals";
lesson(
  "Resistance per centimetre",
  "dc key amp rheo wire volt scale",
  vi,
  "Vary current. Divide the V–I slope by length in cm.",
  "R/l = V/(Il)",
  "What determines slope?",
);
lesson(
  "Series and parallel by Ohm’s law",
  "dc amp r r volt",
  "0a1a 1b2a4a 2b3a 3b0b4b",
  "Compare two resistors end to end and side by side.",
  "R = V/I",
  "Which combination has lower resistance?",
  {},
  "pair",
);
for (const i of [1, 4]) lessons.push({ ...lessons[i], section });
lesson(
  "Identify electronic parts",
  "diode coil r cap",
  "",
  "Inspect component names, shapes and settings with the keyboard.",
  "Coils store magnetic energy, capacitors store electric energy.",
  "Which component has a winding?",
  {},
  "identify",
);
lesson(
  "Compare lenses and mirrors",
  "convex concave cm vm",
  "",
  "Compare signed powers and change the focal lengths.",
  "Power = 1/f in metres",
  "What sign has a diverging lens?",
  {},
  "compare",
);
lesson(
  "Design an inductor",
  "coil wood ins rod",
  "",
  "Change the turns and insert the iron core using the coil controls.",
  "L = μN²A/l",
  "What happens when turns double?",
);
lesson("Step-up and step-down", ...transformer);

// Keep the original Class XII indices stable for locally saved notebooks.
for(const l of lessons)l.subject="Physics XII";
// The alternate accessible bridge task asks only for resistance.
lessons[40]={...lessons[40],title:"Resistance by metre bridge",kit:"dc wire box gal bridge jockey".split(" "),method:balance,theory:nullLaw};
lessons.push(...courses);
lessons.forEach((l,i)=>{
  l.id=i;
  l.chapter??=l.kit.some(t=>["convex","cm","prism","hollow","laser","slab"].includes(t))?"Optics":
    l.kit.some(t=>["led","ldr","diode"].includes(t))?"Electronics":
    l.kit.includes("sono")?"Oscillations & sound":l.kit.some(t=>["coil","mag","transformer","balls"].includes(t))?"Fields & induction":"Circuits";
  l.difficulty=l.section.includes("Projects")||l.kit.length>=7?"Advanced":l.kit.length<=3?"Starter":"Intermediate";
});
export function layout(l) {
  // Keep contacts and meter faces in reach. The bridge follows its circuit
  // diagram, with the null detector between the two resistance arms.
  const benchLayouts={
    bridge:[[375,101],[177,246],[596,246],[386,273],[384,459],[178,400],[104,510],[680,459]],
    half:[[129,125],[399,125],[653,211],[371,389],[625,422]],
    lights:[[108,178],[326,111],[502,111],[681,111],[502,281],[681,281],[502,456],[681,456]],
  };
  const arranged=benchLayouts[l.id===19?"lights":l.kind];
  const parts = l.kit.map((type, i) => {
    const a = item(l.kind==="iv"&&type==="amp"?"milli":type, i, 115 + (i % 4) * 187, 125 + Math.floor(i / 4) * 190);
    l.settings[i]?.forEach((v, j) => (a.p[j] = v));
    if(arranged){
       [a.x,a.y]=arranged[i];
       if(l.kind==="bridge"){
          if(type==="dc"||type==="wire")a.positiveLeft=true;
          if(type==="jockey") [a.x,a.y]=[594,430];
          if(type==="scale") [a.x,a.y]=[125,460];
          if(type==="gauge") [a.x,a.y]=[103,109];
          if(i===5&&type==="r") [a.x,a.y]=[119,420];
       }
       return a;
    }
    if(l.instrument){
      const cols=Math.min(3,l.kit.length);
      a.x=400+(i%cols-(cols-1)/2)*218;
      a.y=(l.kit.length>3?168:255)+Math.floor(i/cols)*212;
      return a;
    }
    if (l.nets === vi)
      [a.x, a.y] = [
        [155, 110],
        [410, 110],
        [660, 110],
        [660, 295],
        [400, 295],
        [400, 465],
        [130, 295],
        [130, 465],
      ][i];
    if (!l.nets && i < 5 && !["compare", "identify"].includes(l.kind)) {
      a.x = [80, 320, 560, 690, 150][i];
      a.y = 245;
      if (type === "bench" || i > 3) a.y = 435;

      if (
        [
          "board",
          "pins",
          "pro",
          "sand",
          "spher",
          "liquid",
          "plane",
          "pulley",
          "supports",
          "mass",
          "paper",
          "scale",
          "stand",
          "wood",
          "rod",
          "ins",
        ].includes(type)
      ) {
        a.x = 105 + i * 138;
        a.y = 425;
      }
      if (type === "cm" && l.kit.includes("screen")){a.x=380;a.p[0] = 16;}
      if(type==="bench"){a.x=400;a.y=355;}
      if(type==="screen"&&l.kit.includes("vm"))a.x=560;
      if(type==="prism"||type==="hollow"||type==="slab"&&l.kit.includes("ray"))a.x=385;
      if(type==="ray")a.x=110;
      if(l.kit.includes("ray")&&["board","pins","pro","liquid"].includes(type)){
         a.x=({board:114,pins:276,pro:443,liquid:160})[type];a.y=452;
      }
      if (type === "screen" && l.kit.includes("cm")) {
        a.x = 239;
      }
      if (type === "screen" && l.kit.includes("concave")) a.x = 620;
      if (type === "vm") {
        a.x = 440;
        a.p[0] = 10;
      }
      if (i === 2 && type === "concave") {
        a.x = 440;
        a.p[0] = 60;
      }
      if (i === 2 && type === "convex") {
        a.x = 440;
        a.p[0] = 60;
      }
      if (i === 3 && type === "screen" && l.kit[2] === "convex") a.x = 530;
      if (type === "needle" && l.kit.includes("liquid")) a.x = l.kit.includes("cm") ? 140 : 176;
    }
    return a;
  });
  const wires = [];
  if (l.nets)
    for (const net of l.nets.split(" ")) {
      const pins = net.match(/\d[a-d]/g);
      pins.slice(1).forEach((b, i) => wires.push([pins[i], b]));
    }
  return { parts, wires, rows: [], notes: "" };
}
