import { gear,isAmmeter,currentFactor,currentUnit } from "./equipment.js";

export function nodes({ parts, wires }) {
  const map = {};
  for (const a of parts)
    gear[a.type].ports.forEach((_, i) => {
      const pin = a.id + "abcd"[i];
      map[pin] = pin;
    });
  for (const [a, b] of wires) {
    const old = map[b];
    for (const pin in map) if (map[pin] === old) map[pin] = map[a];
  }
  return map;
}

function eliminate(m) {
  const n = m.length;
  for (let i = 0; i < n; i++) {
    let pivot = i;
    for (let j = i + 1; j < n; j++) if (Math.abs(m[j][i]) > Math.abs(m[pivot][i])) pivot = j;
    [m[i], m[pivot]] = [m[pivot], m[i]];
    const row = m[i],
      d = row[i];
    for (let k = i; k <= n; k++) row[k] /= d;
    for (let j = 0; j < n; j++)
      if (j !== i) {
        const f = m[j][i];
        if (f) for (let k = i; k <= n; k++) m[j][k] -= row[k] * f;
      }
  }
  return m.map((row) => row[n]);
}

export function circuit(state, out, warnings) {
  const net = nodes(state),
    names = [...new Set(Object.values(net))];
  const n = names.length;
  const devices = state.parts.filter((a) => gear[a.type].ports.length);
  const ac = devices.find((a) => a.type === "ac" && !a.off),
    freq = ac?.p[1] || 0;
  const supplies = devices.filter((a) => ["dc", "ac", "cell", "battery"].includes(a.type) && !a.off);
  if(devices.some(a=>(a.type==="dc"||a.type==="ac")&&a.off)&&!supplies.length&&!devices.some(a=>a.type==="multi"&&[3,4,5].includes(a.p[0]))) warnings.push("Turn on the supply to power the circuit.");
  if (ac && supplies.some((a) => a.type !== "ac" || a.p[1] !== freq)) {
    warnings.push("Use one supply frequency at a time.");
    return;
  }
  const index = (a, s) => names.indexOf(net[a.id + s]);
  const on = new Set(),
    blown = new Set();
  const trainerDiode = state.trainer && devices.find(a => a.type === "diode");
  let junction = 0.62;
  const test = devices.find((a) => a.type === "multi" && [3, 4, 5].includes(a.p[0]));
  if (test && supplies.length) warnings.push("Remove supplies for resistance, diode or continuity tests.");
  // Real and imaginary halves of the AC nodal admittance matrix.
  for (let pass = 0; pass < 16; pass++) {
    const m = Array.from({ length: 2 * n }, (_, i) => {
      const row = new Float64Array(2 * n + 1);
      row[i] = 1e-13; // negligible leakage to reference for floating subcircuits
      return row;
    });
    const branches = [];
    function stamp(pins, g, b = 0, current = 0) {
      for (const [i, u] of pins) {
        for (const [j, v] of pins) {
          const f = u * v;
          m[i][j] += f * g;
          m[n + i][n + j] += f * g;
          m[i][n + j] -= f * b;
          m[n + i][j] += f * b;
        }
        m[i][2 * n] += u * current;
      }
    }
    for (const a of devices) {
      const {
        type: t,
        p: [v, w, z],
      } = a;
      let r = v,
        x = 0,
        e = 0;
      const left = index(a, "a"),
        right = index(a, "b");
      const branch = (i, j, R, X, E, pins="ab") => {
        const g = R / (R * R + X * X),
          b = -X / (R * R + X * X);
        stamp(
          [
            [i, 1],
            [j, -1],
          ],
          g,
          b,
          g * E,
        );
        branches.push({ a, i, j, g, b, E, pins });
      };
      if ((t==="dc"||t==="ac")&&a.off){
        out[a.id]={"V (V)":0,"I (A)":0};
        continue;
      }
      if (supplies.includes(a)) {
        e = v;
        r = t === "ac" ? 0.05 : w;
      }
      if (["key", "tap", "switch"].includes(t)) r = v ? 1e12 : 0.001;
      if (state.trainer && t === "rheo") r += 150; // fixed protection in series with 100 Ω
      if (t === "gal"&&devices.some(a=>a.type==="bridge"))r+=2000; // bridge protects the null detector
      if (isAmmeter(t) || t === "tg") r = 0.01;
      if (t === "volt") r = 1e8;
      if (t === "multi") {
        r = [1e8, 1e8, 0.01, 1e10, 1e10, 1000, 0.01][v];
        if (a === test && !supplies.length) {
          if (v === 5) e = 3;
          else
            stamp(
              [
                [left, 1],
                [right, -1],
              ],
              0,
              0,
              0.001,
            );
        }
      }
      if (t === "bridge" || t === "pot") {
        const total = t === "bridge" ? 10 : w;
        branch(left, right, Math.max(0.001, (total * v) / 100), 0, 0);
        branch(right, index(a, "c"), Math.max(0.001, total * (1 - v / 100)), 0, 0,"bc");
        continue;
      }
      if (t === "transformer") {
        stamp(
          [
            [left, 1],
            [right, -1],
          ],
          1e-6,
        );
        stamp(
          [
            [index(a, "c"), 1],
            [index(a, "d"), -1],
            [left, -w / v],
            [right, w / v],
          ],
          1e3,
        );
        if (!freq) warnings.push("Transformer requires AC.");
        continue;
      }
      if (t === "wire") r = (z * v) / 100 / (Math.PI * (w / 2) ** 2);
      if (t === "cap") {
        r = freq ? 0.01 : 1e12;
        x = freq ? -1e6 / (2 * Math.PI * freq * v) : 0;
      }
      if (t === "coil") {
        const L = 0.01 * (v / 500) ** 2 * (w ? 10 : 1);
        r = z;
        x = 2 * Math.PI * freq * L;
        out[a.id] = { "L (mH)": L * 1000, "Z (Ω)": Math.hypot(x, r) };
      }
      if (t === "diode" || t === "led") {
        if (freq) warnings.push("Use DC to model diode bias.");
        r = on.has(a) ? 2 : 1e7;
        if (on.has(a)) e = t === "led" ? 1.8 : 0.65;
        // Newton tangent to a silicon junction (nVT = 41 mV, Is = 1 nA)
        // with a 1 MΩ leakage path, visible on the trainer's 100 µA range.
        if (a === trainerDiode) {
          const exponential = 1e-9 * Math.exp(Math.min(25, junction / 0.041));
          r = 1 / (exponential / 0.041 + 1e-6);
          e = junction - r * (exponential - 1e-9 + junction * 1e-6);
        }
        if (v) {
          r = 1e12;
          e = 0;
        }
      }
      if (t === "ldr") {
        const lamp = state.parts.find((b) => b.type === "lamp");
        const d = lamp ? Math.max(1, Math.hypot(a.x - lamp.x, a.y - lamp.y) / 6) : 0;
        r = lamp ? Math.min(1e6, (50 * d * d) / lamp.p[0]) : 1e6;
        out[a.id] = { "Distance (cm)": d, "R (Ω)": r };
      }
      if (t === "bell") r = 30;
      if (t === "fuse") r = blown.has(a) ? 1e12 : 0.01;
      branch(left, right, r, x, e);
    }
    // Pin one reference in each galvanically isolated network.
    const roots = names.map((_, i) => i);
    function merge(i, j) {
      const old = roots[j];
      for (let k = 0; k < n; k++) if (roots[k] === old) roots[k] = roots[i];
    }
    for (const { i, j } of branches) merge(i, j);
    for (const a of devices)
      if (a.type === "transformer") {
        merge(index(a, "a"), index(a, "b"));
        merge(index(a, "c"), index(a, "d"));
      }
    for (const i of new Set(roots)) {
      m[i][i] += 1;
      m[i + n][i + n] += 1;
    }
    const V = eliminate(m);
    let changed = false;
    const issues = [];
    const currents={};
    for (const { a, i, j, g, b, E,pins } of branches) {
      const {
        type: t,
        p: [p, q],
      } = a;
      const u = V[i] - V[j],
        v = V[i + n] - V[j + n];
      const U = freq ? Math.hypot(u, v) : u;
      const I = freq ? Math.hypot(u - E, v) * Math.hypot(g, b) : (u - E) * g;
      const load=freq&&supplies.includes(a)?-I:I;
      for(const [port,current] of [[pins[0],load],[pins[1],-load]]){
        const pin=a.id+port;
        currents[pin]=(currents[pin]||0)+current;
      }
      let data = { "V (V)": U, "I (A)": I };
      if(t==="fuse")data["Open fuse"]=+blown.has(a);
      if(t==="bulb"||t==="bell")data["Power (W)"]=Math.abs(U*I);
      if (a === trainerDiode && !p) {
        if (Math.abs(u - junction) > 1e-8) {
          junction = Math.min(u, junction + 0.09);
          changed = true;
        }
      } else if (t === "diode" || t === "led") {
        const forward = !p && u > (t === "led" ? 1.8 : 0.65);
        if (on.has(a) !== forward) {
          changed = true;
          if (forward) on.add(a);
          else on.delete(a);
        }
      }
      if (t === "fuse" && Math.abs(I) > p && !blown.has(a)) {
        blown.add(a);
        changed = true;
      }
      if (blown.has(a)) issues.push("Fuse open · reduce load and reset by changing the circuit.");
      if (supplies.includes(a) && p > 0) {
        if (Math.abs(I) > 20 || Math.abs(U) < 0.1 * p)
          issues.push("Short circuit or excessive load. Check the supply leads.");
        else if (Math.abs(I) < 1e-9) issues.push("Open circuit · complete a conducting path.");
      }
      if (isAmmeter(t) || t==="volt"){
        const ammeter=isAmmeter(t),value=ammeter?I*currentFactor(t):U;
        data=ammeter?{["I ("+currentUnit(t)+")"]:value,"I (A)":I}:{"V (V)":U};
        if(value < -1e-7)issues.push(gear[t].name+" reversed · swap leads.");
        if(Math.abs(value)>p)issues.push(gear[t].name+" overload · increase range.");
      }
      if (t === "gal" && !devices.some(d=>d.type==="bridge") && (Math.abs(I) * 1e6) / q > 30.01)
        issues.push("Galvanometer overload · increase series resistance or adjust the shunt.");
      if (t === "gal") data = { "Deflection (div)": (I * 1e6) / q, "I (µA)": I * 1e6 };
      if (t === "multi") {
        if (p <= 2 || p === 6)
          data =
            p === 2 || p === 6
              ? { "I (A)": (p === 2) === !!freq ? I : 0 }
              : { "V (V)": (p === 1) === !!freq ? U : 0 };
        else if (supplies.length) data = {};
        else if (p === 5) data = U > 2.99 ? { OL: 1 } : { "Drop (V)": U };
        else data = U > 1e4 ? { OL: 1 } : p === 4 ? { "Continuity (1=yes)": +(U < 0.05) } : { "R (Ω)": U * 1000 };
      }
      if (t === "tg")
        data = {
          "Current (A)": I,
          "Angle (°)": (Math.atan((2 * Math.PI * 1e-7 * p * I) / (q / 100) / 3e-5) * 180) / Math.PI,
        };
      if (t === "bridge" || t === "pot") data = { "Contact (cm)": p };
      out[a.id] = t === "multi" ? data : { ...out[a.id], ...data };
    }
    if (!changed) {
      warnings.push(...issues);
      return leadCurrents(state.wires,currents);
    }
    if (pass === 15) warnings.push("Unstable diode network. Simplify the circuit.");
  }
}

// At each junction the sum of outgoing currents is zero. For redundant
// parallel ideal links a spanning tree gives one solution for the animation.
function leadCurrents(wires,loads){
  const neighbours=new Map(),seen=new Set(),values=wires.map(()=>0);
  wires.forEach(([a,b],i)=>{
    for(const [u,v,sign] of [[a,b,1],[b,a,-1]]){
      if(!neighbours.has(u))neighbours.set(u,[]);
      neighbours.get(u).push({v,sign,i});
    }
  });
  function visit(u){
    seen.add(u);
    let sum=loads[u]||0;
    for(const {v,sign,i} of neighbours.get(u)){
      if(seen.has(v))continue;
      const current=visit(v);
      values[i]=sign*current;
      sum+=current;
    }
    return sum;
  }
  for(const u of neighbours.keys())if(!seen.has(u))visit(u);
  return values;
}
