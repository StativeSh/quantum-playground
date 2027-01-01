import { measurements } from "./stations.js";
import { gear } from "./equipment.js";
import { circuit } from "./circuit.js";
import { connections, wireMessage } from "./connections.js";
import {simulateOptics} from "./optics.js";
const rad = Math.PI / 180;
export function simulate(state) {
  const { parts } = state,
    out = {},
    warnings = [],
    lines = [];
  const get = (t) => parts.find((a) => a.type === t);
  const flow=circuit(state, out, warnings) || [];
  for (const a of parts) {
    const {
      p: [v, w, z],
      type: t,
      id,
    } = a;
    if (!out[id]) out[id] = Object.fromEntries(gear[t].settings.map(([label], i) => [label, a.p[i]]));
    if (t === "wire") out[id]["R (Ω)"] = (z * v) / 100 / (Math.PI * (w / 2) ** 2);
    if (t === "sono" && get("mass")) {
      const hz = Math.sqrt((get("mass").p[0] * 9.8) / (w / 1000)) / ((4 * v) / 100);
      const drive = get("ac")?.p[1] || 0;
      out[id] = {
        "L (cm)": v,
        "AC resonance (Hz)": hz,
        "Relative amplitude":
          Math.abs(out[get("em")?.id]?.["I (A)"] || 0) > 1e-6 ? 1 / Math.hypot(1, (drive - hz) * 2) : 0,
      };
    }
    if (t === "balls")
      out[id] = {
        "Spacing (cm)": v,
        "Charge (nC)": ((1e9 * v) / 100) * Math.sqrt((0.0098 * w * Math.tan(Math.asin(v / (2 * z)))) / 8.988e9),
      };
    if (t === "compass" && get("mag")) {
      const m = get("mag"),
        x = (a.x - m.x) / 600,
        y = (a.y - m.y) / 600,
        r = Math.max(0.01, Math.hypot(x, y));
      const k = (1e-7 * m.p[0]) / r ** 3;
      const mx = -Math.cos(m.rotation * rad),
        my = -Math.sin(m.rotation * rad);
      const dot = (mx * x + my * y) / r ** 2;
      out[id] = {
        "Distance (cm)": r * 100,
        "Angle (°)": Math.atan2(k * (3 * x * dot - mx), 3e-5 - k * (3 * y * dot - my)) / rad,
      };
    }
  }
  const optics=simulateOptics(state,out,warnings,lines);
  measurements(parts,out);
  for (const data of Object.values(out))
    for (const k in data) {
      if (!Number.isFinite(data[k])) {
        delete data[k];
        warnings.push("Singular setting · vary separation or range.");
      } else if (Math.abs(data[k]) < 1e-9) data[k] = 0;
    }
  return { out, warnings: [...new Set(warnings)], lines,flow,optics };
}

// Match connectivity, allowing any wire routing within an equipotential node.
export function check(state, l, result, plan=connections(state,l)) {
  if (l.kind === "multi") {
    const meter = state.parts.find((a) => a.type === "multi");
    if (!meter || !state.parts.some((a) => a.type === "r")) return meter ? "Add Resistor" : "Add Multimeter";
    if (result.warnings.length) return result.warnings[0];
    const mode = meter.p[0];
    if ([1, 2].includes(mode) && !state.parts.some((a) => a.type === "ac"))
      return "Use AC supply for AC measurements.";
    if ([0, 6].includes(mode) && !state.parts.some((a) => ["dc", "battery", "cell"].includes(a.type)))
      return "Add DC supply";
    if(mode===5)return "Use a voltage, current, resistance or continuity range for the resistor.";
    if(plan.missing.length||plan.wrong.length||plan.needed.length)return wireMessage(state,plan);
    const data = result.out[meter.id];
    if (data.OL || (!Object.values(data).some(Boolean) && mode !== 4))
      return "Connect both probes. Use parallel for voltage and series for current.";
    return "";
  }
  if(plan.missing.length)return wireMessage(state,plan);
  if(result.warnings.some(w=>w.includes("reversed")||w.includes("Short circuit")))return result.warnings.find(w=>w.includes("reversed")||w.includes("Short circuit"));
  const problem=wireMessage(state,plan);
  if(problem)return problem;
  const {used}=plan;
  if(result.warnings.length)return result.warnings[0];
  if(l.kind==="rho"&&used[1].p[0])return "Close the plug key to measure current.";
  if(l.kind==="iv"&&used[4].p[0])return "Use a working diode for the I–V curve.";
  const read = (i, k) => result.out[used[i].id]?.[k];
  if(used.some(a=>["dc","ac","battery"].includes(a.type)&&a.p[0]===0))return "Set the supply above zero for a measurement.";
  if(l.kind==="iv"&&used[1].p[0])return "Close the plug key to measure current.";
  if(l.kind==="half"){
    const [dc,box,gal,shunt,key]=used;
    if(!key.p[0]){
      const previous=state.rows.findLast(row=>row["Initial θ"]>0);
      if(!previous)return "Open the shunt key and record the initial deflection first.";
      if(previous["Resistance box · set Resistance (Ω)"]!==box.p[0]||previous["DC supply · set Voltage (V)"]!==dc.p[0]||previous["Galvanometer · set Coil R (Ω)"]!==gal.p[0]||previous["Galvanometer · set µA / division"]!==gal.p[1])return "Keep the same supply, box and coil. Reopen the key and record a new initial deflection.";
      if(shunt.p[0]>=box.p[0])return "Use a shunt smaller than the series resistance.";
    }
  }
  if(l.instrument==="balance"&&Math.abs(read(0,"Imbalance (g)"))>0.051)return "Adjust the counterweight until the beam is level.";
  if(l.instrument==="fork"&&read(0,"Amplitude")<.9)return "Tune the fork and wire length for maximum amplitude.";
  if(l.instrument==="caliperBody"&&read(0,"Diameter (mm)")<=0)return "Set a positive opening for the sample.";
  if((l.id===11||l.id===9)&&used[2].parked)return "Focus the first image and insert the second element.";
  if(l.id===11&&!(read(2,"u₂ (cm)")>0&&read(2,"v₂ (cm)")>0))return "Insert the concave lens before the first image and refocus.";
  if(l.id===11){
    const {mark,firstX,secondary,screen}=result.optics;
    const x1=mark??firstX;
    if(!(secondary.x<x1 && x1<screen.x))return "Keep the concave lens before I₁ and focus the screen beyond I₁.";
  }
  if(l.id===9&&!(read(2,"Mirror to image (cm)")>0))return "Place the mirror between the convex lens and its original image.";
  if(l.id===1&&used[1].type==="wire"&&(used[1].p[1]!==used[6].p[0]||used[1].p[0]!==used[7].p[0]))return "Match gauge and scale to the wire dimensions.";
  if(l.kind==="bridge"){
    const X=used[1].type==="wire"?read(1,"R (Ω)"):used[1].p[0],Y=used[5]?.type==="r"?used[5].p[0]:null;
    const R=Y==null?X:l.nets.includes("1b5a")?X+Y:X*Y/(X+Y);
    const error=used[4].p[0]-100*R/(R+used[2].p[0]);
    if(Math.abs(error)>0.05001)return error<0?"Slide the jockey right to reduce the imbalance.":"Slide the jockey left to reduce the imbalance.";
  }
  if (l.kind === "repair" && used[1].p[0]) return "Close the key.";
  if (l.kind === "rho" && (used[4].p[1] !== used[6].p[0] || used[4].p[0] !== used[7].p[0]))
    return "Match gauge and scale to the wire dimensions.";
  if (l.kind === "test" && used[0].p[0] !== 5) return "Set the multimeter to diode mode.";
  if (l.kit.includes("ldr") && l.kit.includes("multi") && used[2].p[0] !== 3) return "Choose Ω on the multimeter.";
  if (l.kit.includes("sono") && read(2, "Relative amplitude") < 0.9)
    return "Tune wire length until vibration peaks.";
  for (const a of used) {
    const data = result.out[a.id];
    if (a.type==="slab"&&Math.abs(data?.["Focus error (cm)"])>.015)return "Adjust the microscope to within 0.01 cm of focus.";
    if (Math.abs(data?.["Focus error (cm)"]) > 0.5 && !l.kit.includes("vm"))
      return "Adjust focus until error is within 0.5 cm.";
    if (Math.abs(data?.["Return error (cm)"]) > 0.5) return "Adjust the object or mirror for coincidence.";
    if (data?.["Virtual image"] && !l.kit.includes("vm")&&l.kind!=="image")
      return "A virtual image cannot be projected. Move the object.";
  }
  return "";
}
