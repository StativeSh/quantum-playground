import { createCoach } from "./circuit-coach.js";
import { tutorMath } from "./equations.js";
import { typeset } from "./math.js";
import { $,action,fmt } from "./ui.js";
import {nameOf, gear} from "./equipment.js";
import {lessons} from "./lessons.js";
import {pinName} from "./connections.js";
import {simulate} from "./physics.js";
import {observe} from "./observations.js";
import {indication} from "./instruments.js";
import {progress,quiz,caution} from "./learning.js";
import {analyse,short,sampleRows,curve} from "./analysis.js";
import {recognise,tokens,classifier} from "./intent.js";

const alias={
 dc:"supply voltage battery",ac:"supply alternating mains",
 amp:"ammeter",volt:"voltmeter",rheo:"rheostat variable resistance",
 bridge:"bridge jockey",wire:"wire diameter resistivity",convex:"lens converging",cm:"mirror concave",
 slit:"single slit",spher:"spherometer sag",box:"known box",r:"resistor",gauge:"micrometer",gal:"galvanometer",
 burette:"burette delivered",ph:"ph acid",mass:"weight load"
};
const list=readings=>Object.entries(readings).slice(0,3).map(([k,v])=>short(k)+" = "+fmt(v)).join("\n");
const partLabel=a=>nameOf(a.type)+" "+(a.id+1);
const glossary=[
 [/\bresistance\b/u,"Resistance measures how strongly a component limits current. R = V/I, in ohms (Ω). At a fixed voltage, doubling R halves I."],
 [/resistivity/u,"Resistivity ρ describes a material at a given temperature. For a uniform wire ρ = RA/L. A is the cross-sectional area."],
 [/\bcurrent\b/u,"Current is the rate of flow of charge. One ampere means one coulomb per second. An ammeter goes in series."],
 [/voltage|potential difference/u,"Potential difference is energy transferred per unit charge. One volt equals one joule per coulomb. Measure it across two points."],
 [/focal length/u,"Focal length is the distance from the pole of a mirror or optical centre of a thin lens to its principal focus."],
 [/\bph\b/u,"pH is the negative base-ten logarithm of hydrogen ion activity. In a dilute ideal solution, one pH unit corresponds to a tenfold concentration change."],
 [/\breactance\b/u,"Reactance is the opposition to alternating current due to inductance or capacitance. For a coil X = 2πfL in ohms."],
 [/\bfrequency\b/u,"Frequency counts cycles per second. It is the reciprocal of the time period. f = 1/T in hertz."],
 [/\brefraction\b/u,"Light changes speed on entering another medium. At a non-normal angle its direction changes according to n₁ sin i = n₂ sin r."]
];
const vivaMatch=classifier(Object.fromEntries(lessons.map(l=>[l.id,quiz(l).question+"|"+quiz(l,true).question])));
function guess(state){
 const available=new Set(state.parts.map(a=>a.type));
 const rank=lessons.map(l=>{
   const types=[...new Set(l.kit)];
   const overlap=types.filter(k=>available.has(k)).length;
   const score=overlap/(types.length+available.size-overlap);
   return {l,score};
 }).sort((a,b)=>b.score-a.score);
 return rank[0]?.score>=.48?rank[0].l:null;
}
function matchPart(query,{state,selected},adjustable=false){
 const words=tokens(query);
 const rank=state.parts.map(a=>{
   const g=gear[a.type];
   const vocabulary=tokens(g.name+" "+(alias[a.type]||""));
   const score=words.reduce((n,w)=>n+(vocabulary.includes(w)?3:0),0);
   const options=g.settings.map(([key,,min,max,step,names],i)=>{
     const fields=tokens(key);
     const weight=words.filter(x=>fields.includes(x)).length*1.7;
     return {key,min,max,step,names,i,weight};
   }).sort((a,b)=>b.weight-a.weight);
   const field=options[0];
   const boost=a.id===selected ? 0.4 : 0;
   return {a,field,score:score+(field?.weight||0)+boost};
 }).filter(o=>!adjustable||o.field).sort((a,b)=>b.score-a.score);
 return rank[0];
}
export function predict(query,ctx){
 const {state,readings,l}=ctx;
 const match=matchPart(query,ctx,true);
 if(!match)return "Add an adjustable component, then ask what happens if you change it.";
 const {a,field:{key,min,max,step,names,i}}=match;
 const old=a.p[i];
 const text=query.toLowerCase();
 const target=text.match(/(?:\bto\b|=)\s*(-?\d+\.?\d*)/u)?.[1]??text.match(/(-?\d+\.?\d*)\s*(?:v|a|ohms?|ω|mm|cm|ml)\b/u)?.[1];
 const down=/decreas|smaller|less|lower|reduc|narrow/.test(text);
 const direct=target!=null;
 let v=direct?Number(target):names?(old+1)%(max+1):/double|twice/.test(text)?old*2:/half|halve/.test(text)?old/2:old+(down?-1:1)*Math.max(step,Math.abs(old)*.25);
 v=+(Math.min(max,Math.max(min,Math.round(v/step)*step))).toPrecision(8);
 if(old===v)return partLabel(a)+" · "+key+" = "+fmt(old)+". Choose another value in the range "+fmt(min)+" – "+fmt(max);
 const copy=structuredClone(state);
 copy.parts.find(x=>x.id===a.id).p[i]=v;
 const simulation=simulate(copy),predicted=observe(copy,l,simulation);
 const changed=Object.keys(readings).filter(k=>!k.includes(" · set ")&&Number.isFinite(predicted[k])&&fmt(readings[k])!==fmt(predicted[k]));
 const compact=changed.filter(k=>!k.includes(" · "));
 const delta=(compact.length?compact:changed).slice(0,3).map(k=>short(k)+" · "+fmt(readings[k])+" → "+fmt(predicted[k])).join("\n");
 const setting=n=>names?names[n]:fmt(n);
 return ["Prediction on a copy of your bench",partLabel(a)+" · "+key+" "+setting(old)+" → "+setting(v),delta||"I see no change in the measured values.",simulation.warnings[0]].filter(Boolean).join("\n");
}
function wiring({plan,state,warning,fault}){
 if(fault)return [fault.title+" · "+fault.detail,fault.reason,fault.fix].join("\n");
 const wrong=plan?.wrong[0],pair=wrong||plan?.needed[0];
 if(plan?.missing.length)return "Add "+plan.missing.map(nameOf).join(", ");
 if(pair)return ((wrong?"Disconnect ":"Connect ")+pair.map(pin=>pinName(pin,state.parts)).join(" ↔ "))+"\nSelect both terminals to connect them. Select a lead to remove it.";
 return warning||"Put the ammeter in series and the voltmeter across the load. Use the key to open the path while rewiring.";
}
function plotAdvice(l,state,readings){
 const rows=sampleRows(state,state.trials?.at(-1)?.group);
 const [x,y,linear]=state.axes||[...Object.keys(rows[0]||readings).slice(0,2),!curve(l)];
 if(!y)return "Record values for two quantities to choose graph axes.";
 const plan="Open Notebook and plot "+short(y)+" against "+short(x)+". ";
 const relation=l?.kind==="rho"?"The gradient of V vs I gives R. Multiply by πd²/(4L) to get ρ.":l?.id===52?"The slope of T² vs L is 4π²/g.":"";
 return [plan,relation,...analyse(rows,x,y,l,linear).details].filter(Boolean).join("\n");
}
function contextReply(query,ctx,force){
 const {state,warning,plan,readings,result,l}=ctx;
 const {a}=matchPart(query,ctx)||{};
 const topic=l||(ctx.coach?ctx.coach.lesson:guess(state));
 const {label,confidence}=recognise(query);
 const match=vivaMatch(query);
 if(!force&&match.confidence>.68&&match.confidence>confidence){
    const q=quiz(lessons[match.label]);
    return q.question+"\n"+q.answer;
 }
 const plain=query.toLowerCase().trim();
 if(!force&&(/^(what is|what does|define|meaning of|explain)\b/.test(plain))){
   const definition=glossary.find(([re])=>re.test(plain));
   if(definition)return definition[1];
 }
 const intent=force||(/zero error/.test(plain)?"calibration":confidence>.1?label:null);
 const p=l?progress(l,state):null;
 const hint=()=>(p?.hint||"Change one parameter at a time and record each result.");
 const generic="Select an instrument or choose an experiment. I can check wiring, interpret readings, suggest a graph or predict a change.";
 const status=warning||"No setup warning right now.";
 if(!l&&!ctx.fault&&ctx.coach?.title&&["setup","wire","next"].includes(intent)){
   return [status,"Likely setup · "+ctx.coach.title,ctx.coach.lead,ctx.coach.advice].filter(Boolean).join("\n");
 }
 switch(intent){
   case "trend":return predict(query,ctx);
   case "setup":return !state.parts.length&&!l?generic:ctx.fault||plan?.wrong.length?wiring(ctx):[status,warning?topic?topic.method:"":list(readings)].filter(Boolean).join("\n");
   case "wire":return wiring(ctx);
   case "graph":return plotAdvice(topic,state,readings);
   case "calibration":{
     const options=[a,...state.parts].filter(Boolean);
     for(const part of options){
       const info=indication(part,result.out[part.id]||{},state);
       if(info)return partLabel(part)+" · "+info.key+"\nLeast count = "+fmt(info.step)+" · Zero error = "+fmt(info.offset)+"\nSubtract the signed zero error from the reading. In Bench settings enable Realistic readings, then select this part → Magnify scale → close the view → Calibrate zero.";
     }
     return "A scale’s least count is the smallest interval you can resolve. Select an instrument with a scale to practise reading it.";
   }
   case "data":return [list(readings)||generic,warning,state.rows.length>1?plotAdvice(topic,state,readings):""].filter(Boolean).join("\n");
   case "error":return [topic?caution(topic):"","In Notebook, calculate |measured − accepted| / |accepted| × 100. The accepted value must be non-zero."].filter(Boolean).join("\n");
   case "viva":if(topic){const q=quiz(topic);return q.question+"\nTry explaining it first. Ask me the same question to check your reasoning."}break;
   case "report":return "Use Record for each trial. In Notebook, choose axes and write what changed, the result with units and one limitation. Download the PDF or CSV there.";
   case "record":return (p?p.count+"/"+p.need+" · ":"")+hint()+"\n"+"Only distinct, relevant settings advance the guide. Repeats still go into the notebook.";
   case "theory":if(topic)return [topic.title,topic.theory,topic.method].join("\n");break;
   case "equipment":if(a)return partLabel(a)+"\n"+gear[a.type].description;break;
   case "next":
     if(warning)return ctx.fault||plan?.missing.length||plan?.wrong.length||plan?.needed.length?wiring(ctx):status;
     if(p?.ready)return state.viva?.correct?plotAdvice(l,state,readings):quiz(l).question;
     if(topic)return topic.method+"\n"+hint();
     break;
 }
 return generic;
}

export function createTutor(context){
 const el=$("tutor");
 el.innerHTML=`<div class="row"><h2>Lab tutor</h2><button id="clearChat" class="link">Clear</button></div>
 <p class="hint" id="tutorContext"></p><section id="circuitCoach" hidden></section><div id="conversation" role="log" aria-live="polite"></div>
 <form id="ask"><label>Ask about this bench<textarea id="question" rows="2" maxlength="350" placeholder="What if I double the voltage?"></textarea></label>
 <button class="primary wide" type="submit">Ask tutor</button></form>
 <div id="suggestions"></div>
 <label id="onDevice" hidden class="check"><input type="checkbox" id="model"> Explain with browser AI</label>
 <p class="hint">Local AI matches questions to lab topics and runs predictions on a copy of your setup. Check conclusions against your observations.</p>`;
 const coach=createCoach(context);
 const history=$("conversation"),input=$("question");
 let previous;
 function clear(){
   history.replaceChildren();input.value="";
 }
 $("clearChat").onclick=clear;
 const post=(text,role)=>{
   const message=document.createElement("p");
   message.className=role;history.append(message);
   const ctx=context();
   const source=role==="reply"?tutorMath(text,ctx?.l||coach.prediction?.lesson||guess(ctx?.state||{parts:[]})):text;
   typeset(message,source,text).then(()=>{history.scrollTop=history.scrollHeight});
   while(history.children.length>12)history.firstElementChild.remove();
   history.scrollTop=history.scrollHeight;
   return message;
 };
 // Use an already-installed browser model only on request. Send no notes,
 // saved work or identity data to the browser model or to remote services.
 let canExplain=false;
 if(globalThis.LanguageModel?.availability){
   LanguageModel.availability().then(status=>{
      canExplain=status==="available";$("onDevice").hidden=!canExplain;
   }).catch(()=>{});
 }
 async function explain(question,answer,ctx){

   const response=post("Thinking on this device…","reply");
   let model;
   try{
     model=await LanguageModel.create({initialPrompts:[{role:"system",content:"You are a physics teacher. Answer in at most 65 words. Only explain the supplied virtual physics bench result. Do not invent readings or change calculated values. Ask one useful follow-up question. Decline unrelated topics."}]});
     const message=await model.prompt(JSON.stringify({topic:ctx.l?.title||"Physics",formula:ctx.l?.theory,question,verified:answer}));
     if(response.isConnected)typeset(response,"Browser AI · "+message);
   }catch{response.remove()}
   finally{model?.destroy();history.scrollTop=history.scrollHeight}
 }
 const ask=(text,force)=>{
   if(!text.trim())return;
   const ctx=context();
   if(!ctx)return;
   post(text,"question");input.value="";
   const answer=contextReply(text,{...ctx,coach:coach.prediction},force);
   post(answer,"reply");
   if(canExplain&&$("model").checked&&ctx.l?.subject.startsWith("Physics"))explain(text,answer,ctx);
 };
 $("ask").onsubmit=e=>{e.preventDefault();ask(input.value)};
 input.onkeydown=e=>{
    if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();ask(input.value)}
 };
 for(const [title,intent] of [["Check setup","setup"],["Next step","next"],["Predict a change","trend"],["Plot graph","graph"],["Formula","theory"],["Quiz me","viva"]])action($("suggestions"),title,()=>ask(title,intent));
 return ()=>{
   const ctx=context();
   coach.refresh();
   const key=ctx?.l?.id??-1;
   if(key!==previous){clear();previous=key}
   if(!ctx)return;
   $("onDevice").hidden=!canExplain||!ctx.l?.subject.startsWith("Physics");
   $("tutorContext").textContent=(ctx.l?ctx.l.title:"Free lab")+" · "+ctx.state.parts.length+ " items · "+ctx.state.rows.length+" readings";
 };
}
