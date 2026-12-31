import { measurements } from "./stations.js";
import { gear } from "./equipment.js";
import { circuit } from "./circuit.js";
import { connections, wireMessage } from "./connections.js";
const rad = Math.PI / 180;
const dist = (a, b) => Math.abs(a.x - b.x) / 6;
const lenses = ["convex", "concave", "cm", "vm"];
const f = (a) => a.p[0] * (["concave", "vm"].includes(a.type) ? -1 : 1);

export function simulate(state) {
  const { parts } = state,
    out = {},
    warnings = [],
    lines = [];
  const get = (t) => parts.find((a) => a.type === t);
  const line = (x, y, X, Y, color = "#eb8832",virtual=false) => lines.push({ x, y, X, Y, color,virtual });
  const flow=circuit(state, out, warnings) || [];
  const source = get("candle") || get("needle"),
    screen = get("screen");
  const liquid = get("liquid"),
    scope = get("scope"),
    ray = get("ray");
  const optics = parts.filter((a) => lenses.includes(a.type)).sort((a, b) => a.x - b.x);
  for (const a of parts) {
    const {
      p: [v, w, z],
      type: t,
      id,
    } = a;
    if (!out[id]) out[id] = Object.fromEntries(gear[t].settings.map(([label], i) => [label, a.p[i]]));
    if (t === "wire") out[id]["R (Ω)"] = (z * v) / 100 / (Math.PI * (w / 2) ** 2);
    if (lenses.includes(t)) out[id] = { "Power (D)": 100 / f(a) };
    if (t === "prism" || t === "hollow" || t === "slab") {
      const n = t === "hollow" && liquid ? liquid.p[0] : w;
      const r = Math.asin(Math.sin(v * rad) / n);
      let dev = 0;
      if (t === "slab") {
        out[id] = {
          "i (°)": v,
          "r (°)": r / rad,
          "Shift (cm)": (z * Math.sin(v * rad - r)) / Math.cos(r),
          "Depth (cm)": z / n,
        };
        if (scope) out[id]["Focus error (cm)"] = scope.p[0] - z / n;
      } else {
        const s = n * Math.sin(z * rad - r);
        if (Math.abs(s) > 1) {
          warnings.push("Total internal reflection · change incidence.");
          continue;
        }
        dev = v + Math.asin(s) / rad - z;
        out[id] = { "i (°)": v, "Deviation (°)": dev, Index: n };
      }
      if (ray) {
        if (ray.x >= a.x || Math.abs(ray.y - a.y) > 25)
          warnings.push("Place the ray box to the left and align its centre.");
        line(ray.x, ray.y, a.x, a.y);
        const offset = (out[id]["Shift (cm)"] || 0) * 6;
        line(a.x, a.y, a.x + 40, a.y + offset);
        line(a.x + 40, a.y + offset, a.x + 400 * Math.cos(dev * rad), a.y + offset + 400 * Math.sin(dev * rad));
      }
    }
    if (t === "slit" && screen && get("laser")) {
      const laser = get("laser"),
        D = dist(a, screen);
      if(screen.x<=a.x || laser.x>=a.x || Math.abs(laser.y-a.y)>20 || Math.abs(screen.y-a.y)>20 || [a,screen,laser].some(p=>p.rotation%180)){
        warnings.push("Align laser → slit → screen. Keep their centres level.");
        continue;
      }
      const width = (2 * laser.p[0] * 1e-6 * D * 10) / v;
      out[id] = { "D (cm)": D, "Central width (mm)": width };
      line(laser.x, laser.y, a.x, a.y, "#f34c46");
      for (let j = -4; j <= 4; j++) line(a.x, a.y, screen.x, a.y + j * width * 5, "#ef5546");
    }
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
  if (source && optics.length > 2) warnings.push("Use at most two powered optical elements.");
  if (source && optics.length) {
    const [a, b] = optics,
      u = (a.x - source.x) / 6,
      F = f(a);
    if (optics.some((optic) => optic.rotation % 180)) warnings.push("Keep the optical axis horizontal.");
    if (u <= 0 || Math.abs(a.y - source.y) > 24) warnings.push("Place the object left of the optic on its axis.");
    else if (Math.abs(u - F) < 1e-7) warnings.push("Parallel rays · image at infinity.");
    else {
      const v = 1 / (1 / F - 1 / u),
        mirror = ["cm", "vm"].includes(a.type);
      let X = a.x + 6 * v * (mirror ? -1 : 1),
        M = -v / u;
      const h = (source.p[0] || 5) * 6;
      out[a.id] = { "u (cm)": u, "v (cm)": v, Magnification: M, "f (cm)": F };
      const points = [a.y - h, a.y];
      for (const y of points) line(source.x, source.y - h, a.x, y);
      let last = a;
      if (b && !mirror) {
        const d = dist(a, b),
          s = d - v;
        if (Math.abs(a.y - b.y) > 24) warnings.push("Align the optical elements.");
        if (b.type === "vm") {
          out[b.id] = { "Mirror to image (cm)": -s, "Return error (cm)": -s + 2 * f(b) };
        }
        if (Math.abs(s) < 1e-8 || Math.abs(s - f(b)) < 1e-8) warnings.push("Change the lens separation.");
        else {
          const v2 = 1 / (1 / f(b) - 1 / s);
          for (let i = 0; i < 2; i++) {
            const y = points[i] + ((a.y - M * h - points[i]) * d) / v;
            line(a.x, points[i], b.x, y);
            points[i] = y;
          }
          last = b;
          M *= -v2 / s;
          X = b.x + 6 * v2 * (b.type === "vm" ? -1 : 1);
          out[b.id] = { ...out[b.id], "v₂ (cm)": v2, "u₂ (cm)": s, "F pair (cm)": (F * f(b)) / (F + f(b) - d) };
        }
      }
      const direction=["cm","vm"].includes(last.type)?-1:1;
      const virtual=(X-last.x)*direction<0;
      for (const y of points){
        line(last.x,y,X,a.y-h*M,"#cc5c14",virtual);
        if(virtual){
          const length=direction*300;
          line(last.x,y,last.x+length,y+(a.y-h*M-y)*length/(X-last.x));
        }
      }
      if (screen) {
        const real = (X - last.x) * (["cm", "vm"].includes(last.type) ? -1 : 1) > 0;
        out[screen.id] = real
          ? { "Focus error (cm)": (screen.x - X) / 6, "Image height (cm)": (M * h) / 6 }
          : { "Virtual image": 1 };
        if (Math.abs(screen.y - a.y) > 30) warnings.push("Move the screen onto the axis.");
      }
      if (liquid && get("plane")) {
        lines.length=0;
        const [l, s] = get("spher")?.p || [3, 0.375],
          R = (l * l) / (0.6 * s) + s / 20;
        const target = mirror ? (2 * F) / liquid.p[0] : 1 / (1 / F - (liquid.p[0] - 1) / R);
        // Show the rays travelling towards and back from the reflecting assembly.
        for(const sign of [-1,1]){
          const y=a.y+sign*26;
          line(source.x,source.y,a.x,y);
          line(a.x,y,source.x,source.y+sign*(u-target)*4,"#11847b");
        }
        out[liquid.id] = {
          "Air (cm)": mirror ? 2 * F : F,
          "Liquid (cm)": target,
          "Return error (cm)": u - target,
          Index: liquid.p[0],
        };
      }
    }
  }
  measurements(parts,out);
  for (const data of Object.values(out))
    for (const k in data) {
      if (!Number.isFinite(data[k])) {
        delete data[k];
        warnings.push("Singular setting · vary separation or range.");
      } else if (Math.abs(data[k]) < 1e-9) data[k] = 0;
    }
  return { out, warnings: [...new Set(warnings)], lines,flow };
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
    if (Math.abs(data?.["Focus error (cm)"]) > 0.5 && !l.kit.includes("vm"))
      return "Adjust focus until error is within 0.5 cm.";
    if (Math.abs(data?.["Return error (cm)"]) > 0.5) return "Adjust the object or mirror for coincidence.";
    if (data?.["Virtual image"] && !l.kit.includes("vm"))
      return "A virtual image cannot be projected. Move the object.";
  }
  return "";
}
