import {gear,isAmmeter} from "./equipment.js";
import {measured,indication} from "./instruments.js";
export function observe(state,l,result){
 const observed=measured(state,result.out),data=a=>observed[a?.id]||{},guided=!!l;
  let readings = {};
  const find = (t) => state.parts.find((a) => a.type === t);
  const A = state.parts.find(a=>isAmmeter(a.type)),
    V = find("volt"),
    W = find("wire"),
    G = find("gal"),
    B = find("bridge"),
    box = find("box");
  if (A && V && W) {
    const i = data(A)["I (A)"],
      v = data(V)["V (V)"];
    Object.assign(readings, { "Current (A)": i, "Voltage (V)": v });
    if (i && Math.abs(i) > 1e-8) {
      readings["Resistance (Ω)"] = v / i;
      const d=find("gauge")?data(find("gauge"))["Diameter (mm)"]:W.p[1];
        const length=find("scale")?data(find("scale"))["Length (cm)"]:W.p[0];
        readings["ρ (µΩ m)"] = ((v / i) * Math.PI * (d / 2) ** 2 * 100) / length;
        readings["R/L (Ω/cm)"]=v/(i*length);
        readings["Diameter (mm)"]=d;
        readings["Length (cm)"]=length;
    }
  }
  if (B && G && box)
    Object.assign(readings, {
      "Balance (cm)": data(B)["Contact (cm)"],
      "Known (Ω)": box.p[0],
      "G (div)": data(G)["Deflection (div)"],
      "X at null (Ω)": (box.p[0] * data(B)["Contact (cm)"]) / (100 - data(B)["Contact (cm)"]),
    });
  if(guided&&[2,3].includes(l.id)&&B&&G&&box){
    const [r1,r2]=state.parts.filter(a=>a.type==="r").map(a=>a.p[0]);
    const expected=l.id===2?r1+r2:r1*r2/(r1+r2);
    const actual=readings["X at null (Ω)"];
    Object.assign(readings,{"Expected (Ω)":expected,"Difference (%)":100*Math.abs(expected-actual)/expected,"R₁ (Ω)":r1,"R₂ (Ω)":r2});
  }
  if(guided&&l.id===1&&W&&B&&G&&box){
    const X=readings["X at null (Ω)"];
    const d=find("gauge")?data(find("gauge"))["Diameter (mm)"]:W.p[1];
    const length=find("scale")?data(find("scale"))["Length (cm)"]:W.p[0];
    readings["ρ (µΩ m)"]=X*Math.PI*d*d*25/length;
    readings["Diameter (mm)"]=d;
    readings["Length (cm)"]=length;
  }
  if (guided && l.kind === "iv" && find("diode")) {
    const diode = data(find("diode"));
    const sign=Math.sign(diode["V (V)"]);
    const biasV=state.realistic&&V?sign*data(V)["V (V)"]:diode["V (V)"];
    const biasI=state.realistic&&A?sign*data(A)["I (A)"]:diode["I (A)"];
    readings={"Diode voltage (V)":biasV,"Diode current (mA)":1000*biasI,...(sign<0?{"Reverse current (µA)":1e6*biasI}:{"Forward current (mA)":1000*biasI}),...readings};
  }
  if (G && guided && find("dc")) {
    const [r, k] = G.p,
      I = 30 * k * 1e-6,
      S = find("shunt")?.p[0];
    if (l.kind === "half" && box && S) {
      const angle = data(G)["Deflection (div)"];
      const open = find("key")?.p[0];
      readings["Deflection (div)"] = angle;
      if (open) readings["Initial θ"] = angle;
      else {
        const before = state.rows.findLast((row) => row["Initial θ"]);
        if (before && Math.abs(2 * angle - before["Initial θ"]) <= (state.realistic?.75:.1)) {
          const resistance = (box.p[0] * S) / (box.p[0] - S);
          readings["G at half (Ω)"] = resistance;
          readings["k (µA/div)"] = (1e6 * find("dc").p[0]) / ((box.p[0] + resistance) * before["Initial θ"]);
        }
      }
    }
    if (l.kind === "convertA" && S) readings["Range (A)"] = I * (1 + r / S);
    if (l.kind === "convertV" && box) readings["Range (V)"] = I * (r + box.p[0]);
  }
  if (guided && l.kit.includes("cell") && A && find("cell")) {
    readings = {
      "Load current (A)": data(A)["I (A)"],
      "Terminal voltage (V)": data(find("cell"))["V (V)"],
      ...readings,
    };
  }
  if (guided && find("slab") && find("scope")) {
    const slab = find("slab"),
      depth = find("scope").p[0];
    readings = {
      "Thickness (cm)": slab.p[2],
      "Focus (cm)": depth,
      "Measured index": slab.p[2] / depth,
      ...readings,
    };
  }
  const optics=result.optics;
  if(optics?.kind==="train"&&optics.secondary?.parked){
    readings={"First image (cm)":optics.firstX/6,"Screen (cm)":optics.screen?.x/6,"Focus error (cm)":optics.focusError,...readings};
  }else if (find("concave") && find("convex") && find("screen")&&optics?.secondary?.type==="concave") {
    const lens=find("concave"),screen=find("screen");
    const x1=optics.mark??optics.firstX;
    const u2=(x1-lens.x)/6,v2=(screen.x-lens.x)/6;
    readings={
      "u₂ (cm)":u2,"v₂ (cm)":v2,
      "f₂ (cm)":1/(1/v2-1/u2),"L₂ (cm)":lens.x/6,"I₁ (cm)":x1/6,"I₂ (cm)":screen.x/6,
      "Focus error (cm)":optics.focusError,...readings,
    };
  }else if(find("vm") && find("convex")&&optics?.returning){
    const x1=optics.mark??optics.firstX,d=(x1-find("vm").x)/6;
    readings={
      "Distance (cm)":d,"Return error (cm)":optics.returnError,"f at return (cm)":d/2,
      "Mirror (cm)":find("vm").x/6,"I₁ (cm)":x1/6,"Needle (cm)":optics.source.x/6,
      "Lens (cm)":optics.primary.x/6,"Needle error (cm)":data(find("vm"))["Needle error (cm)"],...readings
    };
  }
  if (guided && find("pot") && V)
    readings = { "Length (cm)": find("pot").p[0], "Drop (V)": data(V)["V (V)"], ...readings };
  if (guided && find("transformer") && V && find("ac")) {
    const [np, ns] = find("transformer").p;
    readings = {
      "Ns / Np": ns / np,
      "Vs / Vp": data(V)["V (V)"] / data(find("ac"))["V (V)"],
      "Vs (V)": data(V)["V (V)"],
      ...readings,
    };
  }
  const read=(t,key)=>find(t)?data(find(t))[key]:undefined;
  const first=(values)=>{readings={...values,...readings}};
  if (guided && l.instrument && find(l.instrument)) {
    const fields=data(find(l.instrument));
    if(l.axes)first(Object.fromEntries([...l.axes,...Object.keys(fields)].map(k=>[k,fields[k]])));
    else first(fields);
  }
  if(A&&V&&!W&&!find("diode")&&!find("coil")&&!find("cell")){
    const I=data(A)["I (A)"],U=read("volt","V (V)");
    first({"Current (A)":I,"Voltage (V)":U,"Measured R (Ω)":U/I});
  }
  if(G&&guided&&["convertA","convertV"].includes(l.kind)){
    const units=l.kind==="convertA"?"A":"V",reference=l.kind==="convertA"?data(A)["I (A)"]:read("volt","V (V)");
    const converted=readings["Range ("+units+")"]*data(G)["Deflection (div)"]/30;
    first({["Reference ("+units+")"]:reference,["Converted ("+units+")"]:converted,"Error (%)":100*Math.abs((converted-reference)/reference)});
  }
  if(guided && l.kind==="half" && G && find("shunt")){
    const initial=state.rows.findLast(r=>r["Initial θ"])?.["Initial θ"];
    first({"Shunt (Ω)":find("shunt").p[0],"Deflection (div)":data(G)["Deflection (div)"],
      ...(initial?{"Half target (div)":initial/2}:{}),"Key open":find("key")?.p[0]});
  }
  if(find("ac")&&find("coil")){
    const coil=data(find("coil"));
    first({"Frequency (Hz)":find("ac").p[1],"Impedance (Ω)":coil["Z (Ω)"],"Current (A)":coil["I (A)"],"L (mH)":coil["L (mH)"],"DC resistance (Ω)":find("coil").p[2]});
  }
  if(find("slit")&&find("screen")){
    first({"Slit width (mm)":find("slit").p[0],"Central width (mm)":read("slit","Central width (mm)"),"Distance (cm)":read("slit","D (cm)")});
  }
  if(find("ldr")&&find("lamp")){
    first({"Distance (cm)":read("ldr","Distance (cm)"),...(A?{"Current (A)":data(A)["I (A)"]} : {}),"Resistance (Ω)":read("ldr","R (Ω)"),"Lamp (W)":find("lamp").p[0]});
  }
  if(find("scope")&&find("slab")&&state.realistic){
    readings["Focus (cm)"]=read("scope","Focus depth (cm)");
    readings["Measured index"]=readings["Thickness (cm)"]/readings["Focus (cm)"];
  }
  if(find("liquid")&&find("plane")){
    const liquid=data(find("liquid"));
    first({"Air (cm)":liquid["Air (cm)"],"Liquid (cm)":liquid["Liquid (cm)"],"Index":liquid.Index});
  }
  if(find("tg")&&find("compass")){
    const angle=read("tg","Angle (°)"),I=read("tg","Current (A)"),[N,r]=find("tg").p;
    first({"Current (A)":I,"Tangent angle (°)":angle,"Horizontal field (µT)":20*Math.PI*N*I/(r*Math.tan(angle*Math.PI/180)),"Compass (°)":read("compass","Angle (°)")});
  }
  if(find("ac")&&find("sono")&&find("mass")){
    first({"Mass (kg)":find("mass").p[0],...data(find("sono"))});
  }
  if(guided && l.id===29){
    const lenses=state.parts.filter(p=>p.type==="convex").sort((a,b)=>a.x-b.x);
    if(lenses.length===2)first({"Spacing (cm)":(lenses[1].x-lenses[0].x)/6,"F pair (cm)":data(lenses[1])["F pair (cm)"]});
  }
  if(find("screen") && !find("slit")){
    const o=find("convex")||find("cm");
    if(o && !find("vm")&&!find("concave")&&l?.id!==29){
      const u=data(o)["u (cm)"],v=Math.abs(o.x-find("screen").x)/6;
      if(optics?.virtual)first({"u (cm)":u,"v (cm)":optics.imageDistance,"Magnification":optics.magnification,"Virtual image":1});
      else if(data(find("screen"))["Virtual image"]==null && u>0&&v>0)first({"u (cm)":u,"v (cm)":v,"Measured f (cm)":u*v/(u+v),"1/u (cm⁻¹)":1/u,"1/v (cm⁻¹)":1/v,"Magnification":optics?.magnification,"Object (cm)":optics?.source?.x/6,"Optic (cm)":o.x/6,"Screen (cm)":find("screen").x/6});
    }
  }
  if(["prism","slab"].includes(optics?.kind)){
    const k=optics.primary.type,m=data(optics.primary);
    const focus=optics.kind==="prism"?["i (°)","Deviation (°)","e (°)","r₁ (°)","r₂ (°)","Index"]:["i (°)","r (°)","Shift (cm)"];
    first(Object.fromEntries(focus.map(field=>[gear[k].name+" · "+field,m[field]])));
  }
  if(guided&&l.id===19){
    const switches=state.parts.filter(a=>a.type==="switch");
    first({"Closed switches":switches.filter(a=>!a.p[0]).length,"Load (A)":-read("dc","I (A)")});
  }
  if(guided&&l.kind==="test"&&find("multi")){
    first({"Conduction (1=yes)":read("multi","OL")?0:1,"Forward drop (V)":read("multi","Drop (V)")??0});
  }
  if(guided&&l.kind==="identify")first({"Components":state.parts.length});
  const priority =
    "hollow liquid prism slab slit sono balls compass tg convex cm concave vm multi gal ldr coil pot volt amp wire".split(
      " ",
    );
  if(!guided){const main=state.parts.find(a=>gear[a.type].measure);if(main)first(data(main));}
  const sorted = [...state.parts].sort(
    (a, b) => (priority.indexOf(a.type) + 1 || 99) - (priority.indexOf(b.type) + 1 || 99),
  );
  for (const a of sorted) {
    const prefix =
      gear[a.type].name + (state.parts.filter((b) => b.type === a.type).length > 1 ? " " + (a.id + 1) : "");
    for (const [k, v] of Object.entries(data(a))) readings[prefix + " · " + k] = v;
    if (gear[a.type].group === "Optics") readings[prefix + " · X (cm)"] = a.x / 6;
    gear[a.type].settings.forEach(([key], i) => (readings[prefix + " · set " + key] = a.p[i]));
  }
  if(state.realistic)for(const a of state.parts){
    const info=indication(a,result.out[a.id]||{},state);
    if(info){
      readings[gear[a.type].name+" "+(a.id+1)+" · LC"]=info.step;
      readings[gear[a.type].name+" "+(a.id+1)+" · Zero offset"]=info.offset;
    }
  }
  for (const k in readings) if (!Number.isFinite(readings[k])) delete readings[k];
  return readings;
}
