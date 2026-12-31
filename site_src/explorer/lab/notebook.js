import {measureTable} from "../core.js";
import {$,tr,show,content,action,modal,download,notify,fmt} from "./ui.js";
import {titleOf,methodOf,nameOf,t} from "./locale.js";
import {quiz,caution,progress} from "./learning.js";
import {analyse,columns,groups,sampleRows,plotObservations,curve} from "./analysis.js";
import {makeReport} from "./report.js";
import {observation} from "./chemistry.js";

const sampleName=(g,i)=>g?tr("Wire ","तार ")+(i+1)+" · "+g.split("/").map((v,j)=>v+[" cm"," mm"," µΩ m"][j]).join(" · "):tr("Observations","प्रेक्षण");
function csv(state){
 const keys=columns(state.rows);
 const rows=state.rows.map((row,i)=>[state.trials?.[i]?.group||"", ...keys.map(k=>row[k]??"")]);
 const contents=[["Sample",...keys],...rows].map(row=>row.map(c=>'"'+String(c).replaceAll('"','""')+'"').join(",")).join("\r\n");
 download(new Blob(["\ufeff"+contents],{type:"text/csv"}),"observations.csv");
}
export function notebook({state,l,exam,change,checkpoint,redraw,assignment,submit}){
 show(tr("Practical notebook","प्रयोग नोटबुक"),"notebook");
 const rows=state.rows,keys=columns(rows),sets=groups(state);
 const title=l?titleOf(l):t("Free lab");
 const subject=l?t(l.subject):tr("Free lab","स्वतंत्र प्रयोग");
 const intro=[
    [tr("Aim","उद्देश्य"),title],
    [tr("Apparatus","उपकरण"),state.parts.map(a=>nameOf(a.type)).join(", ")||"—"]
 ];
 if(l&&!exam)intro.push([tr("Theory","सिद्धांत"),l.theory],[tr("Procedure","विधि"),methodOf(l)]);
 content.innerHTML=`<h2>${title}</h2>
 <div id="intro"></div>
 <details id="diagram"><summary>${tr("Apparatus diagram","उपकरण आरेख")}</summary></details>
 <div class="row"><h3>${tr("Observations","प्रेक्षण")} · ${rows.length}</h3>
 <select id="series" aria-label="Sample" ${sets.length<2?"hidden":""}></select></div>
 <div class="scroll" id="table"></div>
 <section id="chart" ${keys.length<2?"hidden":""}>
 <div id="graphPresets"></div>\n <div class="row"><label>${tr("X axis","X अक्ष")}<select id="x"></select></label><label>${tr("Y axis","Y अक्ष")}<select id="y"></select></label></div>
 <label class="check"><input type="checkbox" id="linear"> ${tr("Fit a straight line","सरल रेखा की ढाल")}</label>
 <canvas aria-label="Observation graph"></canvas>
 <p class="formula" id="fitText"></p>
 </section>
 <details id="compare" ${exam?"hidden":""}><summary>${tr("Calculate percentage error","प्रतिशत त्रुटि निकालें")}</summary>
 <div class="row"><label>${tr("Measured value","मापित मान")}<input type="number" step="any" id="measured"></label><label>${tr("Accepted value","मान्य मान")}<input type="number" step="any" id="reference"></label></div>
 <p id="error"></p></details>
 <label>${tr("Calculations and conclusion","गणना व निष्कर्ष")}<textarea id="notes" maxlength="5000"></textarea></label>
 <label ${exam?"hidden":""}>${tr("Name on PDF (optional)","पीडीएफ पर नाम (वैकल्पिक)")}<input id="student" maxlength="80"></label>
 <div id="reportActions"></div>`;
 for(const [name,v] of intro.slice(1)){
   const p=document.createElement("p");p.textContent=name+" · "+v;$("intro").append(p);
 }
 const diagram=$("bench").cloneNode(true);
 diagram.querySelector("#benchScene")?.removeAttribute("id");
 diagram.removeAttribute("id");diagram.removeAttribute("style");diagram.classList.add("diagram");
 for(const el of diagram.querySelectorAll("[tabindex],[data-control]")){
   for(const attr of ["tabindex","role","data-id","data-wire","data-pin","data-control","style"])el.removeAttribute(attr);
 }
 for(const el of diagram.querySelectorAll(".current,.glow"))el.remove();
 for(const el of diagram.querySelectorAll("[stroke-dasharray='5 3']"))el.setAttribute("fill","transparent");
 $("diagram").append(diagram);
 $("notes").value=state.notes;
 $("notes").oninput=e=>{state.notes=e.target.value;change()};
 if(exam)action($("chart"),tr("Use this graph in my record","अभिलेख के लिए ग्राफ़ चुनें"),e=>{
   const x=$("x").value,y=$("y").value;
   if(x===y||new Set(rows.filter(r=>Number.isFinite(r[x])&&Number.isFinite(r[y])).map(r=>r[x])).size<2){
     e.currentTarget.textContent=tr("Select two axes with at least two distinct x values.","दो अक्ष और कम से कम दो अलग x मान चुनें।");return;
   }
   state.axes=[x,y,$("linear").checked];
   e.currentTarget.textContent=tr("✓ Graph saved","✓ ग्राफ़ सहेजा गया");change();
 }).id="useGraph";
 const actions=$("reportActions");
 const referenceText=tr("Percentage error = |measured − accepted| / |accepted| × 100","प्रतिशत त्रुटि = |मापित − मान्य| / |मान्य| × 100");
 function compare(measured,reference){
   if(!Number.isFinite(measured)||!Number.isFinite(reference))return "";
   return reference===0?tr("Use a non-zero accepted value.","शून्येतर मान लें।"):referenceText+" = "+fmt(Math.abs((measured-reference)/reference)<1e-8?0:Math.abs((measured-reference)/reference)*100)+"%";
 }
 function setInfo(g,i){
   const groupRows=sampleRows(state,g),cols=columns(groupRows);
   const x=$("x").value,y=$("y").value;
   const analysis=cols.length>=2?analyse(groupRows,x,y,exam?null:l,$("linear").checked):null;
   const values=state.comparison?.[g]||[analysis?.value,analysis?.reference];
   const error=compare(...values);
   const summary=analysis?.details.join(" · ")||"";
   const evidence=l?.instrument?groupRows.map(r=>observation(l.instrument,r)).filter(Boolean).join(" · "):"";
   const detail=[summary,error,evidence].filter(Boolean).join("\n");
   const extra=l?.id===1?["Known (Ω)","X at null (Ω)","ρ (µΩ m)"]:l?.kind==="half"?["Initial θ","G at half (Ω)","k (µA/div)"]:[];
   const reportKeys=[...new Set([x,y,...extra,...cols].filter(k=>cols.includes(k)))].slice(0,5);
   return {rows:groupRows,keys:reportKeys,name:sampleName(g,i),analysis,x,y,detail,values};
 }
 function graph(){
   const g=$("series").value;
   const {analysis,values}=setInfo(g,sets.indexOf(g));
   if(!analysis)return;
   $("fitText").textContent=analysis.details.join(" · ");
   $("measured").value=Number.isFinite(values[0])?fmt(values[0]):"";
   $("reference").value=Number.isFinite(values[1])?fmt(values[1]):"";
   $("error").textContent=compare(...values)||referenceText;
   plotObservations(content.querySelector("canvas"),analysis,$("x").value,$("y").value);
 }
 function table(){
   const current=sampleRows(state,$("series").value),cols=columns(current);
   const data=measureTable({columns:cols.map(t)});
   for(const row of current)data.addRow(cols.map(k=>fmt(row[k])));
   $("table").replaceChildren(data.element);
   if(l?.instrument){
     const evidence=current.map(row=>observation(l.instrument,row)).filter(Boolean);
     if(evidence.length){const p=document.createElement("p");p.textContent=evidence.join(" · ");$("table").append(p)}
   }
   if(!current.length)$("table").textContent=tr("Record a reading on the bench to begin.","पहले मेज़ पर माप दर्ज करें।");
   else graph();
 }
 const selected=state.trials?.at(-1)?.group;
 sets.forEach((g,i)=>$("series").add(new Option(sampleName(g,i),g,false,g===selected)));
 $("series").onchange=table;
 for(const id of ["x","y"])keys.forEach(k=>$(id).add(new Option(t(k),k)));
 $("y").selectedIndex=1;
 if(l?.id===9&&keys.includes("Mirror (cm)")&&keys.includes("I₁ (cm)")){
   $("x").value="Mirror (cm)";$("y").value="I₁ (cm)";
 }
 $("linear").checked=!curve(l);
 if(state.axes && state.axes.slice(0,2).every(k=>keys.includes(k))){
   [$("x").value,$("y").value,$("linear").checked]=state.axes;
 }
 for(const key of ["x","y","linear"])$(key).onchange=()=>{
   state.axes=[$("x").value,$("y").value,$("linear").checked];
   state.comparison={};graph();change();
 };
 function preset(title,x,y,linear=false){
    if(!keys.includes(x)||!keys.includes(y))return;
    action($("graphPresets"),title,()=>{
      $("x").value=x;$("y").value=y;$("linear").checked=linear;$("x").onchange();
    });
 }
 if([8,10,28].includes(l?.id)){
   preset("u · v","u (cm)","v (cm)");
   preset("1/u · 1/v","1/u (cm⁻¹)","1/v (cm⁻¹)",true);
   preset(tr("Magnification","आवर्धन"),"u (cm)","Magnification");
 }
 if(l?.id===11)preset("u₂ · v₂","u₂ (cm)","v₂ (cm)");
 if(l?.id===9)preset(tr("Mirror & first image","दर्पण और पहला प्रतिबिंब"),"Mirror (cm)","I₁ (cm)");
 if([12,34].includes(l?.id)){
   const k=l.id===12?"Glass prism · ":"Hollow prism · ";
   preset("i · δ",k+"i (°)",k+"Deviation (°)");
   preset("i · e",k+"i (°)",k+"e (°)");
 }
 if(l?.kind==="iv"){
    preset(tr("I–V curve","I–V वक्र"),"Diode voltage (V)","Diode current (mA)");
    preset(tr("Reverse · µA","पश्च · µA"),"Diode voltage (V)","Reverse current (µA)");
 }
 $("measured").oninput=$("reference").oninput=()=>{
    const values=[$("measured").valueAsNumber,$("reference").valueAsNumber];
    $("error").textContent=compare(...values)||referenceText;
    state.comparison??={};
    state.comparison[$("series").value]=values.map(v=>Number.isFinite(v)?v:null);change();
 };
 table();
 if(!exam){
  const pdf=action(actions,tr("Download practical file (PDF)","प्रयोग फ़ाइल डाउनलोड करें (PDF)"),async()=>{
    pdf.disabled=true;
    try{
      const sections=[];
      const data=sets.map(setInfo);
      const results=data.map((s,i)=>s.analysis?.quantity?(sets.length>1?tr("Wire ","तार ")+(i+1)+" · ":"")+s.analysis.quantity+" = "+fmt(s.analysis.value):"").filter(Boolean);
      const findings=results.length?results.join("\n")+"\n":"";
      if(l){
        const {question,answer}=quiz(l),p=progress(l,state);
        sections.push([tr("Result","परिणाम"),findings+tr(`${p.count} of ${p.need} required observations. `,`${p.need} में से ${p.count} आवश्यक माप। `)+(state.realistic?tr("Realistic readings with finite scale resolution.","सीमित विभेदन वाले वास्तविक माप।"):tr("Ideal simulation readings.","आदर्श माप।"))],
          [tr("Precautions and sources of error","सावधानियाँ और त्रुटियाँ"),caution(l)],
          [tr("Viva","मौखिक परीक्षा"),question+"\n"+answer]);
      }
      await makeReport({title,subject,student:$("student").value,intro,diagram,sets:data,sections,notes:state.notes});
    }catch(e){console.error(e);notify(tr("PDF export failed. Use Print report.","पीडीएफ नहीं बनी। प्रिंट विकल्प चुनें।"))}
    finally{pdf.disabled=false}
  },"primary");
  pdf.id="pdf";pdf.disabled=!rows.length;
  const exportButton=action(actions,tr("Export CSV","CSV डाउनलोड"),()=>csv(state));
  exportButton.id="csv";exportButton.disabled=!rows.length;
  action(actions,tr("Print report","प्रिंट करें"),()=>{
    $("diagram").open=true;
    $("notes").style.height=$("notes").scrollHeight+10+"px";window.print();
  }).id="print";
  if(assignment)action(actions,tr("Export assignment","कार्य निर्यात करें"),submit,"primary");
 }
 action(actions,tr("Undo last reading","अंतिम माप हटाएं"),()=>{
   checkpoint();state.rows.pop();state.trials?.pop();delete state.viva;delete state.comparison;modal.close();redraw();
 }).disabled=!rows.length;
 action(actions,tr("Clear readings","माप हटाएं"),()=>{
   checkpoint();state.rows=[];state.trials=[];delete state.axes;delete state.viva;delete state.comparison;modal.close();redraw();
 }).id="clear";
}
