import { theory, results } from "./equations.js";
import { typeset } from "./math.js";
import {measureTable} from "../core.js";
import {$,show,content,action,modal,download,notify,fmt} from "./ui.js";
import {nameOf} from "./equipment.js";
import {quiz,caution,progress} from "./learning.js";
import {analyse,columns,groups,sampleRows,plotObservations,curve} from "./analysis.js";
import {makeReport} from "./report.js";
import {observation} from "./chemistry.js";

const sampleName=(g,i)=>g?"Wire "+(i+1)+" · "+g.split("/").map((v,j)=>v+[" cm"," mm"," µΩ m"][j]).join(" · "):"Observations";
function csv(state){
 const keys=columns(state.rows);
 const rows=state.rows.map((row,i)=>[state.trials?.[i]?.group||"", ...keys.map(k=>row[k]??"")]);
 const contents=[["Sample",...keys],...rows].map(row=>row.map(c=>'"'+String(c).replaceAll('"','""')+'"').join(",")).join("\r\n");
 download(new Blob(["\ufeff"+contents],{type:"text/csv"}),"observations.csv");
}
export function notebook({state,l,exam,change,checkpoint,redraw,assignment,submit}){
 show("Practical notebook","notebook");
 const rows=state.rows,keys=columns(rows),sets=groups(state);
 const title=l?l.title:"Free lab";
 const subject=l?l.subject:"Free lab";
 const intro=[
    ["Aim",title],
    ["Apparatus",state.trainer?"PN junction trainer, dual-range meters, patch leads and built-in series protection":state.parts.map(a=>nameOf(a.type)).join(", ")||"—"]
 ];
 if(l&&!exam)intro.push(["Theory",l.theory],["Procedure",l.method]);
 content.innerHTML=`<h2>${title}</h2>
 <div id="intro"></div>
 <details id="diagram"><summary>Apparatus diagram</summary></details>
 <div class="row"><h3>Observations · ${rows.length}</h3>
 <select id="series" aria-label="Sample" ${sets.length<2?"hidden":""}></select></div>
 <div class="scroll" id="table"></div>
 <section id="chart" ${keys.length<2?"hidden":""}>
 <div id="graphPresets"></div>\n <div class="row"><label>X axis<select id="x"></select></label><label>Y axis<select id="y"></select></label></div>
 <label class="check"><input type="checkbox" id="linear"> Fit a straight line</label>
 <canvas aria-label="Observation graph"></canvas>
 <p class="formula" id="fitText"></p>
 </section>
 <details id="compare" ${exam?"hidden":""}><summary>Calculate percentage error</summary>
 <div class="row"><label>Measured value<input type="number" step="any" id="measured"></label><label>Accepted value<input type="number" step="any" id="reference"></label></div>
 <p id="error"></p></details>
 <label id="notesField">Calculations and conclusion<textarea id="notes" aria-describedby="mathHelp" maxlength="5000"></textarea></label>
 <small id="mathHelp">Use $...$ for inline LaTeX or $$...$$ for a separate equation. Example <code>$R = \\frac{V}{I}$</code></small>
 <div id="mathPreview" hidden><strong>Calculations and conclusion</strong><div id="noteMath"></div></div>
 <label ${exam?"hidden":""}>Name on PDF (optional)<input id="student" maxlength="80"></label>
 <div id="reportActions"></div>`;
 for(const [name,v] of intro.slice(1)){
   const p=document.createElement("p");const label=document.createElement("strong");label.textContent=name;p.append(label);
   if(name==="Theory"){
      const math=document.createElement("span");
      math.className="theoryMath";p.append(math);
      typeset(math,theory(l),v);
   }else p.append(v);
   $("intro").append(p);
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
 const notes=$("notes"),preview=$("mathPreview"),noteMath=$("noteMath");
 function previewNotes(){
   preview.hidden=!state.notes.trim();
   typeset(noteMath,state.notes);
 }
 previewNotes();
 let previewTimer;
 notes.oninput=()=>{
   state.notes=notes.value;
   clearTimeout(previewTimer);
   previewTimer=setTimeout(previewNotes,150);
   change();
 };
 if(exam)action($("chart"),"Use this graph in my record",e=>{
   const x=$("x").value,y=$("y").value;
   if(x===y||new Set(rows.filter(r=>Number.isFinite(r[x])&&Number.isFinite(r[y])).map(r=>r[x])).size<2){
     e.currentTarget.textContent="Select two axes with at least two distinct x values.";return;
   }
   state.axes=[x,y,$("linear").checked];
   e.currentTarget.textContent="✓ Graph saved";change();
 }).id="useGraph";
 const actions=$("reportActions");
 const referenceText="Percentage error = |measured − accepted| / |accepted| × 100";
 function compare(measured,reference){
   if(!Number.isFinite(measured)||!Number.isFinite(reference))return "";
   return reference===0?"Use a non-zero accepted value.":referenceText+" = "+fmt(Math.abs((measured-reference)/reference)<1e-8?0:Math.abs((measured-reference)/reference)*100)+"%";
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
   const summary=analysis.details.join(" · ");
   typeset($("fitText"),results(summary),summary);
   $("measured").value=Number.isFinite(values[0])?fmt(values[0]):"";
   $("reference").value=Number.isFinite(values[1])?fmt(values[1]):"";
   const error=compare(...values)||referenceText;
   typeset($("error"),results(error),error);
   plotObservations(content.querySelector("canvas"),analysis,$("x").value,$("y").value);
 }
 function table(){
   const current=sampleRows(state,$("series").value),cols=columns(current);
   const data=measureTable({columns:cols});
   for(const row of current)data.addRow(cols.map(k=>fmt(row[k])));
   $("table").replaceChildren(data.element);
   if(l?.instrument){
     const evidence=current.map(row=>observation(l.instrument,row)).filter(Boolean);
     if(evidence.length){const p=document.createElement("p");p.textContent=evidence.join(" · ");$("table").append(p)}
   }
   if(!current.length)$("table").textContent="Record a reading on the bench to begin.";
   else graph();
 }
 const selected=state.trials?.at(-1)?.group;
 sets.forEach((g,i)=>$("series").add(new Option(sampleName(g,i),g,false,g===selected)));
 $("series").onchange=table;
 for(const id of ["x","y"])keys.forEach(k=>$(id).add(new Option(k,k)));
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
   preset("Magnification","u (cm)","Magnification");
 }
 if(l?.id===11)preset("u₂ · v₂","u₂ (cm)","v₂ (cm)");
 if(l?.id===9)preset("Mirror & first image","Mirror (cm)","I₁ (cm)");
 if([12,34].includes(l?.id)){
   const k=l.id===12?"Glass prism · ":"Hollow prism · ";
   preset("i · δ",k+"i (°)",k+"Deviation (°)");
   preset("i · e",k+"i (°)",k+"e (°)");
 }
 if(l?.kind==="iv"){
    preset("I–V curve","Diode voltage (V)","Diode current (mA)");
    preset("Forward · mA","Diode voltage (V)","Forward current (mA)");
    preset("Reverse · µA","Diode voltage (V)","Reverse current (µA)");
 }
 $("measured").oninput=$("reference").oninput=()=>{
    const values=[$("measured").valueAsNumber,$("reference").valueAsNumber];
    const error=compare(...values)||referenceText;
   typeset($("error"),results(error),error);
    state.comparison??={};
    state.comparison[$("series").value]=values.map(v=>Number.isFinite(v)?v:null);change();
 };
 table();
 if(!exam){
  const pdf=action(actions,"Download practical file (PDF)",async()=>{
    pdf.disabled=true;
    try{
      const sections=[];
      const data=sets.map(setInfo);
      const results=data.map((s,i)=>s.analysis?.quantity?(sets.length>1?"Wire "+(i+1)+" · ":"")+s.analysis.quantity+" = "+fmt(s.analysis.value):"").filter(Boolean);
      const findings=results.length?results.join("\n")+"\n":"";
      if(l){
        const {question,answer}=quiz(l),p=progress(l,state);
        sections.push(["Result",findings+`${p.count} of ${p.need} required observations. `+(state.realistic?"Realistic readings with finite scale resolution.":"Ideal simulation readings.")],
          ["Precautions and sources of error",caution(l)],
          ["Viva",question+"\n"+answer]);
      }
      await makeReport({title,subject,student:$("student").value,intro,lesson:l,diagram,sets:data,sections,notes:state.notes});
    }catch(e){console.error(e);notify("PDF export failed. Use Print report.")}
    finally{pdf.disabled=false}
  },"primary");
  pdf.id="pdf";pdf.disabled=!rows.length;
  const exportButton=action(actions,"Export CSV",()=>csv(state));
  exportButton.id="csv";exportButton.disabled=!rows.length;
  action(actions,"Print report",async()=>{
    $("diagram").open=true;
    clearTimeout(previewTimer);
    preview.hidden=!state.notes.trim();
    await typeset(noteMath,state.notes);
    await Promise.all([...content.querySelectorAll("img.labTex")].map(img=>img.decode().catch(()=>{})));
    window.print();
  }).id="print";
  if(assignment)action(actions,"Export assignment",submit,"primary");
 }
 action(actions,"Undo last reading",()=>{
   checkpoint();state.rows.pop();state.trials?.pop();delete state.viva;delete state.comparison;modal.close();redraw();
 }).disabled=!rows.length;
 action(actions,"Clear readings",()=>{
   checkpoint();state.rows=[];state.trials=[];delete state.axes;delete state.viva;delete state.comparison;modal.close();redraw();
 }).id="clear";
}
