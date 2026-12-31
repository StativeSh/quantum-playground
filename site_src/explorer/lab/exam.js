import { $,tr,hindi,read,write,modal,show,content,action,storageWarning,fmt,escapeHTML } from "./ui.js";
import {titleOf,t} from "./locale.js";
import {lessons} from "./lessons.js";
import {quiz,progress} from "./learning.js";
import {drawPaper,grade,challenge,hasRecord} from "./assessment.js";

const labels=[tr("Experiment A","प्रयोग A"),tr("Experiment B","प्रयोग B"),tr("Activity","गतिविधि"),tr("Project","परियोजना")];
const maxima=[7,7,3,3];
const rules=()=>`<ol class="criteria">
<li><b>${tr("Experiments A and B · 7 each","प्रयोग A और B · प्रत्येक 7")}</b><br>${tr("2 for a valid arrangement, up to 3 for distinct observations and 2 for a calculation within 2%.","सही संयोजन के 2, अलग मापों के 3 तक और 2% के भीतर गणना के 2 अंक।")}</li>
<li><b>${tr("Activity and project · 3 each","गतिविधि और परियोजना · प्रत्येक 3")}</b><br>${tr("1 for setup and up to 2 for observations.","संयोजन का 1 और मापों के 2 तक अंक।")}</li>
<li><b>${tr("Practical record · 5","प्रयोग अभिलेख · 5")}</b><br>${tr("Record a result in each task and write at least five words including a number in Notebook (1 each). Confirm a graph with two distinct x values in either experiment (1).","हर कार्य में माप लें और नोटबुक में संख्या सहित कम से कम पाँच शब्द लिखें (प्रत्येक 1)। किसी प्रयोग में दो अलग x मानों वाला ग्राफ़ चुनें (1)।")}</li>
<li><b>${tr("Viva · 5","मौखिक परीक्षा · 5")}</b><br>${tr("One mark for each correct response.","हर सही उत्तर का एक अंक।")}</li>
</ol>`;
const practice=tr("CBSE practice · 30 marks","सीबीएसई अभ्यास · 30 अंक");
const note=tr("The mark distribution follows CBSE Physics. These automated checks assess a practice session, including record completeness. A teacher should review your work.","अंक विभाजन सीबीएसई भौतिकी के अनुसार है। यह स्वचालित अभ्यास मूल्यांकन है। अपने शिक्षक से परिणाम जाँचें।");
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
   content.innerHTML=`<p>${tr("Build two experiments, perform an activity, investigate a project and answer five viva questions. You can switch tasks at any time.","दो प्रयोग, एक गतिविधि, एक परियोजना और पाँच मौखिक प्रश्न पूरे करें। आप कभी भी कार्य बदल सकते हैं।")}</p>
   <div class="row"><label>${tr("Paper","प्रश्नपत्र")}<select id="paper"></select></label>
   <label>${tr("Duration","समय")}<select id="duration">${[180,90,45,15].map(m=>`<option value="${m}">${m} ${tr("min","मिनट")}</option>`).join("")}</select></label></div>
   ${rules()}
   <p class="hint">${note}</p><p>${tr("The clock keeps running if you leave. Work is saved in this browser and submitted when time runs out. Your regular bench is kept separately.","बाहर जाने पर भी घड़ी चलेगी। काम इसी ब्राउज़र में सहेजा जाएगा और समय समाप्त होने पर जमा होगा। आपकी सामान्य मेज़ सुरक्षित रहेगी।")}</p>`;
   for(const s of ["Physics XII","Physics XI"])$("paper").add(new Option(t(s),s,false,subject===s));
   action(content,tr("Start random paper","प्रश्नपत्र शुरू करें"),()=>{
      const start=Date.now(),minutes=+$("duration").value;
      const data={...drawPaper($("paper").value),start,minutes,deadline:start+minutes*60000};
      for(const task of data.tasks)task.state=blank(task.id);
      launch(data);
   },"primary").id="startExam";
   if(last)action(content,tr("Last result","पिछला परिणाम")+" · "+grade(last).total+"/30",()=>result(last)).id="lastExam";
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
   bar.innerHTML=`<strong id="timeLeft" role="timer" aria-label="${tr("Remaining time","शेष समय")}">${timerText(left())}</strong><span>${labels[i]} · ${maxima[i]}</span>`;
   action(bar,tr("Tasks","कार्य"),overview).id="tasks";
   action(bar,tr("Viva","मौखिक परीक्षा"),viva).id="viva";
   action(bar,tr("Submit","जमा करें"),confirmSubmit,"primary").id="submitExam";
   save();
 }
 function guide(){
   const task=current(),l=lessons[task.id],s=task.state;
   const {count,need,hint}=progress(l,s);
   const el=$("guide");
   el.innerHTML=`<h2>${labels[paper.index]} · ${maxima[paper.index]}</h2>
   <p>${titleOf(l)}</p>
   <h3>${tr("Observations","प्रेक्षण")} · ${count}/${need}</h3>
   <p>${tr(hint,"अलग-अलग माप लें।")}</p>
   <p class="hint">${tr("Build independently using Equipment. Record becomes available when the setup is valid.","उपकरणों से स्वयं संयोजन बनाएं। सही संयोजन पर माप दर्ज कर सकेंगे।")}</p>`;
   if(paper.index<2){
      const {index,prompt}=challenge(task,hindi);
      el.insertAdjacentHTML("beforeend",`<h3>${tr("Calculation","गणना")} · 2</h3>
       <p>${index>=0?tr("Use observation ","प्रेक्षण संख्या ")+(index+1)+" · ":tr("Record a reading first. ","पहले माप दर्ज करें। ")}${prompt}</p>
       <label>${tr("Your answer","आपका उत्तर")}<input type="number" step="any" id="calculation" ${index<0?"disabled":""}></label>`);
      $("calculation").value=task.answer;
      $("calculation").oninput=e=>{task.answer=e.target.value;save()};
   }
   el.insertAdjacentHTML("beforeend",`<h3>${tr("Practical record","प्रयोग अभिलेख")}</h3>
   <p>${hasRecord(s)?"✓ "+tr("Entry recorded.","अभिलेख दर्ज हुआ।"):tr("Add a conclusion in Notebook. Include a numerical observation in at least five words.","नोटबुक में किसी माप की संख्या सहित कम से कम पाँच शब्दों में निष्कर्ष लिखें।")}</p>`);
   action(el,tr("Open notebook","नोटबुक खोलें"),()=>$("book").click(),"wide");
   action(el,tr("View paper","प्रश्नपत्र देखें"),overview,"wide");
   action(el,tr("Answer viva","मौखिक परीक्षा")+" · "+answered()+"/5",viva,"wide");
 }
 function overview(){
   show(t(paper.subject)+" · "+practice,"examView");
   for(const [i,task] of paper.tasks.entries()){
     const l=lessons[task.id],{count,need}=progress(l,task.state);
     const row=action(content,"",()=>switchTask(i),"examRow"+(i===paper.index?" active":""));
     row.dataset.task=i;
     row.innerHTML=`<span><small>${labels[i]} · ${maxima[i]}</small><br>${titleOf(l)}</span><span>${count}/${need} →</span>`;
   }
   action(content,tr("Viva","मौखिक परीक्षा")+" · "+answered()+"/5",viva,"wide");
   content.insertAdjacentHTML("beforeend",rules());
   action(content,tr("Submit paper","प्रश्नपत्र जमा करें"),confirmSubmit,"primary");
 }
 function viva(){
   show(tr("Viva · 5 marks","मौखिक परीक्षा · 5 अंक"),"examView");
   for(const [i,q] of paper.questions.entries()){
     const l=lessons[q.id],{question,answer,other}=quiz(l,hindi);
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
   action(content,tr("Back to bench","मेज़ पर लौटें"),()=>modal.close(),"primary");
   action(content,tr("View paper","प्रश्नपत्र देखें"),overview);
 }
 function confirmSubmit(){
   show(tr("Submit your paper?","प्रश्नपत्र जमा करें?"),"examView");
   const complete=paper.tasks.filter(task=>progress(lessons[task.id],task.state).ready).length;
   content.innerHTML=`<p>${tr("Observation sets completed","पूरे प्रेक्षण समूह")} · ${complete}/4</p><p>${tr("Viva answers","मौखिक उत्तर")} · ${answered()}/5</p>
   <p>${tr("Submission ends the timer and locks this attempt. Your last result will be replaced.","जमा करने पर घड़ी बंद होगी और उत्तर नहीं बदल सकेंगे। पिछला परिणाम बदल जाएगा।")}</p>`;
   action(content,tr("Submit and see marks","जमा करें और अंक देखें"),()=>finish(false),"primary").id="confirmExam";
   action(content,tr("Keep working","जारी रखें"),()=>modal.close());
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
   show(tr("Practice result","अभ्यास परिणाम"),"examView");
   content.innerHTML=`<div class="score"><strong id="marks">${marks.total} / 30</strong><small>${t(data.subject)} · ${data.timedOut?tr("Time expired","समय समाप्त"):tr("Submitted","जमा किया")} · ${new Date(data.submitted).toLocaleDateString()}</small></div>`;
   for(const [i,r] of marks.tasks.entries()){
     const task=data.tasks[i],l=lessons[task.id];
     const solution=i<2&&Number.isFinite(r.value)?`<p>${challenge(task,hindi).prompt} · ${tr("Your answer","आपका उत्तर")} ${escapeHTML(task.answer||"—")} · ${tr("Expected","अपेक्षित")} ${fmt(r.value)}</p>`:"";
     content.insertAdjacentHTML("beforeend",`<div class="row"><h3>${labels[i]} · ${titleOf(l)}</h3><b>${r.points}/${maxima[i]}</b></div>
     <p>${tr("Setup","संयोजन")} ${r.setupPoints} · ${tr("Observations","प्रेक्षण")} ${r.evidence} (${r.count}/${r.need})${i<2?" · "+tr("Calculation","गणना")+" "+r.calculation:""}</p>${solution}`);
     action(content,tr("Review on bench","मेज़ पर समीक्षा करें"),()=>{modal.close();review(task.id,structuredClone(task.state))},"link");
   }
   content.insertAdjacentHTML("beforeend",`<h3>${tr("Practical record","प्रयोग अभिलेख")} · ${marks.record}/5</h3><p>${marks.tasks.map((r,i)=>labels[i]+" "+(r.record?"✓":"–")).join(" · ")} · ${tr("Graph","आलेख")} ${marks.graph?"✓":"–"}</p><h3>${tr("Viva","मौखिक परीक्षा")} · ${marks.viva}/5</h3>`);
   for(const q of data.questions){
     const {question,answer}=quiz(lessons[q.id],hindi);
     const p=document.createElement("p");
     p.textContent=(q.selected===q.correct?"✓ ":q.selected==null?"– ":"✗ ")+question+" "+answer;
     content.append(p);
   }
   content.insertAdjacentHTML("beforeend",`<p class="hint">${note}</p>`);
   action(content,tr("Back to lab","लैब में लौटें"),()=>modal.close(),"primary");
   action(content,tr("New paper","नया प्रश्नपत्र"),()=>intro(data.subject));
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
