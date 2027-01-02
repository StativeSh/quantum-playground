import { gear } from "./equipment.js";
import { lessons } from "./lessons.js";

export const limit=1000000;
function requireValue(condition){
 if(!condition)throw new Error("Invalid lab data");
}
function plain(s,max=100){
 requireValue(typeof s==="string"&&s.length<=max&&!/[\0-\x08\x0b\x0c\x0e-\x1f]/.test(s));
 return s;
}
function bounded(v,min,max){
 requireValue(Number.isFinite(v)&&v>=min&&v<=max);
 return v;
}
function id(v){
 requireValue(Number.isInteger(v)&&lessons[v]);
 return v;
}
function key(s){
 requireValue(/^[a-z0-9-]{8,48}$/.test(plain(s,48)));
 return s;
}
function column(s){
 requireValue(!/^[\s=+\-@]/.test(plain(s,140))&&!/[<>]/.test(s)&&!Object.hasOwn(Object.prototype,s));
 return s;
}
function group(value){
 requireValue(/^(?:[\d.]+\/[\d.]+\/[\d.]+)?$/.test(plain(value)));
 return value;
}
// Treat all class files, channel messages and link fragments as untrusted.
// Rebuild an allowlisted snapshot. Never assign incoming fields to DOM objects.
export function cleanSnapshot(input){
 const s=input.state;
 requireValue(Array.isArray(s.parts)&&s.parts.length<=60&&Array.isArray(s.wires)&&s.wires.length<=240&&Array.isArray(s.rows)&&s.rows.length<=500);
 const pins=new Set(),ids=new Set();
 const parts=s.parts.map(a=>{
   requireValue(Number.isInteger(a.id)&&a.id>=0&&a.id<1e6&&!ids.has(a.id));
   ids.add(a.id);
   requireValue(typeof a.type==="string"&&Object.hasOwn(gear,a.type));
   const def=gear[a.type];
   requireValue(Array.isArray(a.p)&&def.settings.length===a.p.length&&[0,90,180,270].includes(a.rotation));
   const p=def.settings.map((setting,i)=>{
      const [,,lo,hi,,choices]=setting;
      requireValue(!choices||Number.isInteger(a.p[i]));
      return bounded(a.p[i],lo,hi);
   });
   def.ports.forEach((_,i)=>pins.add(a.id+"abcd"[i]));
   return {type:a.type,id:a.id,x:bounded(a.x,65,735),y:bounded(a.y,64,535),rotation:a.rotation,p,zeroed:!!a.zeroed,...(["vm","concave"].includes(a.type)&&a.parked===true?{parked:true}:{}),...(["dc","wire"].includes(a.type)&&a.positiveLeft?{positiveLeft:true}:{}),...(["dc","ac"].includes(a.type)&&a.off===true?{off:true}:{})};
 });
 const wires=s.wires.map(([u,v])=>{
   requireValue(pins.has(u)&&pins.has(v)&&u!==v);
   return [u,v];
 });
 const columns=new Set();
 const rows=s.rows.map(row=>{
   requireValue(row&&typeof row==="object"&&!Array.isArray(row)&&Object.keys(row).length<=640);
   return Object.fromEntries(Object.entries(row).map(([k,v])=>{
     columns.add(column(k));requireValue(columns.size<=1000);
     return [k,bounded(v,-1e30,1e30)];
   }));
 });
 const trials=rows.map((r,i)=>{
    const t=s.trials?.[i];
    if(!t)return null;
    return {lesson:t.lesson===-1?-1:id(t.lesson),setting:plain(t.setting,2000),group:group(t.group),realistic:!!t.realistic};
 });
 const state={parts,wires,rows,trials,notes:plain(s.notes??"",5000),realistic:!!s.realistic};
 // The trainer renderer requires fixed part IDs, two internal connections
 // and a restricted set of exposed sockets for the remaining patch leads.
 if(s.trainer){
    const t=s.trainer;
    requireValue(input.index===16&&input.guided===true&&parts.length===6&&parts.every((p,i)=>p.id===i));
    requireValue(/^dc key (milli|micro) rheo diode volt$/.test(parts.map(p=>p.type).join(" ")));
    requireValue(wires[0]?.join(" ")==="0a 1a"&&wires[1]?.join(" ")==="2b 3a");
    const sockets=new Set(["1b","0b","2a","3b","4a","4b","5a","5b"]);
    requireValue(wires.slice(2).every(pair=>pair.every(pin=>sockets.has(pin))));
    state.trainer={reverse:!!t.reverse,forwardV:bounded(t.forwardV,0,3),reverseV:bounded(t.reverseV,0,30),
      sparePlus:!!t.sparePlus,spareMinus:!!t.spareMinus};
    if(t.outlets){
      requireValue(Array.isArray(t.outlets)&&t.outlets.length<=wires.length);
      state.trainer.outlets=t.outlets.map(pair=>pair==null?null:[!!pair[0],!!pair[1]]);
    }
    requireValue(parts[0].p[0]===(t.reverse?t.reverseV:t.forwardV));
 }
 if(s.imageMark){
    const m=s.imageMark;
    state.imageMark={x:bounded(m.x,65,735),object:bounded(m.object,65,735),lens:bounded(m.lens,65,735),f:bounded(m.f,2,100)};
 }
 if(s.viva)state.viva={correct:s.viva.correct===true,tries:bounded(s.viva.tries,0,1e6)};
 if(Array.isArray(s.axes)&&s.axes.slice(0,2).length===2&&s.axes.slice(0,2).every(k=>columns.has(k))){
    state.axes=[s.axes[0],s.axes[1],!!s.axes[2]];
 }
 if(s.comparison&&typeof s.comparison==="object"){
    state.comparison=Object.fromEntries(Object.entries(s.comparison).map(([k,v])=>{
      requireValue(Array.isArray(v)&&v.length===2);
      return [group(k),v.map(n=>n==null?null:bounded(n,-1e30,1e30))];
    }));
 }
 return {state,index:id(input.index),guided:input.guided===true};
}
export function assignmentSpec(a){
 requireValue(a.type==="lab-task-1");
 const due=plain(a.due,10);
 requireValue(!due||(/^\d{4}-\d\d-\d\d$/.test(due)&&Number.isFinite(Date.parse(due))));
 return {type:"lab-task-1",id:key(a.id),lesson:id(a.lesson),title:plain(a.title,90),instructions:plain(a.instructions,800),due};
}
export function submissionSpec(a){
 requireValue(a.type==="lab-work-1");
 const snapshot=cleanSnapshot(a.snapshot);
 requireValue(snapshot.guided);
 return {type:a.type,id:key(a.id),assignment:key(a.assignment),student:plain(a.student,50),date:bounded(a.date,0,8640000000000000),snapshot};
}
export function toCode(data){
 const bytes=new TextEncoder().encode(JSON.stringify(data));
 let s="";
 for(const v of bytes)s+=String.fromCharCode(v);
 return btoa(s).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
}
export function fromCode(s){
 requireValue(typeof s==="string"&&s.length<50000);
 const bytes=Uint8Array.from(atob(s.replaceAll("-","+").replaceAll("_","/")),c=>c.charCodeAt(0));
 return JSON.parse(new TextDecoder().decode(bytes));
}
export function newId(){
 const bytes=crypto.getRandomValues(new Uint8Array(12));
 return Array.from(bytes,n=>n.toString(16).padStart(2,"0")).join("");
}
export function csvCell(text){
 let cell=String(text);
 if(/^\s*[=+\-@\t\r\n]/.test(cell))cell="'"+cell;
 return '"'+cell.replaceAll('"','""')+'"';
}
