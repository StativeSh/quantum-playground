import {gear} from "./equipment.js";

const viva = {
  0:["The wire can be uneven. A mean diameter reduces sampling error.","It cancels the current flowing through the wire."],
  1:["For a given length error, the relative error in l/(100 − l) is smallest at the midpoint.","Only the centre of the wire conducts."],
  4:["It limits coil current and makes the deflection sensitive to the shunt.","It increases the current through the coil."],
  5:["It draws little current from the circuit under test.","It carries the entire load current."],
  6:["Most current bypasses the delicate moving coil.","It raises the voltage drop across the meter."],
  7:["Both polarities attract the wire. The force repeats each half-cycle.","The supply frequency doubles when loaded."],
  8:["A real object inside the focal distance gives an upright virtual image.","An object beyond twice the focal length gives a virtual image."],
  9:["It strikes the spherical surface normally and reflects back along the same line.","It strikes the mirror at a glancing angle."],
  11:["For an isolated concave lens and a real object, the image is always virtual.","The image is always real on a screen."],
  12:["At minimum deviation the incidence and emergence angles are equal.","Only when one face is at grazing incidence."],
  13:["Refraction makes the apparent depth smaller than the actual depth.","The slab physically lifts the mark."],
  14:["The gap forms a plano-concave liquid lens with negative power.","The gap forms a biconvex liquid lens."],
  15:["It establishes the reference plane for measuring apparent and real depths.","It doubles the refractive index."],
  16:["Reverse leakage is much smaller than typical forward current.","The reverse current is larger than forward current."],
  17:["Greater permeability increases inductance and hence AC reactance.","Inductance drops to zero."],
  18:["Other paths or external voltage can corrupt the meter reading.","An ohmmeter needs an external supply across its leads."],
  19:["Each lamp receives the supply voltage and can be switched independently.","Switching off one lamp should turn off all the others."],
  20:["The broken path stops steady current.","The current doubles."],
  21:["The voltage gradient stays constant for a uniform wire at fixed temperature.","Wire length changes the definition of voltage."],
  22:["Low meter resistance can lead to excessive current.","An ammeter has infinite input resistance."],
  23:["Diodes and LEDs have an anode and cathode.","Ordinary resistors conduct in only one direction."],
  24:["An open device or poor contact. Check the leads first.","A short circuit with zero resistance."],
  25:["Light generates additional mobile charge carriers.","The light removes all carriers."],
  26:["There is no lateral displacement when incidence is normal.","The shift equals the slab thickness."],
  27:["The first minimum satisfies sin θ = λ/a, so decreasing a increases θ.","A narrower slit shortens the wavelength."],
  29:["When thin lenses are in contact, the spacing term vanishes.","For any spacing, even when a real image lies between them."],
  30:["Open-circuit EMF, where load current is zero.","Short-circuit current."],
  32:["Oil has the higher index for the example liquids.","Water has the higher index for the example liquids."],
  33:["A changing flux induces secondary EMF.","Steady DC keeps changing the flux indefinitely."],
  34:["At a fixed prism angle, a higher index increases the minimum deviation.","The minimum deviation is independent of refractive index."],
  35:["The force gives the product of charges. Equal charges let us infer one magnitude.","Coulomb forces occur only between identical charges."],
  36:["More inductive reactance reduces the series current.","A larger reactance raises the current."],
  37:["The coil field is then perpendicular to Earth's horizontal field.","It cancels gravity."],
  38:["The slope of V versus I is resistance.","The slope of V versus I is conductance."],
  39:["Parallel branches add conductance and lower the equivalent resistance.","Series connection lowers the resistance."],
  42:["An inductor stores energy in a magnetic field around the winding.","The flat plates of a capacitor form a winding."],
  43:["Negative for light in air, since its focus is virtual.","Always positive."],
  44:["At fixed geometry and permeability the inductance quadruples.","The inductance halves."]
};
export function quiz(l){
 const [answer,other]=l.answer?[l.answer,l.other]:viva[({2:1,3:1,10:8,28:8,31:25,40:1,41:4,45:33})[l.id]??l.id];
 return {question:l.viva,answer,other};
}
export function caution(l){
 if(l.subject.startsWith("Chemistry"))return "Use the virtual samples only. Compare a blank and a control at the same temperature. Contamination, volume readings and an overshot endpoint can bias results.";
 if(l.chapter==="Optics")return "Align optical centres at the same height. Read positions at eye level. Parallax, a tilted element or a blurred image can shift the result. Never look into a laser.";
 if(l.kit.includes("sono"))return "Keep the vibration small and the string taut. Pulley friction, finite bridge width and a heavy rider shift resonance.";
 if(l.chapter==="Heat & fluids")return "Wait for steady readings. Avoid parallax at the meniscus. Heat exchange with the room and trapped air can change the result.";
 if(l.chapter==="Oscillations & sound")return "Keep amplitudes small and time several complete cycles. Reaction time and uncertain endpoints can affect the period.";
 if(l.subject==="Physics XI")return "Check zero and least count first. Align the scale with the measurement. Repeat to reduce parallax and rounding errors.";
 if(l.kit.includes("bridge"))return "Make brief contact with the jockey. Balance near 50 cm. Contact resistance and a non-uniform bridge wire shift the null.";
 if(!l.nets)return "Check the reference position. Repeat observations, vary one quantity at a time and keep the geometry fixed.";
 return "Open the key before rewiring. Check polarity, zero and range first. Lead resistance, meter loading and heating can bias readings.";
}

// Record controlled settings separately from readings. Noise, moving a label,
// deleting and re-adding an identical part or recalibrating cannot earn a trial.
function signature(l,state,row){
 const parts=state.parts.filter(a=>l.kit.includes(a.type));
 const find=t=>parts.find(a=>a.type===t);
 if(l.kind==="rho"||l.id===38)return [find("rheo")?.p[0],find("dc")?.p[0]].join("/");
 if(l.kind==="bridge")return String(find("box")?.p[0]);
 if(l.kind==="convertV")return String(find("dc")?.p[0]);
 if(l.kind==="convertA")return [find("dc")?.p[0],find("rheo")?.p[0]].join("/");
 if(l.kind==="iv")return [find("dc")?.p[0],Math.sign(row["PN diode · V (V)"]??row["Diode voltage (V)"])].join("/");
 if(l.kind==="half")return row["Initial θ"]?"initial":row["G at half (Ω)"]?"half":"adjusting";
 if(l.kind==="test")return row["Conduction (1=yes)"]?"pass":"block";
 if(l.kind==="pair")return (row["Measured R (Ω)"]>Math.max(...parts.filter(a=>a.type==="r").map(a=>a.p[0])))?"series":"parallel";
 if(l.id===53)return String(find("pendulum").p[1]);
 if(l.id===71||l.id===89)return String(find("mass").p[0]);
 if(l.instrument){
   const driver=find(l.instrument);
   const first=l.axes?.[0]??Object.keys(row)[0];
   if(l.kind==="kinetics"&&first!=="Temperature (°C)")return String(driver.p[0]);
   if(["thermometer","burette"].some(t=>l.kit.includes(t))&&["kinetics","neutral","acidbase","redox","crystal"].includes(l.kind))
     return String(find(l.kit.includes("burette")?"burette":"thermometer").p[0]);
   if(["functional","salt","food","element","ph","sample","caliperBody","glasswork","weigh","yield","balance","hydration","emulsion","sol"].includes(l.kind))
     return JSON.stringify([driver.p,...parts.filter(a=>["vernier","gauge"].includes(a.type)).map(a=>a.p)]);
   return String(row[first]);
 }
 if(l.id===19)return parts.filter(a=>a.type==="switch").map(a=>a.p[0]).join("");
 if([8,10,28].includes(l.id))return String(row["u (cm)"]);
 if(l.id===9)return String(find("convex").x-find("needle").x);
 if(l.id===11)return String(find("concave").x-find("convex").x)+"/"+(find("convex").x-find("candle").x);
 if(l.id===12||l.id===34)return String(find(l.id===12?"prism":"hollow").p[0]);
 if(l.id===27)return [find("laser").p[0],find("slit").p[0],find("screen").x-find("slit").x].join("/");
 if(l.id===29)return parts.filter(p=>p.type==="convex").map(a=>[a.x,a.p[0]].join("/")).join("/");
 if(l.id===21)return String(find("pot").p[0]);
 if([7,30,33,35,45].includes(l.id))return String(Object.values(row)[0]);
 if(l.id===26)return String(find("slab").p[0]);
 if(l.id===13)return String(find("slab").p[2]);
 if(l.id===14||l.id===15||l.id===32)return String(find("liquid").p[0]);
 if(l.id===25||l.id===31)return [row["Distance (cm)"],row["Lamp (W)"]].join("/");
 if(l.id===37)return [row["Compass (°)"],row["Current (A)"]].join("/");
 if(l.kind==="multi")return String(find("multi").p[0]);
 return JSON.stringify(parts.map(a=>[a.type,a.p,gear[a.type].group==="Optics"?a.x:0]));
}
export function trial(l,state,row){
 const wire=state.parts.find(a=>a.type==="wire");
 const group=l?.kind==="rho"&&wire?wire.p.join("/"):"";
 return {lesson:l?.id??-1,group,setting:l?signature(l,state,row):"",realistic:!!state.realistic};
}
export function target(l){
 return l.minimum??(l.kind==="identify"||l.kind==="repair"||l.id===20?1:l.kind==="rho"?6:l.kind==="iv"?6:l.kind==="half"||l.kind==="test"||l.kind==="pair"||[9,11,13,14,15,32].includes(l.id)?2:l.section.includes("Activities")?2:3);
}
export function progress(l,state){
 const trials=(state.trials||[]).filter(r=>r?.lesson===l.id);
 const unique=new Set(trials.map(r=>r.setting));
 let count=unique.size,need=target(l),hint="";
 if(l.kind==="rho"){
   const groups=[...new Set(trials.map(t=>t.group))];
   const sizes=groups.map(g=>Math.min(3,new Set(trials.filter(t=>t.group===g).map(t=>t.setting)).size));
   count=sizes.sort((a,b)=>b-a).slice(0,2).reduce((a,b)=>a+b,0);
   hint="Use three current settings per wire. Change material or dimensions for the second wire.";
 }else if(l.kind==="half"){
   count=Number(unique.has("initial"))+Number(unique.has("half"));
   hint="Record the open-key deflection, then record a matched half deflection with the key closed.";
 }else if(l.kind==="iv"){
   count=[1,-1].reduce((n,sign)=>n+Math.min(3,[...unique].filter(s=>s.endsWith("/"+sign)).length),0);
   hint=state.trainer?"Use three different dial settings in each bias direction.":"Record three supply settings in each bias direction. Reverse the diode only.";
 }else if(l.kind==="test")hint="Record both conducting and blocking behaviour.";
 else if(l.kind==="pair")hint="Record one series and one parallel arrangement.";
 else if(l.id===9)hint="Change the needle position for the second trial. Find the new I₁ before measuring again.";
 else if(l.id===11)hint="Change the lens separation and refocus for a second reading.";
 else if(l.id===12)hint="For a 60° glass prism try 35°, 40°, 45°, 49°, 55° and 60°. Look for the turn in the curve.";
 else if(l.kind==="bridge")hint="Change the known resistance and find a fresh null for each reading.";
 return {count:Math.min(need,count),need,ready:count>=need,hint:hint||"Change an experimental setting between readings."};
}
export function coaching(l,state,warning){
 const p=progress(l,state);
 if(warning)return warning;
 if(!p.ready)return l.method+" "+p.hint;
 if(!state.viva?.correct)return "Answer the viva question and explain your result.";
 return "Open Notebook to compare observations and write your conclusion.";
}

