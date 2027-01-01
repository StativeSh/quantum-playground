import { $,read,write,modal,show,content,action,download,notify,storageWarning } from "./ui.js";

import { lessons } from "./lessons.js";
import { progress } from "./learning.js";
import { hasRecord } from "./assessment.js";
import { check,simulate } from "./physics.js";
import { limit,newId,toCode,fromCode,assignmentSpec,submissionSpec,csvCell } from "./transfer.js";

const tasks=()=>read("teacher",[]);
const inbox=id=>read("inbox-"+id,[]);
const saving=(key,data)=>write(key,data)||Boolean(storageWarning());
const file=(data,name)=>download(new Blob([JSON.stringify(data)],{type:"application/json"}),name+".json");
const local="Stored in this browser. Share links or files directly with your class. No account or automatic upload.";
const invalid="This file or link is invalid, too large or for a different assignment.";
function para(text,parent=content,cls=""){
 const p=document.createElement("p");p.textContent=text;p.className=cls;parent.append(p);return p;
}
function due(a){
 return a.due?"Due "+new Date(a.due+"T00:00").toLocaleDateString():"";
}
function describe(a){
 const l=lessons[a.lesson];
 para([l.subject,l.title,due(a)].filter(Boolean).join(" · "),content,"hint");
 if(a.instructions)para(a.instructions,content,"instructions");
}
function fileInput(title,handle,multiple=false){
 const label=document.createElement("label");
 label.textContent=title;
 const input=document.createElement("input");
 input.id="importFile";input.type="file";input.accept=".json,application/json";input.multiple=multiple;
 const error=para("",label,"error");
 input.onchange=async()=>{
    const files=[...input.files];
    try{
      if(files.length>100||files.some(f=>f.size>limit))throw Error();
      const objects=await Promise.all(files.map(async f=>JSON.parse(await f.text())));
      handle(objects);
    }catch{error.textContent=invalid}
    input.value="";
 };
 label.append(input);content.append(label);
}
function score(item){
 const {index,state}=item.snapshot;
 const l=lessons[index],{count,need}=progress(l,state);
 const setup=count>0||!check(state,l,simulate(state));
 const proposed=(setup?2:0)+Math.floor(4*count/need)+(state.viva?.correct?2:0)+(hasRecord(state)?2:0);
 return {count,need,proposed,points:item.mark??proposed};
}
export function setupClass({current,begin,finish,review,peers,canStart}){
 let active;
 function launch(a){
   if(!canStart())return;
   modal.close();
   active=a;
   saving("activeTask",a);
   saving("recentTasks",[a,...read("recentTasks",[]).filter(x=>x.id!==a.id)].slice(0,15));
   begin(a,read("homework-"+a.id,null));
   const bar=$("session");
   bar.hidden=false;bar.replaceChildren();
   const span=document.createElement("span");span.textContent=a.title;bar.append(span);
   action(bar,"Details",details).id="details";
   action(bar,"Hand in",submit,"primary").id="handIn";
   action(bar,"Leave",leave).id="leaveTask";
 }
 function leave(){
   if(!active)return;
   saving("activeTask",null);
   modal.close();
   active=null;finish();
 }
 function details(){
    show(active.title,"classView");describe(active);
    para("Work is saved here. Export your attempt and give the file to your teacher. Leaving keeps your draft on this device.");
    action(content,"Hand in",submit,"primary");
    action(content,"Leave assignment",leave);
 }
 function submit(){
   const a=active;
   if(!a)return;
   const snap=current();
   const {count,need}=progress(lessons[a.lesson],snap.state);
   show("Hand in assignment","classView");
   describe(a);
   para("Valid observations"+" · "+count+"/"+need+" · "+"Viva"+" "+(snap.state.viva?.correct?"✓":"–")+" · "+"Conclusion"+" "+(hasRecord(snap.state)?"✓":"–"));
   content.insertAdjacentHTML("beforeend",`<label>Student name or roll number<input id="studentCode" maxlength="50" autocomplete="off"></label>`);
   para("The JSON file contains your name or roll number, apparatus, readings, viva status and notes. Send this file to your teacher yourself. You can keep working after export.",content,"hint");
   const status=para("",content,"error");
   const save=action(content,"Download submission",()=>{
     const student=$("studentCode").value.trim();
     if(!student||!snap.state.rows.length){status.textContent="Enter a name or roll number and record at least one observation.";return}
     try{
       const submission=submissionSpec({type:"lab-work-1",id:newId(),assignment:a.id,student,date:Date.now(),snapshot:snap});
       if(new Blob([JSON.stringify(submission)]).size>limit)throw Error();
       file(submission,"work-"+a.id.slice(0,8));
       status.textContent="Saved. Share the downloaded file with your teacher.";
       status.className="success";
     }catch{status.textContent="Cannot export this attempt. Save your PDF, then reduce the number of readings or extra items."}
   },"primary");
   save.id="downloadWork";
   action(content,"Back to bench",()=>modal.close());
 }
 function preview(input){
   const a=assignmentSpec(input);
   show(a.title,"classView");describe(a);
   para(local);
   const resume=read("homework-"+a.id,null);
   action(content,resume?"Resume assignment":"Start assignment",()=>launch(a),"primary").id="acceptTask";
 }
 function fromLink(){
   if(!location.hash.startsWith("#assign=")||!canStart())return;
   try{preview(fromCode(location.hash.slice(8)))}
   catch{notify(invalid)}
   try{history.replaceState(null,"",location.pathname+location.search)}catch{}
 }
 function home(){
   if(active)return details();
   show("Classroom","classView");
   const homeActions=document.createElement("div");homeActions.className="choices";content.append(homeActions);
   for(const [name,help,id,fn] of [
    ["Work together","Share a live bench with one classmate.","pairUp",peers],
    ["Open assignment","Open a teacher’s link or load a class file.","studentView",student],
    ["Teacher dashboard","Assign work, review submissions and export marks.","teacherView",teacher]
   ]){
     const button=action(homeActions,name,fn);
     button.id=id;
     const desc=document.createElement("span");desc.textContent=help;button.append(desc);
   }
   para(local,content,"hint");
 }
 function student(){
   show("Open assignment","classView");
   content.innerHTML=`<label>Paste an assignment link<textarea rows="3" id="assignmentURL" maxlength="18000"></textarea></label>`;
   const error=para("",content,"error");
   action(content,"Open",()=>{
     try{preview(fromCode($("assignmentURL").value.trim().split("#assign=").at(-1)))}catch{error.textContent=invalid}
   },"primary").id="loadLink";
   fileInput("Or choose an assignment file",([a])=>preview(a));
   for(const a of read("recentTasks",[]))action(content,"Resume · "+a.title,()=>preview(a),"wide");
   action(content,"Back",home);
 }
 function teacher(){
    show("Teacher dashboard","classView");
    para(local,content,"hint");
    action(content,"New assignment",create,"primary").id="newTask";
    action(content,"Back",home);
    const data=tasks();
    if(!data.length)para("Create your first assignment and share the link with your students.");
    for(const a of data){
       const n=inbox(a.id).length;
       const b=action(content,a.title,()=>manage(a),"wide classRow");
       b.dataset.taskId=a.id;
       const desc=document.createElement("span");
       desc.textContent=[lessons[a.lesson].subject,due(a),n+" submissions"].filter(Boolean).join(" · ");b.append(desc);
    }
    fileInput("Restore an assignment from its original JSON file",([input])=>{
       const a=assignmentSpec(input);
       const exists=tasks().find(task=>task.id===a.id);
       if(exists)manage(exists);
       else if(saving("teacher",[a,...tasks()]))manage(a);
    });
 }
 function create(){
    show("New assignment","classView");
    const now=lessons[current().index];
    content.innerHTML=`<label>Course<select id="taskSubject"></select></label>
    <label>Experiment<select id="taskLesson"></select></label>
    <label>Title<input id="taskTitle" maxlength="90"></label>
    <label>Instructions<textarea id="taskNotes" maxlength="800" rows="4"></textarea></label>
    <label>Due date (optional)<input type="date" id="dueDate"></label>`;
    const subject=$("taskSubject"),select=$("taskLesson"),title=$("taskTitle");
    for(const s of new Set(lessons.map(l=>l.subject)))subject.add(new Option(s,s,false,s===now.subject));
    const fill=()=>{
      select.replaceChildren();
      for(const l of lessons.filter(l=>l.subject===subject.value))select.add(new Option(l.section+" · "+l.title,l.id,false,l===now));
      title.value=lessons[+select.value].title;
    };
    subject.onchange=fill;fill();
    select.onchange=()=>title.value=lessons[+select.value].title;
    para("The shared link includes your instructions. Leave personal information out.",content,"hint");
    action(content,"Create assignment",()=>{
       if(!$("dueDate").reportValidity())return;
       const a=assignmentSpec({type:"lab-task-1",id:newId(),title:title.value.trim()||lessons[+select.value].title,lesson:+select.value,due:$("dueDate").value,instructions:$("taskNotes").value.trim()});
       if(saving("teacher",[a,...tasks()]))manage(a);
    },"primary").id="createTask";
    action(content,"Cancel",teacher);
 }
 function manage(a){
   show(a.title,"classView");describe(a);
   action(content,"All assignments",teacher);
   action(content,"Student preview",()=>preview(a));
   const url=location.href.split("#")[0]+"#assign="+toCode(a);
   if(/^https?:/.test(location.protocol)){
      content.insertAdjacentHTML("beforeend",`<label>Share this assignment link<input id="taskLink" readonly></label>`);
      $("taskLink").value=url;
      action(content,"Copy link",async e=>{
         $("taskLink").select();
         try{await navigator.clipboard.writeText(url);e.target.textContent="Copied"}
         catch{e.target.textContent="Link selected. Use Copy."}
      },"primary").id="copyLink";
   }
   action(content,"Download assignment",()=>file(a,"assignment-"+a.id.slice(0,8))).id="downloadTask";
   const list=inbox(a.id);
   content.insertAdjacentHTML("beforeend",`<h3>Submissions · ${list.length}</h3>`);
   fileInput("Import student JSON files",items=>{
     const submissions=items.map(submissionSpec);
     const combined=inbox(a.id);
     for(const work of submissions){
       if(work.assignment!==a.id||work.snapshot.index!==a.lesson)throw Error();
       if(!combined.some(s=>s.id===work.id))combined.unshift(work);
     }
     if(saving("inbox-"+a.id,combined))manage(a);
   },true);
   if(list.length){
     const total=list.reduce((sum,s)=>sum+score(s).points,0);
     para("Average"+" · "+(total/list.length).toFixed(1)+"/10");
     action(content,"Export gradebook (CSV)",()=>{
        const rows=[["Student","Assignment","Submitted","Observations","Target","Suggested /10","Teacher /10","Feedback"]];
        for(const item of list){
          const {count,need,proposed}=score(item);
          rows.push([item.student,a.title,new Date(item.date).toISOString(),count,need,proposed,item.mark??"",item.feedback||""]);
        }
        download(new Blob(["\ufeff"+rows.map(r=>r.map(csvCell).join(",")).join("\r\n")],{type:"text/csv"}),"gradebook.csv");
     }).id="gradebook";
     for(const item of list){
       const {count,need,points}=score(item);
       const late=a.due&&item.date>new Date(a.due+"T23:59:59.999").getTime();
       const b=action(content,item.student+" · "+points+"/10",()=>inspectWork(a,item),"wide classRow");
       b.dataset.work=item.id;
       const meta=document.createElement("span");
       meta.textContent=[count+"/"+need+" observations",new Date(item.date).toLocaleString(),late?"Late":"",item.mark!=null?"Reviewed":"Suggested"].filter(Boolean).join(" · ");
       b.append(meta);
     }
   }
   action(content,"Delete assignment and submissions",()=>{
     if(confirm("Delete this assignment and its submissions from this browser?")){
         if(saving("teacher",tasks().filter(x=>x.id!==a.id))){saving("inbox-"+a.id,null);teacher()}
     }
   },"link").id="deleteTask";
 }
 function inspectWork(a,item){
   show(item.student,"classView");
   const {count,need,proposed}=score(item);
   const s=item.snapshot.state;
   para("Suggested score"+" · "+proposed+"/10");
   para("2 for valid setup, up to 4 for distinct observations, 2 for viva and 2 for a conclusion with a numerical result. Review imported evidence before awarding marks.",content,"hint");
   para(count+"/"+need+" observations · Viva "+(s.viva?.correct?"✓":"–"));
   para(s.notes||"No written conclusion.",content,"instructions");
   action(content,"Open a copy on bench",()=>{modal.close();review(structuredClone(item.snapshot))}).id="reviewWork";
   content.insertAdjacentHTML("beforeend",`<label>Teacher score /10<input id="teacherMark" type="number" min="0" max="10" step="0.5" required></label>
   <label>Feedback<textarea id="feedback" rows="3" maxlength="800"></textarea></label>`);
   $("teacherMark").value=item.mark??proposed;
   $("feedback").value=item.feedback||"";
   action(content,"Save review",()=>{
      if(!$("teacherMark").reportValidity())return;
      item.mark=+$("teacherMark").value;item.feedback=$("feedback").value;
      const list=inbox(a.id).map(x=>x.id===item.id?item:x);
      if(saving("inbox-"+a.id,list))manage(a);
   },"primary").id="saveReview";
   action(content,"Back",()=>manage(a));
   action(content,"Delete submission",()=>{
      if(confirm("Delete this submission?")&&saving("inbox-"+a.id,inbox(a.id).filter(x=>x.id!==item.id)))manage(a);
   },"link");
 }
 window.addEventListener("hashchange",fromLink);
 return {home,submit,restore(){
   const a=read("activeTask",null);
   if(a&&canStart())launch(assignmentSpec(a));
   else fromLink();
 }};
}
