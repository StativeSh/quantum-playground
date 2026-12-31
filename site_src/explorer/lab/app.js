import {setupPairing} from "./peers.js";
import {setupClass} from "./classroom.js";
import {createTutor} from "./tutor.js";
import {setupExam} from "./exam.js";
import {notebook} from "./notebook.js";
import {tr,read,write,modal,show,notify,content,initUI,panel,surface,action,storageWarning,fmt} from "./ui.js";
import {advice,titleOf,t,nameOf,translateUI} from "./locale.js";
import {connections} from "./connections.js";
import {guide,dashboard,track} from "./guide.js";
import {trial} from "./learning.js";
import {observation} from "./chemistry.js";
import {defs} from "./faces.js";
import {indication,measured,dialSvg,scaleSpec} from "./instruments.js";
import {observe} from "./observations.js";
import { $ } from "../core.js";
import { gear, item } from "./equipment.js";
import { lessons, layout } from "./lessons.js";
import { art } from "./art.js";
import { simulate, check } from "./physics.js";

document.body.insertAdjacentHTML("afterbegin",defs);
initUI();translateUI();
const tile=surface();
$("stage").style.setProperty("--maple","url("+tile.toDataURL("image/jpeg",.9)+")");
const icons = {
 timer:"M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 10v5l3 1M9 2h6M17 7l3-3",
 people:"M16 20v-2q0-5-7-5t-7 5v2M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M17 4q5 3 0 6m1 4q4 0 4 6",
 settings:"M3 6h11m4 0h3M3 12h3m4 0h11M3 18h11m4 0h3M14 4h4v4h-4zM6 10h4v4H6zM14 16h4v4h-4z",
 full:"M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6",
 spark:"M10 4Q9 13 2 14q7 0 8 8 1-8 8-8-7-1-8-10ZM18 2v7m-3-3h6",

  cube: "M12 2 2 7v10l10 5 10-5V7ZM2 7l10 5 10-5M12 12v10",
  book: "M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15",
  save: "M4 3h13l4 4v14H3V3ZM8 3v6h8V3M7 21v-8h10v8",
  folder: "M2 5h8l2 3h10v12H2Z",
  notes: "M5 3h15v18H5ZM2 7h5M2 12h5M2 17h5M10 8h6M10 12h6",
  list: "M3 5h1m4 0h13M3 12h1m4 0h13M3 19h1m4 0h13",
  undo: "M9 4 3 10l6 6M3 10h11q7 0 7 9",
  redo: "M15 4l6 6-6 6m6-6H10q-7 0-7 9",
  trash: "M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",
  plus: "M12 4v16M4 12h16",
};
for (const b of document.querySelectorAll("[data-icon]")) {
  b.insertAdjacentHTML(
    "afterbegin",
    `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[b.dataset.icon]}"/></svg>`,
  );
}
const empty = () => ({ parts: [], wires: [], rows: [], trials:[], notes: "" });
let plan,exam=null,assignment=null,room=null,view=null;
let prefs=read("prefs",{wood:true,current:true});
$("stage").classList.toggle("wood",prefs.wood);
let index = 0,
  guided = true,
  state = layout(lessons[0]),
  selected = null,
  pending = null;
let undo = [],
  redo = [],
  zoom = 1,
  result,
  readings,
  warning;
const lesson = () => lessons[index];
const refreshTutor=createTutor(()=>exam?null:{state,selected,l:guided?lesson():null,plan,result,readings,warning});
const current = () => state.parts.find((a) => a.id === selected);
const label = (a) => nameOf(a.type) + " " + (a.id + 1);
let failedStorage=false;
function persist(){
 if(exam)return;
 if(room?.connected){room.sync(snapshot());return}
 if(assignment){
  if(!write("homework-"+assignment.id,state)&&!failedStorage){failedStorage=true;storageWarning()}
  return;
 }
 if(!write("draft",{state,index,guided})&&!failedStorage){failedStorage=true;storageWarning()}
 if(guided&&!assignment)track(lesson(),state);
}
function snapshot() {
  return structuredClone({ state, index, guided });
}
function checkpoint() {
  undo.push(snapshot());
  if (undo.length > 60) undo.shift();
  redo = [];
}
function restore(data) {
  ({ state, index, guided } = data);
  selected = pending = null;
  panel("guide");
  shelf();
  render();
}
$("undo").onclick = () => {
  if (undo.length&&!spectator()) {
    redo.push(snapshot());
    restore(undo.pop());
  }
};
$("redo").onclick = () => {
  if (redo.length&&!spectator()) {
    undo.push(snapshot());
    restore(redo.pop());
  }
};
$("reset").onclick = () => {
  checkpoint();
  state = {...empty(),realistic:state.realistic};
  selected = pending = null;
  panel("guide");
  render();
};
$("free").onclick = () => {
  panel("guide");
  guided = false;
  $("category").selectedIndex = 0;
  shelf();
  render();
};
$("guided").onclick = () => {
  guided = true;
  panel("guide");render();
};
function scale(v) {
  zoom = Math.min(2.5, Math.max(0.5, v));
  if(view){view.zoom(zoom)}
  $("bench").style.width = 100 * zoom + "%";
  $("bench").style.height = 100 * zoom + "%";
  $("fit").textContent = Math.round(100 * zoom) + "%";
}
$("plus").onclick = () => scale(zoom + 0.25);
$("minus").onclick = () => scale(zoom - 0.25);
$("fit").onclick = () => {scale(1);view?.reset()};
function backToPlan(){
  view?.dispose();view=null;
  $("space").hidden=true;$("viewport").hidden=false;$("dimension").textContent="3D";
  $("dimension").setAttribute("aria-pressed","false");
  update();
}
$("dimension").onclick=async()=>{
 if(view){backToPlan();return}
 const b=$("dimension");b.disabled=true;b.textContent="…";
 try{
   const module=await import("./space.js");
   $("space").hidden=false;$("viewport").hidden=true;
   view=module.createSpace($("space"),tile,{
    pins,scale,checkpoint,update,add,render,connect,selected:current,
    select:id=>{selected=id;pending=null;panel(id==null?"guide":"inspector");render()},
    disconnect:i=>{checkpoint();state.wires.splice(i,1);render()},
    switch:a=>{checkpoint();a.p[0]=(a.p[0]+1)%(gear[a.type].settings[0][3]+1);render()},
    adjust:(a,value)=>{
      const [,,min,max,step]=gear[a.type].settings[0];
      a.p[0]=Math.min(max,Math.max(min,+(Math.round(value/step)*step).toFixed(5)));
      inspect();
    },
    lost:()=>{backToPlan();notify(tr("3D context lost. Your bench is safe in 2D.","3D बंद हुआ। आपकी मेज़ 2D में सुरक्षित है।"))}
   });
   b.textContent="2D";b.setAttribute("aria-pressed","true");view.zoom(zoom);update();
   notify(tr("Drag the table to orbit. Shift-drag to pan. Tap the zoom percentage to reset.","घुमाने के लिए मेज़ खींचें। खिसकाने के लिए Shift दबाएं। दृश्य रीसेट करने के लिए प्रतिशत छुएं।"));
 }catch(e){
   console.warn("3D view unavailable",e);
   backToPlan();
   notify(tr("3D needs WebGL 2. Your work remains available in 2D.","3D के लिए WebGL 2 आवश्यक है। 2D में काम जारी रखें।"));
 }finally{b.disabled=false}
};

const groups = [...new Set(Object.values(gear).map((g) => g.group))];
$("category").innerHTML = ["All equipment", "For this experiment", ...groups]
  .map((g) => "<option>" + t(g) + "</option>")
  .join("");
function shelf() {
  const category = $("category").selectedIndex,
    s = $("search").value.toLowerCase();
  const keys = Object.keys(gear).filter((k) => {
    const g = gear[k];
    return (
      (!category || (category === 1 ? lesson().kit.includes(k) : g.group === groups[category - 2])) &&
      (g.name + " "+ nameOf(k)+" "+g.group + " " + g.settings.map((a) => a[0]).join(" ")).toLowerCase().includes(s)
    );
  });
  if(category===1)keys.sort((a,b)=>lesson().kit.indexOf(a)-lesson().kit.indexOf(b));
  $("count").textContent = keys.length;
  $("items").innerHTML =
    keys
      .map(
        (k) =>
          `<button draggable="true" data-part="${k}" title="${tr("Add","जोड़ें")} ${nameOf(k)}"><svg viewBox="-62 -43 124 86" aria-hidden="true">${art(item(k, 0))}</svg>${nameOf(k)}</button>`,
      )
      .join("") || "No equipment found";
}
$("all").onclick=()=>{$("search").value="";$("category").selectedIndex=0;shelf();update()};
$("category").onchange = $("search").oninput = shelf;
function add(type, pos) {
  if (!Object.hasOwn(gear, type)) return;
  if(state.parts.length>=60){notify(tr("The bench holds 60 items.","मेज़ पर 60 वस्तुएँ रख सकते हैं।"));return}
  if (!pos) {
    for (let y = 108; y < 570 && !pos; y += 142)
      for (let x = 98; x < 755; x += 150)
        if (!state.parts.some((a) => Math.abs(a.x - x) < 125 && Math.abs(a.y - y) < 110)) {
          pos = { x, y };
          break;
        }
  }
  checkpoint();
  selected = Math.max(-1, ...state.parts.map((a) => a.id)) + 1;
  state.parts.push(item(type, selected, pos?.x ?? 400, pos?.y ?? 300));
  pending = null;
  panel("inspector");
  render();
}
$("items").onclick = (e) => {
  const b = e.target.closest("button");
  if (b) add(b.dataset.part);
};
$("items").ondragstart = (e) => e.dataTransfer.setData("text/plain", e.target.closest("button").dataset.part);

const bench = $("bench");
function point(e) {
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(bench.getScreenCTM().inverse());
  return { x: Math.round(Math.max(65, Math.min(735, p.x))), y: Math.round(Math.max(64, Math.min(535, p.y))) };
}
bench.ondragover = (e) => e.preventDefault();
bench.ondrop = (e) => {
  e.preventDefault();
  add(e.dataTransfer.getData("text/plain"), point(e));
};
function pins(a) {
  const ports = gear[a.type].ports;
  return ports.map((name, i) => {
    const angle = (a.rotation * Math.PI) / 180;
    const flipped = ["dc", "battery", "cell", "rheo", "wire", "volt"].includes(a.type);
    const x = ports.length === 3 ? (i - 1) * 52 : (i % 2 ? 52 : -52) * (flipped ? -1 : 1);
    const y = ports.length === 4 && i < 2 ? -26 : 27;
    return {
      id: a.id + "abcd"[i],
      side: Math.sign(x),
      name,
      x: Math.round(a.x + x * Math.cos(angle) - y * Math.sin(angle)),
      y: Math.round(a.y + y * Math.cos(angle) + x * Math.sin(angle)),
    };
  });
}
function draw() {
  const faceData=measured(state,result.out);
  const points = Object.fromEntries(state.parts.flatMap(pins).map((p) => [p.id, p]));
  let html = result.lines
    .map((l) => `<line x1="${l.x}" x2="${l.X}" y1="${l.y}" y2="${l.Y}" stroke="${l.color}" stroke-width="2" ${l.virtual?'stroke-dasharray="6 4"':""}/>`)
    .join("");
  if (!state.parts.length)
    html +=
      '<text x="400" y="300" text-anchor="middle" fill="var(--muted)" font-size="20">Choose equipment to begin</text>';
  state.wires.forEach(([u, v], i) => {
    const a = points[u],
      b = points[v];
    const color = a.name === "−" && b.name === "−" ? "#546b80" : "#df5749";
    const side = a.x < b.x ? 1 : -1;
    const bend = (p, other) => p.side * 65 || (p.x < other.x ? 60 : -60);
    const d =
      Math.abs(b.y - a.y) < 60
        ? `M${a.x} ${a.y} C${a.x + side * 20} ${a.y - 44} ${b.x - side * 20} ${b.y - 44} ${b.x} ${b.y}`
        : `M${a.x} ${a.y} C${a.x + bend(a, b)} ${a.y + 55} ${b.x + bend(b, a)} ${b.y - 55} ${b.x} ${b.y}`;
    const amps=result.flow[i]||0;
    const wrong=guided&&!exam&&plan.wrong.includes(state.wires[i]);
    const moving=prefs.current&&Math.abs(amps)>1e-7&&!result.warnings.some(w=>w.includes("Short circuit"));
    const ac=state.parts.some(p=>p.type==="ac");
    html += `<g data-wire="${i}" role="button" tabindex="0" aria-label="${tr("Remove lead","तार हटाएं")} ${i+1}" style="cursor:pointer">
     <title>${tr("Remove lead","तार हटाएं")} · ${fmt(Math.abs(amps))} A</title>
     <path d="${d}" fill="none" stroke="transparent" stroke-width="16"/>
     <path d="${d}" fill="none" stroke="${wrong?"#a0171b":"#30201644"}" stroke-width="${wrong?10:7}"/>
     <path d="${d}" fill="none" stroke="${wrong?"#ff8681":color}" stroke-width="5"/>
     ${moving?`<path class="current" style="animation-direction:${ac?"alternate":amps<0?"reverse":"normal"};animation-duration:${Math.max(.38,1.4/(1+Math.abs(amps)))}s" d="${d}" fill="none" stroke="${wrong?"#ffdad4":"#fff6c8"}" stroke-width="2.3" stroke-linecap="round" stroke-dasharray="5 20"/>`:""}</g>`;
  });
  const axis = state.parts.find((a) => ["convex", "concave", "cm", "vm"].includes(a.type));
  if (axis && state.parts.some((a) => ["candle", "needle"].includes(a.type))) {
    html += '<path d="M10 ' + axis.y + 'h780" stroke="var(--muted)" stroke-dasharray="6 5" opacity=".5"/>';
    for (const x of [axis.x - axis.p[0] * 6, axis.x + axis.p[0] * 6])
      html +=
        '<circle cx="' +
        x +
        '" cy="' +
        axis.y +
        '" r="4" fill="var(--accent)"/><text x="' +
        x +
        '" y="' +
        (axis.y - 10) +
        '" text-anchor="middle" fill="var(--accent)">F</text>';
  }
  for (const a of state.parts) {
    const g = gear[a.type],
      data = faceData[a.id] || {},
      value =
        a.type === "led" || a.type === "bulb"
          ? Math.abs(data["I (A)"]) > 1e-6
            ? 1
            : 0
          : (data["Angle (°)"] ?? Object.values(data)[0] ?? 0);
    const focused = selected === a.id;
    html += `<g data-id="${a.id}" role="button" tabindex="0" aria-label="${label(a)}" transform="translate(${a.x} ${a.y})" style="touch-action:none;cursor:grab">
      <rect x="-65" y="-49" width="130" height="119" rx="12" fill="${focused ? "var(--tint)" : "transparent"}" stroke="${focused ? "var(--accent)" : "none"}" stroke-dasharray="5 3"/>
      <g transform="rotate(${a.rotation})" style="filter:drop-shadow(0px 4px 2px #192f451a)">${art(a,value,data)}</g>
      <text y="61" text-anchor="middle" font-weight="600" fill="var(--fg)" font-size="14" class="partName">${nameOf(a.type)}</text></g>`;
  }
  for (const a of state.parts.filter((a) => a.type === "screen")) {
    const data = result.out[a.id];
    const height = data?.["Image height (cm)"];
    if (height != null) {
      const blur = Math.min(8, Math.abs(data["Focus error (cm)"]) * 0.8);
      const scale = Math.max(-1, Math.min(1, height / 6));
      html +=
        '<g pointer-events="none" style="filter:blur(' +
        blur +
        'px)" transform="translate(' +
        a.x +
        " " +
        (a.y - 6) +
        ") scale(1 " +
        scale +
        ')"><rect x="-5" y="-10" width="10" height="29" fill="#e57c2d"/><path d="M0 -9Q-10 -14 0 -23Q10 -14 0 -9" fill="#ffc300"/></g>';
    }
    const slit = state.parts.find((b) => b.type === "slit");
    const width = result.out[slit?.id]?.["Central width (mm)"];
    if (width) {
      for (let j = -30; j <= 30; j++) {
        const phase = (Math.PI * j) / (width * 1.5);
        const glow = j === 0 ? 1 : Math.min(1, 4 * (Math.sin(phase) / phase) ** 2);
        html +=
          '<rect pointer-events="none" x="' +
          (a.x + j) +
          '" y="' +
          (a.y - 28) +
          '" width="1.2" height="41" fill="rgb(' +
          Math.round(40 + 210 * glow) +
          ',25,32)"/>';
      }
    }
  }
  for (const a of state.parts)
    for (const p of pins(a)) {
      const lit=guided&&!exam&&plan.pins.includes(p.id);
      html += `<g role="button" tabindex="0" data-pin="${p.id}" aria-label="${label(a)} terminal ${p.name}" transform="translate(${p.x} ${p.y})" style="cursor:crosshair">
      ${lit?`<circle class="glow" r="15" fill="none" stroke="${plan.wrong.length?"#ce3329":"#008268"}" stroke-width="4"/>`:""}<circle r="16" fill="transparent"/><circle r="10" fill="${pending === p.id ? "#00ac94" : p.name.includes("−") ? "#223247" : "#db493d"}" stroke="white" stroke-width="2"/>
      <text text-anchor="middle" y="4" font-size="12" fill="white" font-weight="bold">${p.name}</text></g>`;
    }
  bench.innerHTML = html;
  if(view)view.refresh(state,result,selected,pending,guided&&!exam?plan.pins:[],zoom,prefs.current);
}
function connect(pin) {
  if (pending && pending !== pin && !state.wires.some((w) => w.includes(pin) && w.includes(pending))) {
    checkpoint();
    state.wires.push([pending, pin]);
    pending = null;
  } else pending = pending ? null : pin;
  render();
}
function remove() {
  if (!current()) return;
  checkpoint();
  state.parts = state.parts.filter((a) => a.id !== selected);
  state.wires = state.wires.filter((w) => !w.some((pin) => parseInt(pin) === selected));
  selected = pending = null;
  panel("guide");render();
}
let drag;
bench.onpointerdown = (e) => {
  const target = e.target.closest("[data-id]");
  if (!target) {
    if (e.target === bench) {
      panel("guide");selected = pending = null;
      render();
    }
    return;
  }
  e.preventDefault();
  selected = +target.dataset.id;
  pending = null;
  const a = current(),
    p = point(e);
  const control=e.target.closest("[data-control]")?.dataset.control;
  panel("inspector");
  if(control==="toggle"||control==="cycle"){
    checkpoint();a.p[0]=(a.p[0]+1)%(gear[a.type].settings[0][3]+1);render();return;
  }
  drag = { dx: a.x - p.x, dy: a.y - p.y, moved: false,control,startY:p.y,startValue:a.p[0] };
  bench.setPointerCapture(e.pointerId);
  render();
  $("right").scrollTop = 0;
};
bench.onpointermove = (e) => {
  if (!drag) return;
  if (!drag.moved) {
    checkpoint();
    drag.moved = true;
  }
  const a = current(),
    p = point(e);
  if(drag.control){
    const [,,min,max,step]=gear[a.type].settings[0];
    const fraction=(p.x-a.x)*Math.cos(a.rotation*Math.PI/180)+(p.y-a.y)*Math.sin(a.rotation*Math.PI/180);
    const value=drag.control==="knob"?drag.startValue+(drag.startY-p.y)/5:50+fraction*(a.type==="rheo"?1.25:1);
    a.p[0]=Math.min(max,Math.max(min,+((Math.round(value/step))*step).toFixed(4)));
    inspect();update();return;
  }
  a.x = Math.max(65, Math.min(735, p.x + drag.dx));
  a.y = Math.max(64, Math.min(535, p.y + drag.dy));
  update();
};
bench.onpointerup = bench.onpointercancel = () => {
  if (drag) {
    drag = null;
    render();
  }
};
function activate(el) {
  const d = el.closest("[data-pin],[data-wire],[data-id]")?.dataset;
  if (d?.pin) return connect(d.pin);
  if (d?.wire != null) {
    checkpoint();
    state.wires.splice(+d.wire, 1);
  }
  if (d?.id != null) {
    panel("inspector");selected = +d.id;
    $("right").scrollTop = 0;
  } else if (!d) selected = pending = null;
  render();
}
bench.onclick = (e) => {
  if (e.target !== bench || !e.detail) activate(e.target);
};
bench.onkeydown = (e) => {
  const el = e.target.closest("[data-pin],[data-wire],[data-id]");
  if (!el) return;
  if (["Enter", " "].includes(e.key)) {
    e.preventDefault();
    const pin = el.dataset.pin;
    activate(el);
    if (pin) bench.querySelector('[data-pin="' + pin + '"]')?.focus();
    else if (el.dataset.id) $("dismiss").focus();
    return;
  }
  if (!el.dataset.id) return;
  selected = +el.dataset.id;
  if (e.key === "Delete") return remove();
  if (!e.key.startsWith("Arrow")) return;
  e.preventDefault();
  checkpoint();
  const a = current(),
    step = e.shiftKey ? 10 : 1;
  a.x = Math.min(735, Math.max(65, a.x + step * ((e.key === "ArrowRight") - (e.key === "ArrowLeft"))));
  a.y = Math.min(535, Math.max(64, a.y + step * ((e.key === "ArrowDown") - (e.key === "ArrowUp"))));
  render();
  bench.querySelector('[data-id="' + selected + '"]').focus();
};
function inspect() {
  const a = current(),
    panel = $("inspector");
  panel.innerHTML = "";
  if (!a){panel.textContent=tr("Select equipment to adjust it.","नियंत्रण के लिए उपकरण चुनें।");return}
  const g = gear[a.type];
  panel.innerHTML = `<div class="row"><h2>${label(a)}</h2><button id="dismiss" aria-label="Deselect">✕</button></div>
  <p>${tr(g.description,g.ports.length?"दो सिरों को चुनकर तार लगाएं।":"खिसकाएं या तीर कुंजियों से स्थान बदलें।")}</p>
  <div id="outputs"></div>`;
  const spec=scaleSpec(a);
  if(spec){
    action(panel,tr("Magnify scale","पैमाना बड़ा करें"),()=>magnify(a),"wide").id="magnify";
    if(state.realistic) action(panel,a.zeroed?tr("Reset zero adjustment","शून्य समायोजन हटाएं"):tr("Calibrate zero","शून्य समायोजित करें"),()=>{checkpoint();a.zeroed=!a.zeroed;render()},"wide").id="calibrate";
  }
  if (g.ports.length) {
    const leads = state.wires.filter((pair) => pair.some((pin) => parseInt(pin) === a.id));
    for (const pair of leads) {
      const link = document.createElement("button");
      link.className = "wide";
      link.textContent =
        "Disconnect " +
        pair
          .map((pin) => {
            const b = state.parts.find((x) => x.id === parseInt(pin));
            return label(b) + " " + gear[b.type].ports["abcd".indexOf(pin.at(-1))];
          })
          .join(" ↔ ");
      link.onclick = () => {
        checkpoint();
        state.wires.splice(state.wires.indexOf(pair), 1);
        render();
      };
      panel.append(link);
    }
  }
  const settings = [...g.settings, ["X position", a.x, 65, 735, 1], ["Y position", a.y, 64, 535, 1]];
  settings.forEach(([name, , min, max, step, names], i) => {
    const obj = i < a.p.length ? a.p : a,
      k = i < a.p.length ? i : i === a.p.length ? "x" : "y";
    const field = document.createElement("label");
    field.append(t(name));
    const input = document.createElement(names ? "select" : "input");
    if (names) names.forEach((v, j) => input.add(new Option(t(v), j)));
    else Object.assign(input, { type: "number", min, max, step });
    input.value = obj[k];
    field.append(input);
    panel.append(field);
    let range;
    if (!names) {
      range = document.createElement("input");
      Object.assign(range, { type: "range", min, max, step, value: obj[k] });
      range.setAttribute("aria-label", name + " slider");
      range.onpointerdown = checkpoint;
      range.oninput = () => {
        input.value = range.value;
        obj[k] = +range.value;
        update();
      };
      range.onchange = () => {
        render();
        $("inspector")
          .querySelectorAll("input[type=range]")
          [settings.slice(0, i).filter((s) => !s[5]).length]?.focus({ preventScroll: true });
      };
      panel.append(range);
    }
    input.onchange = () => {
      checkpoint();
      obj[k] = Math.min(max, Math.max(min, +input.value));
      render();
    };
  });
  panel.insertAdjacentHTML(
    "beforeend",
    '<div class="row"><button id="rotate">↻ Rotate</button><button id="remove">Remove</button></div>',
  );
  $("rotate").onclick = () => {
    checkpoint();
    a.rotation = (a.rotation + 90) % 360;
    render();
  };
  $("remove").onclick = remove;
  $("dismiss").onclick = () => {
    selected = null;
    document.querySelector('[data-panel="guide"]').click();render();
  };
}
function magnify(a){
 const info=indication(a,result.out[a.id]||{},state);
 show(label(a));
 if(!info){content.textContent=tr("Connect the instrument to read the scale.","माप के लिए उपकरण जोड़ें।");return}
 content.innerHTML=dialSvg(info,fmt)+`<p>${tr("Least count","अल्पतमांक")} · ${fmt(info.step)} · ${tr("Zero error","शून्य त्रुटि")} · ${fmt(info.offset)}</p><p class="hint">${tr("The lower scale magnifies one division per tick. Switch on realistic readings in bench settings to practise calibration.","नीचे बड़ा पैमाना है। शून्य समायोजन के अभ्यास के लिए वास्तविक माप चालू करें।")}</p>`;
}
function instructions(){
 if(exam){exam.save(state);exam.guide();return}
 guide({l:lesson(),state,plan,warning,guided,assigned:assignment,
   add:type=>{add(type);panel("guide")},
   example:()=>{checkpoint();const sample=layout(lesson());Object.assign(state,{parts:sample.parts,wires:sample.wires});selected=pending=null;panel("guide");render()},
   reset:$("reset").onclick,
   openBook:()=>$("book").click(),
   recordViva:correct=>{checkpoint();state.viva={correct,tries:(state.viva?.tries||0)+1};render()}
 });
}
function update() {
  result = simulate(state);
  plan=guided?connections(state,lesson(),pending):{pins:[],wrong:[],missing:[]};
  warning=guided?check(state,lesson(),result,plan):result.warnings[0];
  for(const b of $("items").querySelectorAll("button"))b.classList.toggle("needed",!exam&&b.dataset.part===plan.missing[0]);
  draw();
  const measuredData=measured(state,result.out),data=a=>measuredData[a.id]||{};
  if (current() && $("outputs"))
    $("outputs").innerHTML = observation(current().type,data(current()))+Object.entries(data(current()))
      .map(([k, v]) => `<div class="row hint">${t(k)}<b>${fmt(v)}</b></div>`)
      .join("");
  readings=observe(state, guided?lesson():null,result);
  $("values").innerHTML =
    Object.entries(readings)
      .slice(0, 3)
      .map(([k, v]) => `<div>${t(k.split(" · ").at(-1))}<b>${fmt(v)}</b></div>`)
      .join("") || "Select an instrument to measure";
  $("rowCount").hidden=!state.rows.length;$("rowCount").textContent=state.rows.length;
  if (warning && warning.startsWith("Add "))
    $("category").title = "Choose For this experiment to filter equipment";
  $("tip").textContent = pending
    ? tr("Choose another terminal to connect","दूसरा सिरा चुनें")
    : (exam&&warning?tr("Check your setup before recording.","माप से पहले संयोजन जाँचें।"):advice(warning)) || (view?tr("Drag the table to orbit · Select terminals to wire","घुमाने के लिए मेज़ खींचें · तार के लिए सिरे चुनें"):tr("Drag to move · Select terminals to wire · Tap a part for controls","खिसकाएं · सिरे जोड़ें · नियंत्रण के लिए उपकरण चुनें"));
  if (current() && !warning && !pending && innerWidth <= 860)
    $("tip").textContent = label(current()) + " · Edit settings below Equipment";
  $("tip").className = warning && !pending ? "warn" : "";
  $("record").disabled = spectator() || !Object.keys(readings).length || !!warning;
  refreshTutor();
  $("undo").disabled = spectator()||!undo.length;
  $("redo").disabled = spectator()||!redo.length;
}
function render() {
  $("section").textContent = guided ? t(lesson().subject)+" · "+t(lesson().section) : tr("Open workbench","खुली मेज़");
  $("title").textContent = guided ? titleOf(lesson()) : t("Free lab");
  $("free").classList.toggle("active", !guided);
  $("guided").classList.toggle("active",guided&&!exam);
  $("exam").classList.toggle("active",!!exam);
  $("exam").setAttribute("aria-pressed",!!exam);
  $("free").setAttribute("aria-pressed", !guided);
  $("guided").setAttribute("aria-pressed",guided&&!exam);
  inspect();
  update();
  instructions();persist();
}
$("record").onclick = () => {
 if(warning||exam?.expired()||spectator())return;
 checkpoint();
 delete state.comparison;
 state.trials??=state.rows.map(()=>null);
 state.trials.push(trial(guided?lesson():null,state,readings));
 state.rows.push({...readings});
 render();
 notify(tr("Reading added to Notebook","माप नोटबुक में जोड़ा गया")+" · "+state.rows.length);
};
function blank(i){
 const l=lessons[i];
 if(l.kind!=="repair")return empty();
 const s=layout(l);
 s.parts[1].p[0]=1;
 s.wires=s.wires.map(w=>w.map(p=>p==="2a"?"2b":p==="2b"?"2a":p));
 return s;
}
function openWork(i,data=blank(i)){
 $("category").selectedIndex=1;$("search").value="";
 restore({index:i,state:data,guided:true});
 $("shelf").scrollTop=0;
}
function start(i){
 checkpoint();openWork(i);
}
function cleanHistory(){
 undo=[];redo=[];drag=null;
}
let previous;
const spectator=()=>!!room?.connected&&!room.driver;
function setLocks(){
 for(const id of ["shelf","tools","bench","space","guide","inspector","record"])$(id).inert=spectator();
 $("language").disabled=!!room?.connected;
 for(const id of ["free","guided","save","saved","choose"])$(id).disabled=!!(exam||assignment||room?.connected);
 $("classroom").disabled=!!exam;
 $("exam").disabled=!!(assignment||room?.connected);
 document.querySelector('[data-panel="tutor"]').hidden=!!exam;
 const guide=document.querySelector('[data-panel="guide"]');
 guide.textContent=exam?tr("Paper","प्रश्नपत्र"):tr("Guide","मार्गदर्शिका");
}
function leaveSession(){
 $("session").hidden=true;$("session").replaceChildren();
 cleanHistory();setLocks();
 $("category").selectedIndex=0;$("search").value="";
 restore(previous);previous=null;
}
const assessment=setupExam({
 blank,
 begin:controller=>{previous=snapshot();exam=controller;setLocks()},
 open:(i,s)=>{cleanHistory();openWork(i,s)},
 exit:()=>{exam=null;leaveSession()},
 review:(i,s)=>{checkpoint();openWork(i,s)}
});
$("exam").onclick=()=>assessment.intro(lesson().subject);
$("choose").onclick=()=>dashboard(lesson(),start);
$("options").onclick=()=>{
 show(tr("Bench settings","मेज़ की सेटिंग"));
 for(const [obj,key,title,detail] of [
  [prefs,"wood",tr("Wooden workbench","लकड़ी की मेज़"),tr("Turn off for the dotted grid.","बंद करने पर बिंदु जाल दिखेगा।")],
  [prefs,"current",tr("Animate current","धारा का प्रवाह"),tr("Dots show conventional flow. AC alternates. Speed is illustrative.","बिंदु धारा की दिशा दिखाते हैं। चाल सांकेतिक है।")],
  [state,"realistic",tr("Realistic readings","वास्तविक माप"),tr("Add rounding, zero error and small scatter to instrument readings. Calibrate from Controls.","माप में शून्य त्रुटि और छोटा विचलन जोड़ें। नियंत्रण से शून्य ठीक करें।")]
 ]){
   const field=document.createElement("label");field.className="pref";
   const input=document.createElement("input");input.type="checkbox";input.checked=!!obj[key];input.id="pref-"+key;
   input.onchange=()=>{if(obj===state)checkpoint();obj[key]=input.checked;write("prefs",prefs);$("stage").classList.toggle("wood",prefs.wood);render()};
   field.append(input,title);const help=document.createElement("p");help.textContent=detail;field.append(help);content.append(field);
 }
};
const key = "qplay.lab.v1";
function library() {
  return JSON.parse(localStorage.getItem(key) || "[]");
}
$("save").onclick=()=>saveCopy(snapshot());
function saveCopy(copy){
  try {
    const entries = library();
    entries.unshift({ ...copy, date: new Date().toLocaleString() });
    localStorage.setItem(key, JSON.stringify(entries));
    notify("Saved on this device");
  } catch {
    notify("Storage unavailable or full. Export your notebook.");
  }
};
$("saved").onclick = () => {
  show("Saved labs");
  try {
    const entries = library();
    if (!entries.length) content.textContent = "No labs saved on this device yet.";
    entries.forEach((s, i) => {
      const row = document.createElement("div"),
        open = document.createElement("button"),
        del = document.createElement("button");
      open.textContent = (s.guided ? lessons[s.index].title : "Free lab") + " · " + s.date;
      open.onclick = () => {
        checkpoint();
        restore(s);
        shelf();
        modal.close();
      };
      del.textContent = "Delete";
      del.onclick = () => {
        if (!confirm("Delete this saved lab?")) return;
        entries.splice(i, 1);
        localStorage.setItem(key, JSON.stringify(entries));
        $("saved").click();
      };
      row.append(open, del);
      content.append(row);
    });
  } catch {
    content.textContent = "Cannot access saved labs.";
  }
};
$("book").onclick=()=>{
 if(spectator()){
    notebook({state:structuredClone(state),l:guided?lesson():null,checkpoint:()=>{},change:()=>{},redraw:()=>{}});
    $("notes").readOnly=true;
    $("clear").previousElementSibling.disabled=true;$("clear").disabled=true;
    $("heading").textContent=tr("Notebook · view only","नोटबुक · केवल देखें");
    return;
 }
 notebook({state,l:guided?lesson():null,exam,checkpoint,change:()=>{persist();instructions()},redraw:render,assignment,submit:()=>classwork.submit()});
};
const pairing=setupPairing({
 current:snapshot,
 begin:shared=>{
   previous=snapshot();room=shared;cleanHistory();setLocks();
 },
 load:data=>{cleanHistory();restore(data)},
 finish:()=>{room=null;leaveSession()},
 update:()=>{setLocks();render()},
 importCopy:data=>{checkpoint();restore(data)},
 saveCopy
});
const classwork=setupClass({
 current:snapshot,
 begin:(a,s)=>{
   previous=snapshot();assignment=a;cleanHistory();setLocks();
   openWork(a.lesson,s||blank(a.lesson));
 },
 finish:()=>{assignment=null;leaveSession()},
 canStart:()=>!(exam||room?.connected||assignment),
 review:data=>{checkpoint();restore(data)},
 peers:()=>pairing.open()
});
$("classroom").onclick=()=>room?.connected?pairing.controls():classwork.home();
panel("guide");
const draft=read("draft",null);
if(draft?.state&&lessons[draft.index]){
 restore(draft);
}else{shelf();render()}

if(!assessment.resume())classwork.restore();
