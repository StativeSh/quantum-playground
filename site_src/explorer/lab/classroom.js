import { $,tr,read,write,modal,show,content,action,download,notify,storageWarning } from "./ui.js";
import { t,titleOf } from "./locale.js";
import { lessons } from "./lessons.js";
import { progress } from "./learning.js";
import { hasRecord } from "./assessment.js";
import { check,simulate } from "./physics.js";
import { limit,newId,toCode,fromCode,assignmentSpec,submissionSpec,csvCell } from "./transfer.js";

const tasks=()=>read("teacher",[]);
const inbox=id=>read("inbox-"+id,[]);
const saving=(key,data)=>write(key,data)||Boolean(storageWarning());
const file=(data,name)=>download(new Blob([JSON.stringify(data)],{type:"application/json"}),name+".json");
const local=tr("Stored in this browser. Share links or files directly with your class. No account or automatic upload.","काम इस ब्राउज़र में रहता है। कक्षा में लिंक या फ़ाइल खुद साझा करें। कोई खाता या स्वचालित अपलोड नहीं है।");
const invalid=tr("This file or link is invalid, too large or for a different assignment.","फ़ाइल या लिंक गलत, बहुत बड़ा या दूसरे कार्य का है।");
function para(text,parent=content,cls=""){
 const p=document.createElement("p");p.textContent=text;p.className=cls;parent.append(p);return p;
}
function due(a){
 return a.due?tr("Due ","अंतिम तिथि ")+new Date(a.due+"T00:00").toLocaleDateString():"";
}
function describe(a){
 const l=lessons[a.lesson];
 para([t(l.subject),titleOf(l),due(a)].filter(Boolean).join(" · "),content,"hint");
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
   action(bar,tr("Details","जानकारी"),details).id="details";
   action(bar,tr("Hand in","जमा करें"),submit,"primary").id="handIn";
   action(bar,tr("Leave","बाहर जाएं"),leave).id="leaveTask";
 }
 function leave(){
   if(!active)return;
   saving("activeTask",null);
   modal.close();
   active=null;finish();
 }
 function details(){
    show(active.title,"classView");describe(active);
    para(tr("Work is saved here. Export your attempt and give the file to your teacher. Leaving keeps your draft on this device.","यहाँ काम सहेजा जा रहा है। अपनी फ़ाइल डाउनलोड कर शिक्षक को दें। बाहर जाने पर भी काम सुरक्षित रहेगा।"));
    action(content,tr("Hand in","जमा करें"),submit,"primary");
    action(content,tr("Leave assignment","कार्य छोड़ें"),leave);
 }
 function submit(){
   const a=active;
   if(!a)return;
   const snap=current();
   const {count,need}=progress(lessons[a.lesson],snap.state);
   show(tr("Hand in assignment","कार्य जमा करें"),"classView");
   describe(a);
   para(tr("Valid observations","मान्य माप")+" · "+count+"/"+need+" · "+tr("Viva","मौखिक परीक्षा")+" "+(snap.state.viva?.correct?"✓":"–")+" · "+tr("Conclusion","निष्कर्ष")+" "+(hasRecord(snap.state)?"✓":"–"));
   content.insertAdjacentHTML("beforeend",`<label>${tr("Student name or roll number","नाम या अनुक्रमांक")}<input id="studentCode" maxlength="50" autocomplete="off"></label>`);
   para(tr("The JSON file contains your name or roll number, apparatus, readings, viva status and notes. Send this file to your teacher yourself. You can keep working after export.","JSON फ़ाइल में नाम या अनुक्रमांक, उपकरण, माप, मौखिक परीक्षा और नोट्स हैं। इसे अपने शिक्षक को खुद दें। डाउनलोड के बाद भी काम जारी रख सकते हैं।"),content,"hint");
   const status=para("",content,"error");
   const save=action(content,tr("Download submission","कार्य डाउनलोड करें"),()=>{
     const student=$("studentCode").value.trim();
     if(!student||!snap.state.rows.length){status.textContent=tr("Enter a name or roll number and record at least one observation.","नाम या अनुक्रमांक दर्ज करें और कम से कम एक माप लें।");return}
     try{
       const submission=submissionSpec({type:"lab-work-1",id:newId(),assignment:a.id,student,date:Date.now(),snapshot:snap});
       if(new Blob([JSON.stringify(submission)]).size>limit)throw Error();
       file(submission,"work-"+a.id.slice(0,8));
       status.textContent=tr("Saved. Share the downloaded file with your teacher.","सहेजा गया। फ़ाइल शिक्षक से साझा करें।");
       status.className="success";
     }catch{status.textContent=tr("Cannot export this attempt. Save your PDF, then reduce the number of readings or extra items.","फ़ाइल नहीं बनी। PDF सहेजकर अतिरिक्त माप या उपकरण घटाएं।")}
   },"primary");
   save.id="downloadWork";
   action(content,tr("Back to bench","मेज़ पर लौटें"),()=>modal.close());
 }
 function preview(input){
   const a=assignmentSpec(input);
   show(a.title,"classView");describe(a);
   para(local);
   const resume=read("homework-"+a.id,null);
   action(content,resume?tr("Resume assignment","कार्य जारी रखें"):tr("Start assignment","कार्य शुरू करें"),()=>launch(a),"primary").id="acceptTask";
 }
 function fromLink(){
   if(!location.hash.startsWith("#assign=")||!canStart())return;
   try{preview(fromCode(location.hash.slice(8)))}
   catch{notify(invalid)}
   try{history.replaceState(null,"",location.pathname+location.search)}catch{}
 }
 function home(){
   if(active)return details();
   show(tr("Classroom","कक्षा"),"classView");
   const homeActions=document.createElement("div");homeActions.className="choices";content.append(homeActions);
   for(const [name,help,id,fn] of [
    [tr("Work together","साथ में काम करें"),tr("Share a live bench with one classmate.","एक साथी के साथ लाइव मेज़ पर काम करें।"),"pairUp",peers],
    [tr("Open assignment","कार्य खोलें"),tr("Open a teacher’s link or load a class file.","शिक्षक के लिंक या फ़ाइल से कार्य खोलें।"),"studentView",student],
    [tr("Teacher dashboard","शिक्षक डैशबोर्ड"),tr("Assign work, review submissions and export marks.","कार्य दें, समीक्षा करें व अंक डाउनलोड करें।"),"teacherView",teacher]
   ]){
     const button=action(homeActions,name,fn);
     button.id=id;
     const desc=document.createElement("span");desc.textContent=help;button.append(desc);
   }
   para(local,content,"hint");
 }
 function student(){
   show(tr("Open assignment","कार्य खोलें"),"classView");
   content.innerHTML=`<label>${tr("Paste an assignment link","कार्य लिंक चिपकाएं")}<textarea rows="3" id="assignmentURL" maxlength="18000"></textarea></label>`;
   const error=para("",content,"error");
   action(content,tr("Open","खोलें"),()=>{
     try{preview(fromCode($("assignmentURL").value.trim().split("#assign=").at(-1)))}catch{error.textContent=invalid}
   },"primary").id="loadLink";
   fileInput(tr("Or choose an assignment file","या कार्य फ़ाइल चुनें"),([a])=>preview(a));
   for(const a of read("recentTasks",[]))action(content,tr("Resume · ","जारी रखें · ")+a.title,()=>preview(a),"wide");
   action(content,tr("Back","वापस"),home);
 }
 function teacher(){
    show(tr("Teacher dashboard","शिक्षक डैशबोर्ड"),"classView");
    para(local,content,"hint");
    action(content,tr("New assignment","नया कार्य"),create,"primary").id="newTask";
    action(content,tr("Back","वापस"),home);
    const data=tasks();
    if(!data.length)para(tr("Create your first assignment and share the link with your students.","पहला कार्य बनाकर लिंक विद्यार्थियों को दें।"));
    for(const a of data){
       const n=inbox(a.id).length;
       const b=action(content,a.title,()=>manage(a),"wide classRow");
       b.dataset.taskId=a.id;
       const desc=document.createElement("span");
       desc.textContent=[t(lessons[a.lesson].subject),due(a),n+tr(" submissions"," उत्तर")].filter(Boolean).join(" · ");b.append(desc);
    }
    fileInput(tr("Restore an assignment from its original JSON file","पुरानी JSON फ़ाइल से कार्य बहाल करें"),([input])=>{
       const a=assignmentSpec(input);
       const exists=tasks().find(task=>task.id===a.id);
       if(exists)manage(exists);
       else if(saving("teacher",[a,...tasks()]))manage(a);
    });
 }
 function create(){
    show(tr("New assignment","नया कार्य"),"classView");
    const now=lessons[current().index];
    content.innerHTML=`<label>${tr("Course","पाठ्यक्रम")}<select id="taskSubject"></select></label>
    <label>${tr("Experiment","प्रयोग")}<select id="taskLesson"></select></label>
    <label>${tr("Title","शीर्षक")}<input id="taskTitle" maxlength="90"></label>
    <label>${tr("Instructions","निर्देश")}<textarea id="taskNotes" maxlength="800" rows="4"></textarea></label>
    <label>${tr("Due date (optional)","अंतिम तिथि (वैकल्पिक)")}<input type="date" id="dueDate"></label>`;
    const subject=$("taskSubject"),select=$("taskLesson"),title=$("taskTitle");
    for(const s of new Set(lessons.map(l=>l.subject)))subject.add(new Option(t(s),s,false,s===now.subject));
    const fill=()=>{
      select.replaceChildren();
      for(const l of lessons.filter(l=>l.subject===subject.value))select.add(new Option(t(l.section)+" · "+titleOf(l),l.id,false,l===now));
      title.value=titleOf(lessons[+select.value]);
    };
    subject.onchange=fill;fill();
    select.onchange=()=>title.value=titleOf(lessons[+select.value]);
    para(tr("The shared link includes your instructions. Leave personal information out.","निर्देश साझा लिंक में होंगे। निजी जानकारी न डालें।"),content,"hint");
    action(content,tr("Create assignment","कार्य बनाएं"),()=>{
       if(!$("dueDate").reportValidity())return;
       const a=assignmentSpec({type:"lab-task-1",id:newId(),title:title.value.trim()||titleOf(lessons[+select.value]),lesson:+select.value,due:$("dueDate").value,instructions:$("taskNotes").value.trim()});
       if(saving("teacher",[a,...tasks()]))manage(a);
    },"primary").id="createTask";
    action(content,tr("Cancel","रद्द करें"),teacher);
 }
 function manage(a){
   show(a.title,"classView");describe(a);
   action(content,tr("All assignments","सभी कार्य"),teacher);
   action(content,tr("Student preview","विद्यार्थी दृश्य"),()=>preview(a));
   const url=location.href.split("#")[0]+"#assign="+toCode(a);
   if(/^https?:/.test(location.protocol)){
      content.insertAdjacentHTML("beforeend",`<label>${tr("Share this assignment link","यह कार्य लिंक साझा करें")}<input id="taskLink" readonly></label>`);
      $("taskLink").value=url;
      action(content,tr("Copy link","लिंक कॉपी करें"),async e=>{
         $("taskLink").select();
         try{await navigator.clipboard.writeText(url);e.target.textContent=tr("Copied","कॉपी हुआ")}
         catch{e.target.textContent=tr("Link selected. Use Copy.","लिंक चुना है। कॉपी करें।")}
      },"primary").id="copyLink";
   }
   action(content,tr("Download assignment","कार्य फ़ाइल डाउनलोड"),()=>file(a,"assignment-"+a.id.slice(0,8))).id="downloadTask";
   const list=inbox(a.id);
   content.insertAdjacentHTML("beforeend",`<h3>${tr("Submissions","जमा कार्य")} · ${list.length}</h3>`);
   fileInput(tr("Import student JSON files","विद्यार्थी JSON फ़ाइलें आयात करें"),items=>{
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
     para(tr("Average","औसत")+" · "+(total/list.length).toFixed(1)+"/10");
     action(content,tr("Export gradebook (CSV)","अंक सूची (CSV)"),()=>{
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
       meta.textContent=[count+"/"+need+tr(" observations"," प्रेक्षण"),new Date(item.date).toLocaleString(),late?tr("Late","विलंबित"):"",item.mark!=null?tr("Reviewed","समीक्षित"):tr("Suggested","प्रस्तावित")].filter(Boolean).join(" · ");
       b.append(meta);
     }
   }
   action(content,tr("Delete assignment and submissions","कार्य और जमा उत्तर मिटाएं"),()=>{
     if(confirm(tr("Delete this assignment and its submissions from this browser?","इस ब्राउज़र से यह कार्य और इसके उत्तर मिटाएं?"))){
         if(saving("teacher",tasks().filter(x=>x.id!==a.id))){saving("inbox-"+a.id,null);teacher()}
     }
   },"link").id="deleteTask";
 }
 function inspectWork(a,item){
   show(item.student,"classView");
   const {count,need,proposed}=score(item);
   const s=item.snapshot.state;
   para(tr("Suggested score","प्रस्तावित अंक")+" · "+proposed+"/10");
   para(tr("2 for valid setup, up to 4 for distinct observations, 2 for viva and 2 for a conclusion with a numerical result. Review imported evidence before awarding marks.","सही संयोजन के 2, अलग मापों के 4 तक, मौखिक परीक्षा के 2 और संख्यात्मक निष्कर्ष के 2 अंक। अंक देने से पहले प्रमाण जाँचें।"),content,"hint");
   para(count+"/"+need+tr(" observations · Viva "," माप · मौखिक परीक्षा ")+(s.viva?.correct?"✓":"–"));
   para(s.notes||tr("No written conclusion.","निष्कर्ष नहीं लिखा।"),content,"instructions");
   action(content,tr("Open a copy on bench","मेज़ पर प्रति खोलें"),()=>{modal.close();review(structuredClone(item.snapshot))}).id="reviewWork";
   content.insertAdjacentHTML("beforeend",`<label>${tr("Teacher score /10","शिक्षक के अंक /10")}<input id="teacherMark" type="number" min="0" max="10" step="0.5" required></label>
   <label>${tr("Feedback","टिप्पणी")}<textarea id="feedback" rows="3" maxlength="800"></textarea></label>`);
   $("teacherMark").value=item.mark??proposed;
   $("feedback").value=item.feedback||"";
   action(content,tr("Save review","समीक्षा सहेजें"),()=>{
      if(!$("teacherMark").reportValidity())return;
      item.mark=+$("teacherMark").value;item.feedback=$("feedback").value;
      const list=inbox(a.id).map(x=>x.id===item.id?item:x);
      if(saving("inbox-"+a.id,list))manage(a);
   },"primary").id="saveReview";
   action(content,tr("Back","वापस"),()=>manage(a));
   action(content,tr("Delete submission","उत्तर मिटाएं"),()=>{
      if(confirm(tr("Delete this submission?","यह उत्तर मिटाएं?"))&&saving("inbox-"+a.id,inbox(a.id).filter(x=>x.id!==item.id)))manage(a);
   },"link");
 }
 window.addEventListener("hashchange",fromLink);
 return {home,submit,restore(){
   const a=read("activeTask",null);
   if(a&&canStart())launch(assignmentSpec(a));
   else fromLink();
 }};
}
