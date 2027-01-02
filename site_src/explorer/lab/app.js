import { unplugLead, restoreSockets } from "./trainer-sockets.js";
import {fineControls} from "./fine-control.js";
import {bindPatching} from "./patching.js";
import {setTrainer,trainerSetup,trainerProblem} from "./trainer.js";
import {accessoryControls,nextWire,reverseLeads} from "./accessories.js";
import {setupLightTools,onAxis} from "./light-tools.js";
import {scene,overlay} from "./ray-view.js";
import {benchMotion,leadPath} from "./motion.js";
import {startTurn,turnKnob,touchBridge} from "./controls.js";
import {setValue,adjust,isSupply,isButton,press} from "./controls.js";
import {magnifier} from "./magnifier.js";
import {bindStar,practicalIndex} from "./stars.js";
import {setupPairing} from "./peers.js";
import {setupClass} from "./classroom.js";
import {rememberLead} from "./circuit-coach.js";
import {createTutor} from "./tutor.js";
import {setupExam} from "./exam.js";
import {notebook} from "./notebook.js";
import {read,write,modal,show,notify,content,initUI,panel,surface,action,storageWarning,fmt} from "./ui.js";
import {wiringFault} from "./wiring-feedback.js";
import {connections} from "./connections.js";
import {guide,dashboard,track} from "./guide.js";
import {trial,progress} from "./learning.js";
import {observation} from "./chemistry.js";
import {defs} from "./faces.js";
import {measured,scaleSpec} from "./instruments.js";
import {magnify} from "./scale-practice.js";
import {observe} from "./observations.js";
import { $ } from "../core.js";
import { nameOf, gear, item, isAmmeter } from "./equipment.js";
import { lessons, layout } from "./lessons.js";
import { art } from "./art.js";
import { simulate, check } from "./physics.js";

document.body.insertAdjacentHTML("afterbegin",defs);
initUI();
const tile=surface();
$("stage").style.setProperty("--maple","url("+tile.toDataURL("image/jpeg",.9)+")");
const icons = {
 sidebar:"M3 4h18v16H3zM9 4v16",sideRight:"M3 4h18v16H3zM15 4v16",
 star:"M12 2.7 15 8.8 21.8 9.8 16.9 14.6 18 21.3 12 18.1 6 21.3 7.1 14.6 2.2 9.8 9 8.8Z",
 grid:"M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z",
 record:"M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Z",
 magnifier:"M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6M7 10h6m-3-3v6",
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
let fault,plan,exam=null,assignment=null,room=null,view=null;
const glass=magnifier(tile,()=>view);
let prefs={wood:true,current:true,rays:true,snap:true,...read("prefs",{})};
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
const lightTools=setupLightTools({read:()=>({result,state,warning,prefs,exam,lesson:guided?lesson():null,assigned:!!assignment}),checkpoint,render});
const tutorContext=()=>exam?null:{state,selected,l:guided?lesson():null,plan,result,readings,warning,fault,personal:!assignment&&!room?.connected};
const refreshTutor=createTutor(tutorContext);
function leadAdded(){
  rememberLead(tutorContext());
  refreshTutor();
}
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
 if(guided){
    const keep=state.rows.length||state.notes||state.parts.length;
    if(!write("draft-"+index,keep?state:null)&&!failedStorage){failedStorage=true;storageWarning()}
    track(lesson(),state);
 }
}
function snapshot() {
  return structuredClone({ state, index, guided });
}
function checkpoint() {
  undo.push(snapshot());
  if (undo.length > 60) undo.shift();
  redo = [];
}
function restore(data, historyStep=false) {
  trainer.clear();
  if(view && index!==data.index){scale(1);view.reset()}
  const keepFilter=historyStep&&guided===data.guided&&index===data.index;
  ({ state, index, guided } = data);
  const removed = restoreSockets(state);
  selected = pending = null;
  panel("guide");
  if(!keepFilter){
    $("category").selectedIndex=guided?1:0;
    $("search").value="";
    shelf();
  }
  render();
  if (removed) notify("Some saved leads could not fit. Check the patch list for free sockets.");
}
$("undo").onclick = () => {
  if (undo.length&&!spectator()) {
    redo.push(snapshot());
    restore(undo.pop(),true);
  }
};
$("redo").onclick = () => {
  if (redo.length&&!spectator()) {
    undo.push(snapshot());
    restore(redo.pop(),true);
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
  if(state.trainer){checkpoint();delete state.trainer;trainer.clear()}
  guided = false;
  $("category").selectedIndex = 0;
  $("search").value="";
  shelf();
  render();
};
$("guided").onclick = () => {
  if(!guided){
    guided = true;
    $("category").selectedIndex=1;
    $("search").value="";
    shelf();
  }
  panel("guide");render();
};
function scale(v) {
  zoom = Math.min(2.5, Math.max(0.5, v));
  if(view){view.zoom(zoom)}
  $("bench").style.width = 100 * zoom + "%";
  $("bench").style.height = 100 * zoom + "%";
  $("fit").textContent = Math.round(100 * zoom) + "%";
  glass.position();
}
$("plus").onclick = () => scale(zoom + 0.25);
$("minus").onclick = () => scale(zoom - 0.25);
$("fit").onclick = () => {scale(1);view?.reset()};
function backToPlan(){
  view?.dispose();view=null;
  $("space").hidden=true;$("viewport").hidden=false;$("dimension").textContent="3D";
  $("dimension").setAttribute("aria-pressed","false");
  inspect();update();
}
$("dimension").onclick=async()=>{
 if(view){backToPlan();return}
 const b=$("dimension");b.disabled=true;b.textContent="…";
 try{
   const module=await import("./space.js");
   $("space").hidden=false;$("viewport").hidden=true;
   view=module.createSpace($("space"),tile,{
    trainer,beginPatch,align:()=>prefs.snap!==false,pull:motion.pull,drop:motion.drop,turn:(a,...args)=>{turnKnob(a,...args);inspect()},
    pins,scale,checkpoint,update,add,render,connect,snap:a=>{onAxis(a,state.parts,prefs);touchBridge(a,state.parts)},selected:current,paintLens:glass.render3D,
    select:id=>{selected=id;pending=null;panel(id==null?"guide":"inspector");render()},
    disconnect:i=>{checkpoint();state.wires.splice(i,1);render()},
    operate,adjust:(a,...args)=>{adjust(a,...args);inspect()},
    lost:()=>{backToPlan();notify("3D context lost. Your bench is safe in 2D.")}
   });
   b.textContent="2D";b.setAttribute("aria-pressed","true");view.zoom(zoom);inspect();update();
   notify("Drag the table to orbit. Shift-drag to pan. Tap the zoom percentage to reset.");
 }catch(e){
   console.warn("3D view unavailable",e);
   backToPlan();
   notify("3D needs WebGL 2. Your work remains available in 2D.");
 }finally{b.disabled=false}
};

const groups = [...new Set(Object.values(gear).map((g) => g.group))];
$("category").innerHTML = ["All equipment", "For this experiment", ...groups]
  .map((g) => "<option>" + g + "</option>")
  .join("");
function shelf() {
  const category = $("category").selectedIndex,
    s = $("search").value.toLowerCase();
  const keys = Object.keys(gear).filter((k) => {
    const g = gear[k];
    return (
      (!category || (category === 1 ? lesson().kit.includes(k)||(lesson().kind==="iv"&&isAmmeter(k))||(lesson().kind==="multi"&&k==="ac") : g.group === groups[category - 2])) &&
      (g.name + " " + g.group + " " + g.settings.map((a) => a[0]).join(" ")).toLowerCase().includes(s)
    );
  });
  if(category===1){
    const rank=k=>lesson().kit.includes(k)?lesson().kit.indexOf(k):100;
    keys.sort((a,b)=>rank(a)-rank(b));
  }
  $("all").textContent=category===0 && !s && guided?"Show kit":"View all";
  $("all").hidden=!guided && !category && !s;
  $("count").textContent = keys.length;
  $("items").scrollTop=0;
  $("items").innerHTML =
    keys
      .map(
        (k) =>
          `<button draggable="true" data-part="${k}" title="Add ${nameOf(k)}"><svg viewBox="-62 -43 124 86" aria-hidden="true">${art(item(k, 0))}</svg><span>${nameOf(k)}</span></button>`,
      )
      .join("") || '<p class="noParts">No matches. Try another search or choose View all.</p>';
}
$("category").selectedIndex=1;
$("all").onclick=()=>{
  const kit=guided&&!$("category").selectedIndex&&!$("search").value;
  $("search").value="";
  $("category").selectedIndex=kit?1:0;
  shelf();update();
};
for(const [id,cls] of [["drawer","hideShelf"],["panelToggle","hideTools"]]){
  $(id).onclick=()=>{
    const hidden=document.querySelector("main").classList.toggle(cls);
    $(id).setAttribute("aria-expanded",String(!hidden));glass.position();
  };
}
window.addEventListener("keydown",e=>{
  if(state.trainer||e.key!=="/"||e.altKey||e.ctrlKey||e.metaKey||e.target.matches("textarea,input,select,[contenteditable]")||modal.open||spectator())return;
  e.preventDefault();
  if($("drawer").getAttribute("aria-expanded")==="false")$("drawer").click();
  $("search").focus();$("search").select();
});
$("category").onchange = $("search").oninput = () => {shelf();markShelf()};
function add(type, pos) {
  if (state.trainer||!Object.hasOwn(gear, type)) return;
  if(guided&&lesson().kind==="iv"&&isAmmeter(type)&&!pos){
    const existing=state.parts.find(a=>isAmmeter(a.type));
    if(existing){
       checkpoint();existing.type=type;existing.p=gear[type].settings.map(s=>s[1]);
       existing.zeroed=false;selected=existing.id;pending=null;panel("inspector");render();
       return;
    }
  }
  if(state.parts.length>=60){notify("The bench holds 60 items.");return}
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
const motion=benchMotion(bench,$("inspector"),()=>view,glass.position);
const canTrain=()=>guided&&index===16&&!exam&&!room?.connected&&!assignment;
const trainer=setTrainer({leadAdded,read:()=>state,checkpoint,render,update,notify,reset:()=>{
  if(!canTrain())return;
  checkpoint();
  trainer.clear();selected=pending=null;panel("guide");
  trainerSetup(state);render();
}});
const fine=fineControls({checkpoint,update,render,operate,change(){inspect();update()}});
const beginPatch=bindPatching($("stage"),{
  choose:id=>state.trainer?trainer.push(id):connect(id),
  patch:(from,to)=>{
    if(state.trainer)return trainer.patch(from,to);
    pending=from;connect(to);
  }
});
function localPoint(e){
 return new DOMPoint(e.clientX, e.clientY).matrixTransform(bench.getScreenCTM().inverse());
}
function point(e) {
  const p = localPoint(e);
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
    const flipped = a.positiveLeft==null?["dc","battery","cell","rheo","wire","volt"].includes(a.type):!a.positiveLeft;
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
function draw(marks) {
  const faceData=measured(state,result.out);
  $("pnStrip").hidden=!canTrain()||!!state.trainer;
  trainer.show(!!state.trainer,prefs.current?result:{...result,flow:[]},marks);
  if(state.trainer){
    motion.cablesFor({parts:[],wires:[]},{});
    view?.refresh(state,result,null,trainer.pending,[],zoom,prefs.current,[],marks);
    glass.position();
    return;
  }
  const points = Object.fromEntries(state.parts.flatMap(pins).map((p) => [p.id, p]));
  const raysOn=prefs.rays!==false;
  let html=scene(result,state.parts,raysOn);
  if (!state.parts.length)
    html +=
      '<text x="400" y="300" text-anchor="middle" fill="var(--muted)" font-size="20">Choose equipment to begin</text>';
  const cables=motion.cablesFor(state,points);
  state.wires.forEach(([u, v], i) => {
    const a = points[u],
      b = points[v];
    const color = a.name === "−" && b.name === "−" ? "#546b80" : "#df5749";
    const d=leadPath(cables[i].points);
    const amps=result.flow[i]||0;
    const wrong=marks.wrong.includes(state.wires[i]);
    const moving=prefs.current&&Math.abs(amps)>1e-7&&!result.warnings.some(w=>w.includes("Short circuit"));
    const ac=state.parts.some(p=>p.type==="ac"&&!p.off);
    html += `<g data-wire="${i}" data-fault="${wrong}" role="button" tabindex="0" aria-label="Remove lead ${i+1}" style="cursor:grab">
     <title>Drag to flex · Click to remove · ${fmt(Math.abs(amps))} A</title>
     <path d="${d}" fill="none" stroke="transparent" stroke-width="16"/>
     <path d="${d}" fill="none" stroke="${wrong?"#73210e":"#30201644"}" stroke-width="${wrong?12:7}"/>
     <path d="${d}" fill="none" stroke="${wrong?"#ffc341":color}" stroke-width="5.7"/>
     <path d="${d}" fill="none" stroke="#ffffff4d" stroke-width="1.3" transform="translate(0 -1.5)"/>
     ${moving?`<path class="current" style="animation-direction:${ac?"alternate":amps<0?"reverse":"normal"};animation-duration:${Math.max(.38,1.4/(1+Math.abs(amps)))}s" d="${d}" fill="none" stroke="${wrong?"#ffdad4":"#fff6c8"}" stroke-width="2.3" stroke-linecap="round" stroke-dasharray="5 20"/>`:""}</g>`;
  });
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
    const optics=result.optics;
    const parked=optics?.secondary===a&&a.parked||a.type==="screen"&&optics?.returning;
    const isRail=a.type==="bench"&&optics?.kind==="train";
    const y=parked?Math.min(505,a.y+215):a.y;
    const caption=isRail?43:optics?.primary===a&&optics?.polygon?Math.max(72,Math.max(...optics.polygon.map(p=>p.y-a.y))+20):62;
    html += `<g data-id="${a.id}" role="button" tabindex="0" aria-label="${label(a)}" transform="translate(${a.x} ${y})" opacity="${parked?.58:1}" style="touch-action:none;cursor:grab">
      <rect x="-65" y="-49" width="130" height="119" rx="12" fill="${focused ? "var(--tint)" : "transparent"}" stroke="${focused ? "var(--accent)" : "none"}" stroke-dasharray="5 3"/>
      <g transform="rotate(${a.rotation})" style="filter:drop-shadow(0px 4px 2px #192f451a)">${art(a,value,data,optics)}</g>
      <text y="${caption}" text-anchor="middle" font-weight="600" fill="var(--fg)" class="partName" font-size="${isRail?13:14}">${nameOf(a.type)}${parked?" · out":""}</text></g>`;
  }
  html+=overlay(result.optics,raysOn);
  for (const a of state.parts)
    for (const p of pins(a)) {
      const lit=marks.pins.includes(p.id);
      html += `<g role="button" tabindex="0" data-pin="${p.id}" aria-label="${label(a)} terminal ${p.name}" transform="translate(${p.x} ${p.y})" style="cursor:crosshair">
      ${lit?`<circle class="glow" r="15" fill="none" stroke="${marks.wrong.length?"#ce3329":"#008268"}" stroke-width="4"/>`:""}<circle r="16" fill="transparent"/><circle r="10" fill="${pending === p.id ? "#00ac94" : p.name.includes("−") ? "#223247" : "#db493d"}" stroke="white" stroke-width="2"/>
      <text text-anchor="middle" y="4" font-size="12" fill="white" font-weight="bold">${p.name}</text></g>`;
    }
  bench.innerHTML = `<g id="benchScene">${html}</g>`;
  glass.position();
  if(view)view.refresh(state,raysOn?result:{...result,lines:[]},selected,pending,marks.pins,zoom,prefs.current,cables.map(w=>w.points),marks);
}
function connect(pin) {
  if (state.wires.length>=240){notify("Maximum of 240 leads.");return}
  if (pending && pending !== pin && !state.wires.some((w) => w.includes(pin) && w.includes(pending))) {
    checkpoint();
    state.wires.push([pending, pin]);
    pending = null;
    render();
    leadAdded();
  } else {
    pending = pending ? null : pin;
    render();
  }
}
function remove() {
  if (!current()) return;
  checkpoint();
  state.parts = state.parts.filter((a) => a.id !== selected);
  state.wires = state.wires.filter((w) => !w.some((pin) => parseInt(pin) === selected));
  selected = pending = null;
  panel("guide");render();
}
function operate(a,control,reverse){
 checkpoint();press(a,control,reverse);render();
}
let drag;
bench.onpointerdown = (e) => {
  if(e.button!==0||drag)return;
  if(state.trainer)return trainer.down(e,localPoint(e));
  const wire=e.target.closest("[data-wire]");
  if(wire){
    e.preventDefault();
    drag={wire:+wire.dataset.wire,origin:localPoint(e)};
    bench.setPointerCapture(e.pointerId);
    return;
  }
  const target = e.target.closest("[data-id]");
  if (!target) {
    if (e.target === bench || e.target.id==="benchScene") {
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
  const origin=localPoint(e);
  const turn=startTurn(a,control,origin.x,origin.y);
  if(isButton(control)&&!turn)return operate(a,control,e.shiftKey);
  if(result.optics?.secondary===a&&a.parked||result.optics?.returning&&a.type==="screen"){render();return}
  const o=result.optics;
  const railY=prefs.snap!==false&&o?.rail&&[o.primary,o.secondary,o.screen,o.source].includes(a)&&Math.abs(a.y-o.axis)<=8?o.axis:null;
  drag = {turn,railY,reverse:e.shiftKey,dx:a.x-p.x,dy:a.y-p.y,moved:false,control,origin,startValue:a.p[0]};
  bench.setPointerCapture(e.pointerId);
  render();
  $("right").scrollTop = 0;
};
bench.onpointermove = (e) => {
  if(state.trainer)return trainer.move(e,localPoint(e));
  if(!drag)return;
  const pt=localPoint(e);
  if(drag.wire!=null){
    if(!drag.moved){
      if(Math.hypot(pt.x-drag.origin.x,pt.y-drag.origin.y)<4)return;
      drag.moved=true;
      motion.pull(drag.wire,drag.origin.x,drag.origin.y);
    }
    motion.pull(drag.wire,pt.x,pt.y);
    return;
  }
  if(!current())return;
  if(drag.turn&&!drag.moved&&Math.hypot(pt.x-drag.origin.x,pt.y-drag.origin.y)<2)return;
  if (!drag.moved) {
    checkpoint();
    drag.moved = true;
  }
  const a = current(),
    p = point(e);
  if(drag.control){
    const angle=a.rotation*Math.PI/180;
    const dx=pt.x-drag.origin.x,dy=pt.y-drag.origin.y;
    if(drag.turn)turnKnob(a,drag.turn,pt.x,pt.y,dy,e.shiftKey);
    else adjust(a,drag.control,drag.startValue,dx*Math.cos(angle)+dy*Math.sin(angle),dy,e.shiftKey);
    inspect();update();return;
  }
  a.x = Math.max(65, Math.min(735, p.x + drag.dx));
  a.y = Math.max(64, Math.min(535, p.y + drag.dy));
  if(!e.altKey){
    if(drag.railY!=null)a.y=drag.railY;
    onAxis(a,state.parts,prefs);touchBridge(a,state.parts);
  }
  update();
};
bench.onpointerup = bench.onpointercancel = e => {
  if(state.trainer)return trainer.up();
  if(!drag)return;
  const d=drag;
  drag=null;
  if(d.wire!=null){
    motion.drop();
    if(!d.moved&&e.type==="pointerup"){checkpoint();state.wires.splice(d.wire,1);render()}
    return;
  }
  if(d.turn?.place&&!d.moved&&e.type==="pointerup")return operate(current(),d.control,d.reverse);
  render();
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
  if(state.trainer)return;
  if (e.target !== bench || !e.detail) activate(e.target);
};
bench.onkeydown = (e) => {
  if(state.trainer)return trainer.keydown(e);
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
  if(["+","-","="].includes(e.key)&&gear[current().type].settings.length){
    e.preventDefault();
    const a=current(),setting=gear[a.type].settings[0];
    if(setting[5])operate(a,"cycle",e.key==="-");
    else{checkpoint();setValue(a,a.p[0]+(e.key==="-"?-1:1)*setting[4]*(e.shiftKey?10:1));render()}
    bench.querySelector('[data-id="' + selected + '"]').focus();
    return;
  }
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
  if(state.trainer){
    panel.innerHTML="<h2>Trainer controls</h2><p>Use the two toggles above the power switch to choose the meter ranges. The left dial sets the forward supply and the right dial sets the reverse supply.</p>";
    for(const i of [5,2]){
      const meter=state.parts[i];
      const title=nameOf(meter.type).toLowerCase();
      action(panel,"Read "+title,()=>magnify(meter,label(meter),result,state),"wide");
      if(state.realistic)action(panel,(meter.zeroed?"Reset zero on ":"Calibrate ")+title,()=>{
        checkpoint();meter.zeroed=!meter.zeroed;render();
      },"wide");
    }
    return;
  }
  if (!a){panel.textContent="Select equipment to adjust it.";return}
  const g = gear[a.type];
  panel.innerHTML = `<div class="row"><h2>${label(a)}</h2><button id="dismiss" aria-label="Deselect">✕</button></div>
  <div class="instrumentCard"><svg viewBox="-75 -48 150 96" aria-hidden="true"></svg><p>${g.description}</p></div>
  <div id="outputs"></div>`;
  if(view)action(panel,"Centre & zoom",()=>view.focus(a.id),"wide").id="inspect3D";
  if(isSupply(a)){
    const btn=action(panel,a.off?"Turn power on":"Turn power off",()=>operate(a,"power"),"wide");
    btn.id="powerToggle";btn.setAttribute("aria-pressed",String(!a.off));
  }
  if(isAmmeter(a.type)){
    const wrap=document.createElement("label"),select=document.createElement("select");
    wrap.textContent="Current meter";
    select.id="ampType";
    for(const type of ["amp","milli","micro"])select.add(new Option(nameOf(type),type,false,type===a.type));
    select.onchange=()=>{
      checkpoint();
      a.type=select.value;a.p=gear[a.type].settings.map(s=>s[1]);a.zeroed=false;
      render();
    };
    wrap.append(select);panel.append(wrap);
  }
  if(["key","tap","switch"].includes(a.type)){
    action(panel,a.p[0]?"Close key":"Open key",()=>operate(a,"toggle"),"wide").id="keyToggle";
  }
  const spec=scaleSpec(a);
  if(spec){
    action(panel,"Magnify scale",()=>magnify(a,label(a),result,state),"wide").id="magnify";
    if(state.realistic) action(panel,a.zeroed?"Reset zero adjustment":"Calibrate zero",()=>{checkpoint();a.zeroed=!a.zeroed;render()},"wide").id="calibrate";
  }
  accessoryControls({state,a,panel,checkpoint,render,changeRange:guided&&lesson().kind==="iv",exam,select:id=>{selected=id;render()}});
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
    field.append(name);
    const input = document.createElement(names ? "select" : "input");
    if (names) names.forEach((v, j) => input.add(new Option(v, j)));
    else Object.assign(input, { type: "number", min, max, step });
    input.value = obj[k];
    input.dataset.setting=String(k);
    field.append(input);
    panel.append(field);
    let range;
    if (!names) {
      range = document.createElement("input");
      Object.assign(range, { type: "range", min, max, step, value: obj[k] });
      range.setAttribute("aria-label", name + " slider");
      range.onpointerdown = checkpoint;
      range.onkeydown=e=>{if(!e.repeat&&e.key!=="Tab")checkpoint()};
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
      if(input.value===""){input.value=obj[k];return}
      checkpoint();
      obj[k] = Math.min(max, Math.max(min, +input.value));
      render();
    };
  });
  panel.insertAdjacentHTML(
    "beforeend",
    `<div class="row"><button id="rotate">↻ Rotate</button><button id="remove">Remove</button></div>`,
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
function instructions(){
 if(exam){exam.save(state);exam.guide();return}
 guide({l:lesson(),state,result,plan,warning,guided,assigned:assignment,
   refine:kind=>{
     if(state.trainer&&kind==="bias")return trainer.bias(!state.trainer.reverse);
     checkpoint();
     if(kind==="wire")nextWire(state);
     if(kind==="bias")reverseLeads(state,state.parts.find(a=>a.type==="diode"),true);
     if(kind==="shunt")state.parts.find(a=>a.type==="key").p[0]=0;
     render();
   },
   add:type=>{add(type);panel("guide")},
   example:()=>{if(state.trainer)return trainer.example();checkpoint();const sample=layout(lesson());delete state.imageMark;Object.assign(state,{parts:sample.parts,wires:sample.wires});selected=pending=null;panel("guide");render()},
   reset:state.trainer?()=>trainer.wire(false):$("reset").onclick,
   openBook:()=>$("book").click(),
   recordViva:correct=>{checkpoint();state.viva={correct,tries:(state.viva?.tries||0)+1};render()}
 });
}
function markShelf(){
  const counts=new Map();
  for(const {type} of state.parts)counts.set(type,(counts.get(type)||0)+1);
  for(const b of $("items").querySelectorAll("button")){
    b.classList.toggle("needed",!exam&&b.dataset.part===plan.missing[0]);
    const n=counts.get(b.dataset.part);
    if(n>1)b.dataset.quantity=n;
    else delete b.dataset.quantity;
  }
}
// Only change the indicated cable or socket pair. Never replace a student's
// circuit with the example, or edit the two internal connections on the trainer.
$("wireRepair").onclick=()=>{
  if(!fault||exam||spectator()||(!fault.swap&&!fault.remove))return;
  checkpoint();
  if(fault.swap){
    const [a,b]=fault.swap;
    state.wires=state.wires.map(w=>w.map(p=>p===a?b:p===b?a:p));
  }else if(state.trainer)unplugLead(state,state.wires.indexOf(fault.remove));
  else state.wires.splice(state.wires.indexOf(fault.remove),1);
  pending=null;
  trainer.clear();
  render();
  notify(fault?"Wiring updated · Check the next connection":"Wiring updated · Undo to restore");
};
function showWiring(){
  const card=$("wireCheck"),button=$("wireRepair");
  const wasHidden=card.hidden;
  card.hidden=!fault;
  if(!fault){
    button.hidden=true;
    return;
  }
  const changed=$("faultTitle").textContent!==fault.title||$("faultDetail").textContent!==fault.detail;
  card.dataset.kind=fault.kind;
  if((wasHidden||changed)&&fault.kind!=="missing"&&fault.kind!=="open")$("right").scrollTop=0;
  for(const key of ["title","detail","reason","fix"]){
    const field=$("fault"+key[0].toUpperCase()+key.slice(1));
    if(field.textContent!==fault[key])field.textContent=fault[key];
  }
  button.hidden=!(fault.remove||fault.swap)||spectator();
  button.textContent=fault.swap?"Swap meter leads":"Unplug highlighted lead";
}
function update() {
  result = simulate(state);
  plan=guided?connections(state,lesson(),pending):{pins:[],wrong:[],missing:[]};
  warning=guided?check(state,lesson(),result,plan):result.warnings[0];
  if(state.trainer){
    if(plan.needed.length)warning="Complete the patch leads using the list on the left.";
    else warning=trainerProblem(state)||warning;
  }
  fault=exam?null:wiringFault(state,result,guided?plan:null);
  showWiring();
  if(fault?.wires.length)warning=fault.title+" · "+fault.detail;
  markShelf();
  const marks=exam?{wrong:[],pins:[]}:{
    returnMeter:plan.returnMeter,
    wrong:fault?.wires??plan.wrong,
    pins:pending?plan.pins:fault?.pins??plan.pins
  };
  draw(marks);
  const measuredData=measured(state,result.out),data=a=>measuredData[a.id]||{};
  const part=current(), preview=$("inspector").querySelector(".instrumentCard svg");
  if(part && preview){
    const values=data(part);
    const value=values["Angle (°)"]??Object.values(values)[0]??0;
    preview.innerHTML=art(part,value,values);
    $("outputs").innerHTML = observation(part.type,values)+Object.entries(values)
      .map(([k, v]) => `<div class="row hint">${k}<b>${fmt(v)}</b></div>`)
      .join("");
  }
  readings=observe(state, guided?lesson():null,result);
  const display = state.trainer ? {
    "Supply (V)": state.parts[0].off ? 0 : state.parts[0].p[0],
    "Diode voltage (V)": state.parts[0].off ? 0 : readings["Diode voltage (V)"],
    ...(state.trainer.reverse ? {"Reverse current (µA)": state.parts[0].off ? 0 : readings["Diode current (mA)"] * 1000}
      : {"Forward current (mA)": state.parts[0].off ? 0 : readings["Diode current (mA)"]}),
  } : readings;
  $("values").innerHTML =
    Object.entries(display)
      .slice(0, 3)
      .map(([k, v]) => `<div><span title="${k}">${k.split(" · ").at(-1)}</span><b class="${fmt(v).length>8?"longReading":""}">${fmt(v)}</b></div>`)
      .join("") || "Select an instrument to measure";
  motion.bind(state,measuredData,selected);
  $("readingTotal").textContent=state.rows.length+" saved";
  $("signal").classList.toggle("standby",!!warning);
  $("signalLabel").textContent=warning?"Setup":"Live";
  $("rowCount").hidden=!state.rows.length;$("rowCount").textContent=state.rows.length;
  if (warning && warning.startsWith("Add "))
    $("category").title = "Choose For this experiment to filter equipment";
  $("tip").textContent = pending
    ? "Choose another terminal to connect"
    : (exam&&warning?"Check your setup before recording.":warning) || (view?"Drag the table to orbit · Select a part to zoom in":"Drag between sockets to wire · Click a lead to remove");
  if(result.optics&&!warning&&!pending&&!exam){
    $("tip").textContent=view?"Drag the table to orbit · Select a part for controls":
      result.optics.p?"Change incidence in Ray diagram or select the glass":
      "Drag along the axis · Arrow keys fine-tune positions";
  }
  if (current() && !warning && !pending && innerWidth <= 860)
    $("tip").textContent = label(current()) + " · Edit settings below Equipment";
  if(guided&&!exam&&!pending&&!warning&&lesson().kind==="half"){
    const target=readings["Half target (div)"],theta=readings["Deflection (div)"];
    $("tip").textContent=readings["Key open"] ? (target?"Close the key to connect the shunt":"Record the initial deflection with the key open")
      : readings["G at half (Ω)"] ? "Half deflection reached · Record the reading"
      : (theta<target?"Increase":"Decrease")+" the shunt resistance to reach θ/2";
  }
  if(state.rows.length>=500)$("tip").textContent="500 readings saved. Export the notebook before starting another series.";
  if(state.trainer){
    $("tip").textContent=trainer.pending?"Choose the other socket":warning||"Turn the "+(state.trainer.reverse?"right":"left")+" dial · Click a lead to unplug";
  }
  if(fault?.wires.length&&!pending&&!trainer.pending){
    $("tip").textContent=fault.title+" · "+(fault.swap?"Swap the highlighted leads":"Check the yellow lead");
  }
  $("tip").className = warning && !pending ? "warn" : "";
  $("record").disabled = spectator() || !Object.keys(readings).length || !!warning || state.rows.length>=500;
  lightTools.display();
  fine(state,guided?lesson():null,result.optics,readings,!exam&&!spectator());
  if($("seeDiagram"))$("seeDiagram").hidden=$("opticalDetail").disabled||$("lightStrip").hidden;
  refreshTutor();
  $("undo").disabled = spectator()||!undo.length;
  $("redo").disabled = spectator()||!redo.length;
}
function refreshStar(){
 $("topicStar").hidden=!guided||!!exam;
 if(guided&&!exam)bindStar($("topicStar"),lesson());
}
window.addEventListener("labstars",refreshStar);
function render() {
  refreshStar();
  const n=practicalIndex.indexOf(index)+1;
  $("section").innerHTML = guided ? `${n?'<span>EXP '+String(n).padStart(2,"0")+'</span>':""}${lesson().subject} <i>/</i> ${lesson().chapter}` : "Open workbench";
  $("title").textContent = guided ? lesson().title : "Free lab";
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
 if(warning||exam?.expired()||spectator()||state.rows.length>=500)return;
 checkpoint();
 delete state.comparison;
 state.trials??=state.rows.map(()=>null);
 const before=guided&&!exam?progress(lesson(),state):null;
 state.trials.push(trial(guided?lesson():null,state,readings));
 state.rows.push({...readings});
 render();
 if(before&&!before.ready){
   const after=progress(lesson(),state);
   if(after.count===before.count){
     notify("Reading saved · No new trial. "+after.hint);
     return;
   }
   notify("Reading saved · "+after.count+" of "+after.need+" trials"+(after.ready?" · Ready for viva":""));
   return;
 }
 notify("Reading added to Notebook · "+state.rows.length);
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
 restore({index:i,state:data,guided:true});
}
function start(i,starred=false){
 const draft=read("draft-"+i,null);
 const useBoard=i===16&&!room?.connected&&!assignment&&!exam;
 const setup=useBoard?trainerSetup(empty()):starred?layout(lessons[i]):blank(i);
 checkpoint();openWork(i,draft||setup);
 if(draft&&(draft.rows.length||draft.notes))notify("Resumed your work");
 if(location.hash==="#starred")history.replaceState(null,"",location.pathname+location.search);
}
function cleanHistory(){
 motion.drop();undo=[];redo=[];drag=null;
}
let previous;
const spectator=()=>!!room?.connected&&!room.driver;
function setLocks(){
 for(const id of ["shelf","tools","bench","space","guide","inspector","wireCheck","record","lightStrip"])$(id).inert=spectator();
 for(const id of ["free","guided","save","saved","choose","favorites"])$(id).disabled=!!(exam||assignment||room?.connected);
 $("classroom").disabled=!!exam;
 $("exam").disabled=!!(assignment||room?.connected);
 document.querySelector('[data-panel="tutor"]').hidden=!!exam;
 const guide=document.querySelector('[data-panel="guide"]');
 guide.lastChild.textContent=exam?"Paper":"Guide";
}
function leaveSession(){
 $("session").hidden=true;$("session").replaceChildren();
 cleanHistory();setLocks();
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
$("favorites").onclick=()=>dashboard(lesson(),start,true);
$("choose").onclick=()=>dashboard(lesson(),start);
$("options").onclick=()=>{
 show("Bench settings");
 for(const [obj,key,title,detail] of [
  [prefs,"wood","Wooden workbench","Turn off for the dotted grid."],
  [prefs,"snap","Align optical centres when close","Hold Alt while dragging for independent motion."],
  [prefs,"current","Animate current","Dots show conventional flow. AC alternates. Speed is illustrative."],
  [state,"realistic","Realistic readings","Add rounding, zero error and small scatter to instrument readings. Calibrate from Controls."]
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
    $("heading").textContent="Notebook · view only";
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

function openStarred(){
 if(location.hash==="#pn"&&!exam&&!assignment&&!room?.connected){
   start(16,true);
   history.replaceState(null,"",location.pathname+location.search);
   return;
 }
 if(location.hash==="#starred"&&!exam&&!assignment&&!room?.connected)dashboard(lesson(),start,true);
}
window.addEventListener("hashchange",openStarred);
openStarred();
