import { theory } from "./equations.js";
import { typeset } from "./math.js";
import {leadList} from "./trainer-sockets.js";
import {reference} from "./reference.js";
import { $,action,read,write,content,show,modal,panel,notify } from "./ui.js";
import {lessons,layout} from "./lessons.js";
import {nameOf, item} from "./equipment.js";
import {quiz,progress,caution} from "./learning.js";
import {pinName} from "./connections.js";
import {bindStar,starred,starLabel,restoreIndex,practicalIndex} from "./stars.js";
import {art} from "./art.js";

export function dashboard(l,open,showStars=false){
 show("Experiment library","library");
 const history=read("progress",{}),subjects=[...new Set(lessons.map(l=>l.subject))];
 let subject=showStars?"starred":l.subject;
 content.innerHTML=`<div class="courses"></div>
 <div class="filters"><input id="query" type="search" placeholder="Search titles or equipment" aria-label="Search experiments">
 <select id="chapter" aria-label="Chapter"></select>
 <select id="level" aria-label="Difficulty">${["All levels","Starter","Intermediate","Advanced"].map((d,i)=>`<option value="${i?d:""}">${d}</option>`).join("")}</select>
 <select id="status" aria-label="Progress"><option>All progress</option><option>In progress</option><option>Completed</option><option>New</option></select></div>
 <div class="row"><div id="total" role="status"></div><button id="restoreIndex" class="link" hidden>Restore nine practicals</button></div><div id="catalogue"></div>`;
 const starTab=action(content.querySelector(".courses"),"",()=>{
   subject="starred";$("query").value="";$("level").selectedIndex=0;$("status").selectedIndex=0;switchCourse();
 });
 starTab.id="starred";starTab.dataset.course="starred";
 $("restoreIndex").onclick=()=>{restoreIndex();switchCourse()};
 for(const s of subjects){
   const b=action(content.querySelector(".courses"),s,()=>{subject=s;$("query").value="";switchCourse()});
   b.dataset.course=s;
 }
 const list=() => subject==="starred"?starred():lessons.filter(x=>x.subject===subject);
 function switchCourse(){
   for(const b of content.querySelectorAll("[data-course]")){
     b.classList.toggle("active",b.dataset.course===subject);
     b.setAttribute("aria-pressed",String(b.dataset.course===subject));
   }
   $("catalogue").scrollTop=0;
   $("chapter").replaceChildren(new Option("All chapters",""));
   for(const c of new Set(list().map(x=>x.chapter)))$("chapter").add(new Option(c,c));
   renderList();
 }
 function renderList(){
   const favourites=subject==="starred";
   starTab.innerHTML=`<span aria-hidden="true">★</span> ${starLabel} · ${starred().length}`;
   $("restoreIndex").hidden=!favourites||practicalIndex.every(id=>starred().includes(lessons[id]));
   const s=$("query").value.trim().toLowerCase(), rows=list().filter(x=>{
     const match=[x.title,x.chapter,x.section,...x.kit.map(nameOf)].join(" ").toLowerCase().includes(s);
     const status=history[x.id]?.done?2:history[x.id]?1:3;
     return match&&(!$("chapter").value||x.chapter===$("chapter").value)&&(!$("level").value||x.difficulty===$("level").value)&&(!$("status").selectedIndex||$("status").selectedIndex===status);
   });
   const finished=list().filter(x=>history[x.id]?.done).length;
   $("total").textContent=`${rows.length} results · ${finished} of ${list().length} complete`;
   const catalogue=$("catalogue");catalogue.replaceChildren();
   let section,grid;
   for(const x of rows){
     const sectionName=favourites?starLabel:x.section;
     if(sectionName!==section){
       section=sectionName;
       if(!favourites)catalogue.insertAdjacentHTML("beforeend","<h3>"+section+"</h3>");
       grid=document.createElement("div");grid.className="cardGrid";catalogue.append(grid);
     }
     const card=document.createElement("div");
     card.className="lessonCard";
     grid.append(card);
     const b=action(card,"",()=>{modal.close();open(x.id,favourites)},"entry");
     const star=action(card,"",null);
     star.dataset.star=x.id;
     bindStar(star,x,()=>{
        if(favourites){
          const oldChapter=$("chapter").value;
          switchCourse();
          if([...$("chapter").options].some(opt=>opt.value===oldChapter)){$("chapter").value=oldChapter;renderList()}
          starTab.focus({preventScroll:true});
        }else starTab.innerHTML=`<span aria-hidden="true">★</span> ${starLabel} · ${starred().length}`;
     });
     const fileNumber=practicalIndex.indexOf(x.id)+1;
     const prefix=favourites?(fileNumber?String(fileNumber).padStart(2,"0")+" · ":x.subject+" · "):"";
     b.dataset.lesson=x.id;
     const d=history[x.id];
     const icon=({0:"amp",1:"bridge",2:"r",3:"r",4:"gal",5:"volt",6:"amp",7:"sono",9:"vm",11:"concave",16:"diode",27:"slit",33:"transformer"})[x.id]||x.instrument||x.kit.find(k=>!["battery","dc","key","ac","candle","needle","ray"].includes(k))||x.kit[0];
     b.innerHTML=`<svg viewBox="-75 -48 150 96" aria-hidden="true">${art(item(icon,0))}</svg><span><small>${prefix}${x.chapter}</small><b>${x.title}</b><em>${x.difficulty} · ${d?.done?"✓ Complete":d?"In progress":x.kit.length+" items"}</em></span>`;
   }
   if(favourites&&!list().length)catalogue.textContent="Use the star on a practical to add it here.";
   else if(!rows.length)catalogue.textContent="Try another chapter or search term.";
 }
 for(const field of content.querySelectorAll(".filters>*"))field.oninput=renderList;
 switchCourse();
}

export function lessonProgress(l,state){
 const p=progress(l,state);
 const done=p.ready&&state.viva?.correct&&!!state.notes.trim();
 return {...p,done:!!done};
}
export function track(l,state){
 const record=read("progress",{}),p=lessonProgress(l,state);
 if(!state.rows.length&&!state.viva)return;
 if(record[l.id]?.done||record[l.id]?.count===p.count&&!p.done)return;
 record[l.id]={count:p.count,done:p.done};
 write("progress",record);
}
export function guide({l,state,result,plan,warning,add,reset,refine,example,recordViva,openBook,guided,assigned}){
 const el=$("guide");
 const open=el.querySelector("details")?.open;
 if(!guided){
  el.innerHTML=`<h2>Free lab</h2><p>Choose equipment, then drag it into position. Select two terminals to add a lead. Drag a lead to flex it. Click it to disconnect.</p>
  <p>Select a part for its controls. Drag a slider or a supply knob directly on the bench. Use arrow keys for fine position adjustments.</p>
  <p>Optics use 6 units per cm. Place objects to the left and align centres horizontally.</p>`;
  action(el,"Start with a blank bench",reset,"wide").id="blank";
  return;
 }
 const {count,need,ready,done,hint}=lessonProgress(l,state);
 const step=plan.missing.length?0:warning?1:!ready?2:!state.viva?.correct?3:4;
 const steps=["Gather equipment","Set up","Take readings","Viva","Analyse results"];
 const next=plan.missing[0],kit=plan.missing.length?l.kit.map(nameOf).join(", "):l.kit.length+" items in place";
 const task=state.trainer?(state.trainer.reverse?
   "Select 30 V and 100 µA. Turn the right dial and record three reverse readings. The notebook uses negative signs for reverse bias.":
   "Select 3 V and 10 mA. Turn the left dial and record three readings, then switch to reverse bias.") : l.id===0?"Set the current with the rheostat. Record three voltage and current pairs for each wire, then plot V against I.":l.method;
 const copy=[kit,warning||"All connections and equipment are in place.",task,"Check your reasoning.",done?"Practical completed.":"Write a conclusion in your notebook."];
 const completed=done&&step===4;
 const apparatus=state.trainer?"Silicon diode, two dual-range meters, two twin-socket voltmeter adapters and five patch leads. The switch and series protection are built in.":l.kit.map(nameOf).join(", ");
 const peek=[
   apparatus,
   "Arrange the apparatus as shown in the assembly reference below.",
   task,
   l.viva||"Answer a question about your observations.",
   "Compare your readings, calculate the result and write a conclusion in Notebook."
 ];
 el.innerHTML=`<div class="row procedure"><span class="mono">Procedure</span><span id="stepNumber" class="mono"></span></div>
 <div id="sequence" role="group" aria-label="Experiment steps"></div>
 <div id="currentStep"><div class="row"><h2>${steps[step]}</h2><div id="hintSpot"></div></div>
 <p>${copy[step]}</p>
 <div id="step${step}"></div></div>
 <div id="previewStep" hidden><h2></h2><p></p><button class="link">Return to current step</button></div>
 <div id="trialMeter"><div class="row"><span>Trials completed</span><b>${count} / ${need}</b></div>
 <div aria-hidden="true">${Array.from({length:need},(_,i)=>'<i class="'+(i<count?'filled':'')+'"></i>').join("")}</div></div>
 <div id="figureSlot"></div>
 <div class="formula">${l.theory}</div>
 <div id="hints"></div>
 <details><summary>Assembly reference</summary><p>${apparatus}</p><div id="wiring"></div></details>
 <details><summary>Precautions & sources of error</summary><p>${caution(l)}</p></details>
 <a class="hint" href="https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/${l.subject.split(" ")[0]}_SecP2_2026-27.pdf" target="_blank" rel="noopener">CBSE · 2026–27 ↗</a>`;
 typeset(el.querySelector(".formula"),theory(l),l.theory);
 reference($("figureSlot"),l,result,state.trainer && {...state.trainer,returnMeter:plan.returnMeter});
 function preview(n){
   const peekOnly=n!==step;
   $("stepNumber").textContent=(peekOnly?"Preview ":completed?"Complete · ":"Step ")+(n+1)+" of 5";
   $("currentStep").hidden=peekOnly;
   $("previewStep").hidden=!peekOnly;
   $("previewStep").querySelector("h2").textContent=steps[n];
   $("previewStep").querySelector("p").textContent=peek[n];
   [...$("sequence").children].forEach((btn,i)=>btn.setAttribute("aria-pressed",String(i===n)));
 }
 steps.forEach((label,i)=>{
   const complete=i<step||completed;
   const b=action($("sequence"),complete?"✓":String(i+1),()=>preview(i),complete?"passed":"");
   b.title=label;
   b.setAttribute("aria-label",label+(complete?", complete":""));
   if(i===step)b.setAttribute("aria-current","step");
 });
 $("previewStep").querySelector("button").onclick=()=>preview(step);
 preview(step);
 if(open)el.querySelector("details").open=true;
 if(next)action($("step0"),"Add "+nameOf(next),()=>add(next),"primary wide");

 if(step===2){
   if(l.kind==="rho"&&count>=3)action($("step2"),"Change wire material",()=>refine("wire"),"wide").id="secondWire";
   if(l.kind==="iv")action($("step2"),state.trainer?(state.trainer.reverse?"Switch to forward bias":"Switch to reverse bias"):"Swap diode leads & meter",()=>refine("bias"),"wide").id="reverseBias";
   if(l.kind==="half"&&count===1&&state.parts.find(a=>a.type==="key")?.p[0])action($("step2"),"Close shunt key",()=>refine("shunt"),"wide").id="shuntKey";
 }
 if(step===3){
   const q=quiz(l);
   $("step3").insertAdjacentHTML("beforeend",`<p>${q.question}</p>`);
   const options=l.id%2?[q.other,q.answer]:[q.answer,q.other];
   if(!state.viva?.correct)for(const a of options)action($("step3"),a,()=>recordViva(a===q.answer),"wide answer");
   if(state.viva)$("step3").insertAdjacentHTML("beforeend",`<p class="feedback">${state.viva.correct?"Correct. "+q.answer:"Try again. Review the formula and compare your readings."}</p>`);
 }
 if(step===4)action($("step4"),"Open notebook",openBook,"primary wide");
 const sample=layout(l);
 const pairs=plan.pairs.length?plan.pairs:sample.wires;
 const parts=plan.pairs.length?state.parts:sample.parts;
 $("wiring").innerHTML=state.trainer?leadList(state.trainer.reverse,plan.returnMeter,state.wires).map(([,,name])=>"<p>"+name+"</p>").join(""):pairs.map(pair=>"<p>"+pair.map(pin=>pinName(pin,parts)).join(" ↔ ")+"</p>").join("")||l.method;
 const hints=$("hints");
 const messages=[
  warning||hint,
  state.trainer?"Connect the current meter in series and the voltmeter across the diode. Use separate jacks on each voltmeter adapter for the diode and the rest of the circuit.":plan.needed.length?"Follow the two lit terminals. Check the highlighted yellow lead for wiring faults.":l.method,
  "Open Assembly reference to compare your layout. Show setup loads an example. Undo restores your work."
 ];
 if(!completed){
   const msg=document.createElement("p");msg.setAttribute("aria-live","polite");
   const showNext=step===2&&count>0;
   if(showNext)msg.textContent=hint;
   let n=showNext?1:0;
   action($("hintSpot"),"Hint",()=>{msg.textContent=messages[n++%messages.length];if(n===3)el.querySelector("details").open=true},"link").id="hint";
   msg.className="guideHint";$("currentStep").append(msg);
 }
 if(!assigned)action(hints,"Show setup",example,"wide").id="example";
 if(state.parts.length)action(hints,state.trainer?"Unplug all":"Start blank",reset,"wide").id="blank";
}

