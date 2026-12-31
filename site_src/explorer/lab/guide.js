import { $,action,tr,read,write,content,show,modal,panel,notify } from "./ui.js";
import {titleOf,methodOf,nameOf,advice,t} from "./locale.js";
import {lessons,layout} from "./lessons.js";
import {gear,item} from "./equipment.js";
import {quiz,progress,caution} from "./learning.js";
import {pinName} from "./connections.js";
import {bindStar,starred,starLabel,restoreIndex,practicalIndex} from "./stars.js";
import {art} from "./art.js";

export function dashboard(l,open,showStars=false){
 show(tr("Experiment library","प्रयोग संग्रह"),"library");
 const history=read("progress",{}),subjects=[...new Set(lessons.map(l=>l.subject))];
 let subject=showStars?"starred":l.subject;
 content.innerHTML=`<div class="courses"></div>
 <div class="filters"><input id="query" type="search" placeholder="${tr("Search titles or equipment","शीर्षक या उपकरण खोजें")}" aria-label="${tr("Search experiments","प्रयोग खोजें")}">
 <select id="chapter" aria-label="${tr("Chapter","अध्याय")}"></select>
 <select id="level" aria-label="${tr("Difficulty","कठिनाई")}">${["All levels","Starter","Intermediate","Advanced"].map((d,i)=>`<option value="${i?d:""}">${i?t(d):tr(d,"सभी स्तर")}</option>`).join("")}</select>
 <select id="status" aria-label="${tr("Progress","प्रगति")}"><option>${tr("All progress","सभी प्रयोग")}</option><option>${tr("In progress","जारी")}</option><option>${tr("Completed","पूर्ण")}</option><option>${tr("New","नए")}</option></select></div>
 <div class="row"><div id="total" role="status"></div><button id="restoreIndex" class="link" hidden>${tr("Restore nine practicals","नौ प्रयोग वापस लाएं")}</button></div><div id="catalogue"></div>`;
 const starTab=action(content.querySelector(".courses"),"",()=>{
   subject="starred";$("query").value="";$("level").selectedIndex=0;$("status").selectedIndex=0;switchCourse();
 });
 starTab.id="starred";starTab.dataset.course="starred";
 $("restoreIndex").onclick=()=>{restoreIndex();switchCourse()};
 for(const s of subjects){
   const b=action(content.querySelector(".courses"),t(s),()=>{subject=s;$("query").value="";switchCourse()});
   b.dataset.course=s;
 }
 const list=() => subject==="starred"?starred():lessons.filter(x=>x.subject===subject);
 function switchCourse(){
   for(const b of content.querySelectorAll("[data-course]"))b.classList.toggle("active",b.dataset.course===subject);
   $("chapter").replaceChildren(new Option(tr("All chapters","सभी अध्याय"),""));
   for(const c of new Set(list().map(x=>x.chapter)))$("chapter").add(new Option(t(c),c));
   renderList();
 }
 function renderList(){
   const favourites=subject==="starred";
   starTab.innerHTML=`<span aria-hidden="true">★</span> ${starLabel} · ${starred().length}`;
   $("restoreIndex").hidden=!favourites||practicalIndex.every(id=>starred().includes(lessons[id]));
   const s=$("query").value.trim().toLowerCase(), rows=list().filter(x=>{
     const match=[x.title,titleOf(x),x.chapter,x.section,...x.kit.flatMap(k=>[nameOf(k),gear[k].name])].join(" ").toLowerCase().includes(s);
     const status=history[x.id]?.done?2:history[x.id]?1:3;
     return match&&(!$("chapter").value||x.chapter===$("chapter").value)&&(!$("level").value||x.difficulty===$("level").value)&&(!$("status").selectedIndex||$("status").selectedIndex===status);
   });
   const finished=list().filter(x=>history[x.id]?.done).length;
   $("total").textContent=tr(`${rows.length} results · ${finished} of ${list().length} complete`,`${rows.length} परिणाम · ${list().length} में से ${finished} पूरे`);
   const catalogue=$("catalogue");catalogue.replaceChildren();
   let section,grid;
   for(const x of rows){
     const sectionName=favourites?starLabel:x.section;
     if(sectionName!==section){
       section=sectionName;
       if(!favourites)catalogue.insertAdjacentHTML("beforeend","<h3>"+t(section)+"</h3>");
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
     const prefix=favourites?(fileNumber?String(fileNumber).padStart(2,"0")+" · ":t(x.subject)+" · "):"";
     b.dataset.lesson=x.id;
     const d=history[x.id];
     const icon=({0:"amp",1:"bridge",2:"r",3:"r",4:"gal",5:"volt",6:"amp",7:"sono",9:"vm",11:"concave",16:"diode",27:"slit",33:"transformer"})[x.id]||x.instrument||x.kit.find(k=>!["battery","dc","key","ac","candle","needle","ray"].includes(k))||x.kit[0];
     b.innerHTML=`<svg viewBox="-75 -48 150 96" aria-hidden="true">${art(item(icon,0))}</svg><span><small>${prefix}${t(x.chapter)}</small><b>${titleOf(x)}</b><em>${t(x.difficulty)} · ${d?.done?tr("✓ Complete","✓ पूर्ण"):d?tr("In progress","जारी"):x.kit.length+tr(" items"," उपकरण")}</em></span>`;
   }
   if(favourites&&!list().length)catalogue.textContent=tr("Use the star on a practical to add it here.","यहाँ जोड़ने के लिए किसी प्रयोग पर तारा लगाएँ।");
   else if(!rows.length)catalogue.textContent=tr("Try another chapter or search term.","दूसरा अध्याय या शब्द चुनें।");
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
export function guide({l,state,plan,warning,add,reset,refine,example,recordViva,openBook,guided,assigned}){
 const el=$("guide");
 const open=el.querySelector("details")?.open;
 if(!guided){
  el.innerHTML=`<h2>${tr("Free lab","स्वतंत्र प्रयोग")}</h2><p>${tr("Choose equipment, then drag it into position. Select two terminals to add a lead. Tap a lead to disconnect it.","उपकरण चुनकर खिसकाएं। दो सिरों को चुनकर तार लगाएं। तार को छूकर हटाएं।")}</p>
  <p>${tr("Select a part for its controls. Drag a slider or a supply knob directly on the bench. Use arrow keys for fine position adjustments.","उपकरण के नियंत्रण के लिए उसे चुनें। स्लाइडर या स्रोत की घुंडी घुमाएं। तीर कुंजियों से स्थान बदलें।")}</p>
  <p>${tr("Optics use 6 units per cm. Place objects to the left and align centres horizontally.","प्रकाशिकी में 6 इकाई एक cm है। वस्तु बाईं ओर और केंद्र एक सीध में रखें।")}</p>`;
  action(el,tr("Start with a blank bench","खाली मेज़ से शुरू करें"),reset,"wide").id="blank";
  return;
 }
 const {count,need,ready,done,hint}=lessonProgress(l,state);
 const step=plan.missing.length?0:warning?1:!ready?2:!state.viva?.correct?3:4;
 const steps=[tr("Gather equipment","उपकरण जुटाएं"),tr("Set up","संयोजन"),tr("Take readings","माप लें"),tr("Viva","मौखिक परीक्षा"),tr("Analyse results","परिणाम")];
 const next=plan.missing[0],kit=plan.missing.length?l.kit.map(k=>nameOf(k)).join(", "):l.kit.length+tr(" items in place"," उपकरण तैयार");
 const copy=[kit,advice(warning)||tr("Setup checked","संयोजन सही है"),methodOf(l),tr("Check your reasoning.","अपनी समझ परखें।"),done?tr("Practical completed.","प्रयोग पूरा हुआ।"):tr("Write a conclusion in your notebook.","नोटबुक में निष्कर्ष लिखें।")];
 el.innerHTML=`<div class="row"><h2>${tr("Experiment guide","प्रयोग मार्गदर्शिका")}</h2><span class="tag">${done?"✓":step+1+" / 5"}</span></div>
 <div class="steps">${steps.map((label,i)=>`<div class="step ${done||i<step?"done":i===step?"now":""}"><span>${done||i<step?"✓":i+1}</span><div><b>${label}</b>${i===2?` <strong>${count}/${need}</strong>`:""}${i===step ||i===2?`<p>${copy[i]}</p>`:""}<div id="step${i}"></div></div></div>`).join("")}</div>
 <div class="formula">${l.theory}</div>
 <div id="hints"></div>
 <details><summary>${tr("Assembly reference","संयोजन संदर्भ")}</summary><p>${l.kit.map(k=>nameOf(k)).join(", ")}</p><div id="wiring"></div></details>
 <details><summary>${tr("Precautions & sources of error","सावधानियाँ और त्रुटियाँ")}</summary><p>${caution(l)}</p></details>
 <a class="hint" href="https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/${l.subject.split(" ")[0]}_SecP2_2026-27.pdf" target="_blank" rel="noopener">CBSE · 2026–27 ↗</a>`;
 if(open)el.querySelector("details").open=true;
 if(next)action($("step0"),tr("Add ","जोड़ें · ")+nameOf(next),()=>add(next),"primary wide");
 if(step===2)$("step2").insertAdjacentHTML("beforeend",`<div class="hint">${tr(hint,"हर बार संबंधित माप बदलें। एक ही मान दोहराने से प्रगति नहीं बढ़ेगी।")}</div>`);
 if(step===2){
   if(l.kind==="rho"&&count>=3)action($("step2"),tr("Change wire material","तार का पदार्थ बदलें"),()=>refine("wire"),"wide").id="secondWire";
   if(l.kind==="iv")action($("step2"),tr("Swap diode leads & meter","डायोड के तार और मीटर बदलें"),()=>refine("bias"),"wide").id="reverseBias";
   if(l.kind==="half"&&count===1&&state.parts.find(a=>a.type==="key")?.p[0])action($("step2"),tr("Close shunt key","शंट कुंजी लगाएँ"),()=>refine("shunt"),"wide").id="shuntKey";
 }
 if(step>=3){
   const q=quiz(l);
   $("step3").insertAdjacentHTML("beforeend",`<p>${q.question}</p>`);
   const options=l.id%2?[q.other,q.answer]:[q.answer,q.other];
   if(!state.viva?.correct)for(const a of options)action($("step3"),a,()=>recordViva(a===q.answer),"wide answer");
   if(state.viva)$("step3").insertAdjacentHTML("beforeend",`<p class="feedback">${state.viva.correct?tr("Correct. ","सही। ")+q.answer:tr("Try again. Review the formula and compare your readings.","फिर प्रयास करें। सूत्र और मापों की तुलना करें।")}</p>`);
   if(step===4)action($("step4"),tr("Open notebook","नोटबुक खोलें"),openBook,"primary wide");
 }
 const sample=layout(l);
 const pairs=plan.pairs.length?plan.pairs:sample.wires;
 const parts=plan.pairs.length?state.parts:sample.parts;
 $("wiring").innerHTML=pairs.map(pair=>"<p>"+pair.map(pin=>pinName(pin,parts)).join(" ↔ ")+"</p>").join("")||methodOf(l);
 const hints=$("hints");
 const messages=[
  warning?advice(warning):tr(hint,"उपकरण चुनें और एक बार में एक मान बदलें।"),
  plan.needed.length?tr("Follow the two lit terminals. A misplaced lead is marked in red.","चमकते सिरे जोड़ें। गलत तार लाल दिखाई देता है।"):methodOf(l),
  tr("Open Assembly reference to compare your layout. Show setup loads an example. Undo restores your work.","संयोजन संदर्भ देखें। उदाहरण लगाने के बाद पूर्ववत से अपना काम लौटाएं।")
 ];
 if(!done){
   const msg=document.createElement("p");msg.setAttribute("aria-live","polite");
   let n=0;
   action(hints,tr("Hint","संकेत"),()=>{msg.textContent=messages[n++%messages.length];if(n===3)el.querySelector("details").open=true},"link").id="hint";
   hints.append(msg);
 }
 if(!assigned)action(hints,tr("Show setup","उदाहरण दिखाएं"),example,"wide").id="example";
 if(state.parts.length)action(hints,tr("Build from scratch","खुद बनाएं"),reset,"wide").id="blank";
}

