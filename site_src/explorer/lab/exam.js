import { $,read,write,modal,show,content,action,storageWarning,fmt,escapeHTML } from "./ui.js";

import {lessons} from "./lessons.js";
import {quiz,progress} from "./learning.js";
import {drawPaper,grade,challenge,hasRecord} from "./assessment.js";

const labels=["Experiment A","Experiment B","Activity","Project"];
const maxima=[7,7,3,3];
const rules=()=>`<ol class="criteria">
<li><b>Experiments A and B · 7 each</b><br>2 for a valid arrangement, up to 3 for distinct observations and 2 for a calculation within 2%.</li>
<li><b>Activity and project · 3 each</b><br>1 for setup and up to 2 for observations.</li>
<li><b>Practical record · 5</b><br>Record a result in each task and write at least five words including a number in Notebook (1 each). Confirm a graph with two distinct x values in either experiment (1).</li>
<li><b>Viva · 5</b><br>One mark for each correct response.</li>
</ol>`;
const practice="CBSE practice · 30 marks";
const note="The mark distribution follows CBSE Physics. These automated checks assess a practice session, including record completeness. A teacher should review your work.";
const timerText=seconds=>[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,"0")).join(":");
export function setupExam({blank,begin,open,exit,review}){
 let paper,timer,failed=false;
 const left=()=>Math.max(0,Math.ceil((paper.deadline-Date.now())/1000));
 const current=()=>paper.tasks[paper.index];
 const answered=()=>paper.questions.filter(q=>q.selected!=null).length;
 function save(state){
   if(!paper)return;
   if(state)current().state=state;
   if(!write("attempt",paper)&&!failed){storageWarning();failed=true}
 }
 function intro(subject){
   if(paper){overview();return}
   show(practice,"examView");
   const last=read("lastPaper",null);
   content.innerHTML=`<p>Build two experiments, perform an activity, investigate a project and answer five viva questions. You can switch tasks at any time.</p>
   <div class="row"><label>Paper<select id="paper"></select></label>
   <label>Duration<select id="duration">${[180,90,45,15].map(m=>`<option value="${m}">${m} min</option>`).join("")}</select></label></div>
   ${rules()}
   <p class="hint">${note}</p><p>The clock keeps running if you leave. Work is saved in this browser and submitted when time runs out. Your regular bench is kept separately.</p>`;
   for(const s of ["Physics XII","Physics XI"])$("paper").add(new Option(s,s,false,subject===s));
   action(content,"Start random paper",()=>{
      const start=Date.now(),minutes=+$("duration").value;
      const data={...drawPaper($("paper").value),start,minutes,deadline:start+minutes*60000};
      for(const task of data.tasks)task.state=blank(task.id);
      launch(data);
   },"primary").id="startExam";
   if(last)action(content,"Last result"+" · "+grade(last).total+"/30",()=>result(last)).id="lastExam";
 }
 function launch(data){
   paper=data;
   begin({save,guide,expired});
   switchTask(paper.index);
   timer=setInterval(tick,500);
   tick();
 }
 function switchTask(i){
   modal.close();
   paper.index=i;
   const task=current();
   open(task.id,task.state);
   const bar=$("session");
   bar.hidden=false;
   bar.innerHTML=`<strong id="timeLeft" role="timer" aria-label="Remaining time">${timerText(left())}</strong><span>${labels[i]} · ${maxima[i]}</span>`;
   action(bar,"Tasks",overview).id="tasks";
   action(bar,"Viva",viva).id="viva";
   action(bar,"Submit",confirmSubmit,"primary").id="submitExam";
   save();
 }
 function guide(){
   const task=current(),l=lessons[task.id],s=task.state;
   const {count,need,hint}=progress(l,s);
   const el=$("guide");
   el.innerHTML=`<h2>${labels[paper.index]} · ${maxima[paper.index]}</h2>
   <p>${l.title}</p>
   <h3>Observations · ${count}/${need}</h3>
   <p>${hint}</p>
   <p class="hint">Build independently using Equipment. Record becomes available when the setup is valid.</p>`;
   if(paper.index<2){
      const {index,prompt}=challenge(task);
      el.insertAdjacentHTML("beforeend",`<h3>Calculation · 2</h3>
       <p>${index>=0?"Use observation "+(index+1)+" · ":"Record a reading first. "}${prompt}</p>
       <label>Your answer<input type="number" step="any" id="calculation" ${index<0?"disabled":""}></label>`);
      $("calculation").value=task.answer;
      $("calculation").oninput=e=>{task.answer=e.target.value;save()};
   }
   el.insertAdjacentHTML("beforeend",`<h3>Practical record</h3>
   <p>${hasRecord(s)?"✓ "+"Entry recorded.":"Add a conclusion in Notebook. Include a numerical observation in at least five words."}</p>`);
   action(el,"Open notebook",()=>$("book").click(),"wide");
   action(el,"View paper",overview,"wide");
   action(el,"Answer viva"+" · "+answered()+"/5",viva,"wide");
 }
 function overview(){
   show(paper.subject+" · "+practice,"examView");
   for(const [i,task] of paper.tasks.entries()){
     const l=lessons[task.id],{count,need}=progress(l,task.state);
     const row=action(content,"",()=>switchTask(i),"examRow"+(i===paper.index?" active":""));
     row.dataset.task=i;
     row.innerHTML=`<span><small>${labels[i]} · ${maxima[i]}</small><br>${l.title}</span><span>${count}/${need} →</span>`;
   }
   action(content,"Viva"+" · "+answered()+"/5",viva,"wide");
   content.insertAdjacentHTML("beforeend",rules());
   action(content,"Submit paper",confirmSubmit,"primary");
 }
 function viva(){
   show("Viva · 5 marks","examView");
   for(const [i,q] of paper.questions.entries()){
     const l=lessons[q.id],{question,answer,other}=quiz(l);
     const block=document.createElement("fieldset");
     block.innerHTML=`<legend>${i+1}. ${question}</legend>`;
     for(let j=0;j<2;j++){
       const label=document.createElement("label");
       const input=document.createElement("input");
       input.name="viva"+i;input.type="radio";input.checked=q.selected===j;
       input.onchange=()=>{q.selected=j;save();guide()};
       label.append(input,j===q.correct?answer:other);
       block.append(label);
     }
     content.append(block);
   }
   action(content,"Back to bench",()=>modal.close(),"primary");
   action(content,"View paper",overview);
 }
 function confirmSubmit(){
   show("Submit your paper?","examView");
   const complete=paper.tasks.filter(task=>progress(lessons[task.id],task.state).ready).length;
   content.innerHTML=`<p>Observation sets completed · ${complete}/4</p><p>Viva answers · ${answered()}/5</p>
   <p>Submission ends the timer and locks this attempt. Your last result will be replaced.</p>`;
   action(content,"Submit and see marks",()=>finish(false),"primary").id="confirmExam";
   action(content,"Keep working",()=>modal.close());
 }
 function finish(timedOut){
   const data=structuredClone(paper);
   paper=null;
   clearInterval(timer);
   data.submitted=Date.now();data.timedOut=timedOut;
   write("attempt",null);
   if(!write("lastPaper",data))storageWarning();
   exit();
   result(data);
 }
 function result(data){
   const marks=grade(data);
   show("Practice result","examView");
   content.innerHTML=`<div class="score"><strong id="marks">${marks.total} / 30</strong><small>${data.subject} · ${data.timedOut?"Time expired":"Submitted"} · ${new Date(data.submitted).toLocaleDateString()}</small></div>`;
   for(const [i,r] of marks.tasks.entries()){
     const task=data.tasks[i],l=lessons[task.id];
     const solution=i<2&&Number.isFinite(r.value)?`<p>${challenge(task).prompt} · Your answer ${escapeHTML(task.answer||"—")} · Expected ${fmt(r.value)}</p>`:"";
     content.insertAdjacentHTML("beforeend",`<div class="row"><h3>${labels[i]} · ${l.title}</h3><b>${r.points}/${maxima[i]}</b></div>
     <p>Setup ${r.setupPoints} · Observations ${r.evidence} (${r.count}/${r.need})${i<2?" · "+"Calculation"+" "+r.calculation:""}</p>${solution}`);
     action(content,"Review on bench",()=>{modal.close();review(task.id,structuredClone(task.state))},"link");
   }
   content.insertAdjacentHTML("beforeend",`<h3>Practical record · ${marks.record}/5</h3><p>${marks.tasks.map((r,i)=>labels[i]+" "+(r.record?"✓":"–")).join(" · ")} · Graph ${marks.graph?"✓":"–"}</p><h3>Viva · ${marks.viva}/5</h3>`);
   for(const q of data.questions){
     const {question,answer}=quiz(lessons[q.id]);
     const p=document.createElement("p");
     p.textContent=(q.selected===q.correct?"✓ ":q.selected==null?"– ":"✗ ")+question+" "+answer;
     content.append(p);
   }
   content.insertAdjacentHTML("beforeend",`<p class="hint">${note}</p>`);
   action(content,"Back to lab",()=>modal.close(),"primary");
   action(content,"New paper",()=>intro(data.subject));
 }
 function expired(){return !paper||!left()}
 function tick(){
   if(!paper)return;
   if(expired()){finish(true);return}
   $("timeLeft").textContent=timerText(left());
   $("timeLeft").classList.toggle("urgent",left()<300);
 }
 return {intro,resume(){
   const data=read("attempt",null);
   if(!data?.tasks||!data.tasks.every(t=>lessons[t.id]&&t.state?.parts))return false;
   launch(data);
   return true;
 }};
}
