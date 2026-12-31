import { $,tr,hindi,action,fmt } from "./ui.js";
import { t,titleOf,nameOf,advice,methodOf } from "./locale.js";
import {gear} from "./equipment.js";
import {lessons} from "./lessons.js";
import {pinName} from "./connections.js";
import {simulate} from "./physics.js";
import {observe} from "./observations.js";
import {indication} from "./instruments.js";
import {progress,quiz,caution} from "./learning.js";
import {analyse,short,sampleRows,curve} from "./analysis.js";
import {recognise,tokens,classifier} from "./intent.js";

const alias={
 dc:"supply voltage battery वोल्टेज स्रोत",ac:"supply alternating mains प्रत्यावर्ती",
 amp:"ammeter करंट अमीटर",volt:"voltmeter वोल्टमीटर",rheo:"rheostat variable resistance रियोस्टेट नियंत्रक",
 bridge:"bridge jockey जॉकी सेतु",wire:"wire diameter resistivity तार व्यास",convex:"lens converging लेंस",cm:"mirror concave दर्पण",
 slit:"single slit झिरी",spher:"spherometer sag",box:"known box",r:"resistor",gauge:"micrometer",gal:"galvanometer धारामापी",
 burette:"burette delivered ब्यूरेट",ph:"ph acid",mass:"weight load भार द्रव्यमान"
};
const list=readings=>Object.entries(readings).slice(0,3).map(([k,v])=>short(k)+" = "+fmt(v)).join("\n");
const partLabel=a=>nameOf(a.type)+" "+(a.id+1);
const glossary=[
 [/\bresistance\b|प्रतिरोध\s/u,tr("Resistance measures how strongly a component limits current. R = V/I, in ohms (Ω). At a fixed voltage, doubling R halves I.","प्रतिरोध धारा का विरोध मापता है। R = V/I, इकाई ओम (Ω)। नियत वोल्टता पर प्रतिरोध दोगुना करने से धारा आधी होती है।")],
 [/resistivity|प्रतिरोधकता/u,tr("Resistivity ρ describes a material at a given temperature. For a uniform wire ρ = RA/L. A is the cross-sectional area.","प्रतिरोधकता ρ किसी नियत ताप पर पदार्थ का गुण है। एकसमान तार के लिए ρ = RA/L, जहाँ A अनुप्रस्थ क्षेत्रफल है।")],
 [/\bcurrent\b|धारा/u,tr("Current is the rate of flow of charge. One ampere means one coulomb per second. An ammeter goes in series.","धारा आवेश प्रवाह की दर है। एक एम्पियर एक कूलॉम प्रति सेकंड है। अमीटर को श्रेणी में जोड़ें।")],
 [/voltage|potential difference|वोल्टता|विभवांतर/u,tr("Potential difference is energy transferred per unit charge. One volt equals one joule per coulomb. Measure it across two points.","विभवांतर प्रति इकाई आवेश ऊर्जा है। एक वोल्ट एक जूल प्रति कूलॉम है। इसे दो बिंदुओं के बीच मापें।")],
 [/focal length|फोकस दूरी/u,tr("Focal length is the distance from the pole of a mirror or optical centre of a thin lens to its principal focus.","फोकस दूरी दर्पण के ध्रुव या पतले लेंस के प्रकाशिक केंद्र से मुख्य फोकस की दूरी है।")],
 [/\bph\b|पीएच/u,tr("pH is the negative base-ten logarithm of hydrogen ion activity. In a dilute ideal solution, one pH unit corresponds to a tenfold concentration change.","pH हाइड्रोजन आयन सक्रियता के दशमलव लघुगणक का ऋणात्मक मान है। तनु आदर्श विलयन में एक pH इकाई दस गुना सांद्रता परिवर्तन बताती है।")],
 [/\breactance\b|प्रतिघात/u,tr("Reactance is the opposition to alternating current due to inductance or capacitance. For a coil X = 2πfL in ohms.","प्रत्यावर्ती धारा के प्रति प्रेरकत्व या धारिता का विरोध प्रतिघात है। कुंडली के लिए X = 2πfL ओम।")],
 [/\bfrequency\b|आवृत्ति/u,tr("Frequency counts cycles per second. It is the reciprocal of the time period. f = 1/T in hertz.","प्रति सेकंड चक्रों की संख्या आवृत्ति है। यह आवर्तकाल का व्युत्क्रम f = 1/T हर्ट्ज़ है।")],
 [/\brefraction\b|अपवर्तन/u,tr("Light changes speed on entering another medium. At a non-normal angle its direction changes according to n₁ sin i = n₂ sin r.","दूसरे माध्यम में प्रकाश की चाल बदलती है। दिशा परिवर्तन का नियम n₁ sin i = n₂ sin r है।")]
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
   const vocabulary=tokens(g.name+" "+nameOf(a.type)+" "+(alias[a.type]||""));
   const score=words.reduce((n,w)=>n+(vocabulary.includes(w)?3:0),0);
   const options=g.settings.map(([key,,min,max,step,names],i)=>{
     const fields=tokens(key+" "+t(key));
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
 if(!match)return tr("Add an adjustable component, then ask what happens if you change it.","समायोज्य उपकरण जोड़ें, फिर उसका मान बदलने को कहें।");
 const {a,field:{key,min,max,step,names,i}}=match;
 const old=a.p[i];
 const text=query.toLowerCase();
 const target=text.match(/(?:\bto\b|=|पर|को)\s*(-?\d+\.?\d*)/u)?.[1]??text.match(/(-?\d+\.?\d*)\s*(?:v|a|ohms?|ω|mm|cm|ml|वोल्ट|सेमी)\b/u)?.[1];
 const down=/decreas|smaller|less|lower|reduc|narrow|घटा|कम/.test(text);
 const direct=target!=null;
 let v=direct?Number(target):names?(old+1)%(max+1):/double|twice|दुगुन|दोगुन/.test(text)?old*2:/half|halve|आधा/.test(text)?old/2:old+(down?-1:1)*Math.max(step,Math.abs(old)*.25);
 v=+(Math.min(max,Math.max(min,Math.round(v/step)*step))).toPrecision(8);
 if(old===v)return partLabel(a)+" · "+t(key)+" = "+fmt(old)+". "+tr("Choose another value in the range ","इस परास में दूसरा मान चुनें ")+fmt(min)+" – "+fmt(max);
 const copy=structuredClone(state);
 copy.parts.find(x=>x.id===a.id).p[i]=v;
 const simulation=simulate(copy),predicted=observe(copy,l,simulation);
 const changed=Object.keys(readings).filter(k=>!k.includes(" · set ")&&Number.isFinite(predicted[k])&&fmt(readings[k])!==fmt(predicted[k]));
 const compact=changed.filter(k=>!k.includes(" · "));
 const delta=(compact.length?compact:changed).slice(0,3).map(k=>short(k)+" · "+fmt(readings[k])+" → "+fmt(predicted[k])).join("\n");
 const setting=n=>names?t(names[n]):fmt(n);
 return [tr("Prediction on a copy of your bench","मेज़ की प्रति पर अनुमान"),partLabel(a)+" · "+t(key)+" "+setting(old)+" → "+setting(v),delta||tr("I see no change in the measured values.","माप नहीं बदले।"),advice(simulation.warnings[0])].filter(Boolean).join("\n");
}
function wiring({plan,state,warning}){
 const wrong=plan?.wrong[0],pair=wrong||plan?.needed[0];
 if(plan?.missing.length)return tr("Add ","जोड़ें · ")+plan.missing.map(nameOf).join(", ");
 if(pair)return advice((wrong?"Disconnect ":"Connect ")+pair.map(pin=>pinName(pin,state.parts)).join(" ↔ "))+"\n"+tr("Select both terminals to connect them. Select a lead to remove it.","जोड़ने के लिए दोनों सिरे चुनें। तार हटाने के लिए उसे चुनें।");
 return advice(warning)||tr("Put the ammeter in series and the voltmeter across the load. Use the key to open the path while rewiring.","अमीटर को श्रेणी में और वोल्टमीटर को भार के समांतर रखें। तार बदलते समय कुंजी खुली रखें।");
}
function plotAdvice(l,state,readings){
 const rows=sampleRows(state,state.trials?.at(-1)?.group);
 const [x,y,linear]=state.axes||[...Object.keys(rows[0]||readings).slice(0,2),!curve(l)];
 if(!y)return tr("Record values for two quantities to choose graph axes.","दो राशियों के मान दर्ज करें और अक्ष चुनें।");
 const plan=tr("Open Notebook and plot ","नोटबुक में आलेख बनाएं · ")+short(y)+tr(" against "," बनाम ")+short(x)+". ";
 const relation=l?.kind==="rho"?tr("The gradient of V vs I gives R. Multiply by πd²/(4L) to get ρ.","V बनाम I की ढाल R है। ρ के लिए πd²/(4L) से गुणा करें।"):l?.id===52?tr("The slope of T² vs L is 4π²/g.","T² बनाम L की ढाल 4π²/g है।"):"";
 return [plan,relation,...analyse(rows,x,y,l,linear).details].filter(Boolean).join("\n");
}
function contextReply(query,ctx,force){
 const {state,warning,plan,readings,result,l}=ctx;
 const {a}=matchPart(query,ctx)||{};
 const topic=l||guess(state);
 const {label,confidence}=recognise(query);
 const match=vivaMatch(query);
 if(!force&&match.confidence>.68&&match.confidence>confidence){
    const q=quiz(lessons[match.label],hindi);
    return q.question+"\n"+q.answer;
 }
 const plain=query.toLowerCase().trim();
 if(!force&&(/^(what is|what does|define|meaning of|explain)\b/.test(plain)||/क्या (है|होत)|मतलब/.test(plain))){
   const definition=glossary.find(([re])=>re.test(plain));
   if(definition)return definition[1];
 }
 const intent=force||(/zero error|शून्य त्रुटि/.test(plain)?"calibration":confidence>.1?label:null);
 const p=l?progress(l,state):null;
 const hint=()=>tr(p?.hint||"Change one parameter at a time and record each result.","एक बार में एक मान बदलें और माप दर्ज करें।");
 const generic=tr("Select an instrument or choose an experiment. I can check wiring, interpret readings, suggest a graph or predict a change.","उपकरण या प्रयोग चुनें। मैं संयोजन, माप, आलेख और अनुमान में सहायता कर सकता हूँ।");
 const status=advice(warning)||tr("No setup warning right now.","इस समय संयोजन पर कोई चेतावनी नहीं है।");
 switch(intent){
   case "trend":return predict(query,ctx);
   case "setup":return !state.parts.length&&!l?generic:plan?.wrong.length?wiring(ctx):[status,warning?topic?methodOf(topic):"":list(readings)].filter(Boolean).join("\n");
   case "wire":return wiring(ctx);
   case "graph":return plotAdvice(topic,state,readings);
   case "calibration":{
     const options=[a,...state.parts].filter(Boolean);
     for(const part of options){
       const info=indication(part,result.out[part.id]||{},state);
       if(info)return partLabel(part)+" · "+t(info.key)+"\n"+tr("Least count","अल्पतमांक")+" = "+fmt(info.step)+" · "+tr("Zero error","शून्य त्रुटि")+" = "+fmt(info.offset)+"\n"+tr("Subtract the signed zero error from the reading. In Bench settings enable Realistic readings, then select this part → Magnify scale → close the view → Calibrate zero.","पाठ्यांक से शून्य त्रुटि घटाएं। वास्तविक माप चालू करें। उपकरण चुनें, पैमाना देखें और शून्य समायोजित करें।");
     }
     return tr("A scale’s least count is the smallest interval you can resolve. Select an instrument with a scale to practise reading it.","अल्पतमांक पैमाने से पढ़ा जा सकने वाला सबसे छोटा अंतराल है। पैमाने वाला उपकरण चुनें।");
   }
   case "data":return [list(readings)||generic,advice(warning),state.rows.length>1?plotAdvice(topic,state,readings):""].filter(Boolean).join("\n");
   case "error":return [topic?caution(topic,hindi):"",tr("In Notebook, calculate |measured − accepted| / |accepted| × 100. The accepted value must be non-zero.","नोटबुक में |मापित − मान्य| / |मान्य| × 100 निकालें। मान्य मान शून्य न हो।")].filter(Boolean).join("\n");
   case "viva":if(topic){const q=quiz(topic,hindi);return q.question+"\n"+tr("Try explaining it first. Ask me the same question to check your reasoning.","पहले अपने शब्दों में समझाएं। उत्तर जाँचने के लिए यही प्रश्न पूछें।")}break;
   case "report":return tr("Use Record for each trial. In Notebook, choose axes and write what changed, the result with units and one limitation. Download the PDF or CSV there.","हर माप दर्ज करें। नोटबुक में अक्ष चुनें, परिवर्तन, इकाई सहित परिणाम और एक सीमा लिखें। वहीं PDF या CSV डाउनलोड करें।");
   case "record":return (p?p.count+"/"+p.need+" · ":"")+hint()+"\n"+tr("Only distinct, relevant settings advance the guide. Repeats still go into the notebook.","केवल अलग और संबंधित मानों से प्रगति बढ़ती है। दोहराए गए माप भी नोटबुक में रहते हैं।");
   case "theory":if(topic)return [titleOf(topic),topic.theory,methodOf(topic)].join("\n");break;
   case "equipment":if(a)return partLabel(a)+"\n"+tr(gear[a.type].description,topic?methodOf(topic):t(gear[a.type].description));break;
   case "next":
     if(warning)return plan?.missing.length||plan?.wrong.length||plan?.needed.length?wiring(ctx):status;
     if(p?.ready)return state.viva?.correct?plotAdvice(l,state,readings):quiz(l,hindi).question;
     if(topic)return methodOf(topic)+"\n"+hint();
     break;
 }
 return generic;
}

export function createTutor(context){
 const el=$("tutor");
 el.innerHTML=`<div class="row"><h2>${tr("Lab tutor","प्रयोग शिक्षक")}</h2><button id="clearChat" class="link">${tr("Clear","हटाएं")}</button></div>
 <p class="hint" id="tutorContext"></p><div id="conversation" role="log" aria-live="polite"></div>
 <form id="ask"><label>${tr("Ask about this bench","इस प्रयोग के बारे में पूछें")}<textarea id="question" rows="2" maxlength="350" placeholder="${tr("What if I double the voltage?","वोल्टता दोगुनी करने पर क्या होगा?")}"></textarea></label>
 <button class="primary wide" type="submit">${tr("Ask tutor","पूछें")}</button></form>
 <div id="suggestions"></div>
 <label id="onDevice" hidden class="check"><input type="checkbox" id="model"> ${tr("Explain with browser AI","ब्राउज़र एआई से समझाएं")}</label>
 <p class="hint">${tr("Local AI matches questions to lab topics and runs predictions on a copy of your setup. Check conclusions against your observations.","स्थानीय एआई प्रश्नों को विषयों से मिलाकर आपकी मेज़ की प्रति पर गणना करता है। परिणाम अपने मापों से जाँचें।")}</p>`;
 const history=$("conversation"),input=$("question");
 let previous;
 function clear(){
   history.replaceChildren();input.value="";
 }
 $("clearChat").onclick=clear;
 const post=(text,role)=>{
   const message=document.createElement("p");
   message.textContent=text;message.className=role;history.append(message);
   while(history.children.length>12)history.firstElementChild.remove();
   history.scrollTop=history.scrollHeight;
   return message;
 };
 // Use an already-installed browser model only on request. Send no notes,
 // saved work or identity data to the browser model or to remote services.
 let canExplain=false;
 if(globalThis.LanguageModel?.availability&&!hindi){
   LanguageModel.availability().then(status=>{
      canExplain=status==="available";$("onDevice").hidden=!canExplain;
   }).catch(()=>{});
 }
 async function explain(question,answer,ctx){

   const response=post(tr("Thinking on this device…","इस डिवाइस पर विचार कर रहा हूँ…"),"reply");
   let model;
   try{
     model=await LanguageModel.create({initialPrompts:[{role:"system",content:"You are a physics teacher. Answer in at most 65 words. Only explain the supplied virtual physics bench result. Do not invent readings or change calculated values. Ask one useful follow-up question. Decline unrelated topics."}]});
     const message=await model.prompt(JSON.stringify({topic:ctx.l?.title||"Physics",formula:ctx.l?.theory,question,verified:answer}));
     if(response.isConnected)response.textContent="Browser AI · "+message;
   }catch{response.remove()}
   finally{model?.destroy();history.scrollTop=history.scrollHeight}
 }
 const ask=(text,force)=>{
   if(!text.trim())return;
   const ctx=context();
   if(!ctx)return;
   post(text,"question");input.value="";
   const answer=contextReply(text,ctx,force);
   post(answer,"reply");
   if(canExplain&&$("model").checked&&ctx.l?.subject.startsWith("Physics"))explain(text,answer,ctx);
 };
 $("ask").onsubmit=e=>{e.preventDefault();ask(input.value)};
 input.onkeydown=e=>{
    if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();ask(input.value)}
 };
 for(const [title,intent] of [[tr("Check setup","संयोजन जाँचें"),"setup"],[tr("Next step","अगला कदम"),"next"],[tr("Predict a change","अनुमान"),"trend"],[tr("Plot graph","आलेख"),"graph"],[tr("Quiz me","प्रश्न पूछें"),"viva"]])action($("suggestions"),title,()=>ask(title,intent));
 return ()=>{
   const ctx=context();
   const key=ctx?.l?.id??-1;
   if(key!==previous){clear();previous=key}
   if(!ctx)return;
   $("onDevice").hidden=!canExplain||!ctx.l?.subject.startsWith("Physics");
   $("tutorContext").textContent=(ctx.l?titleOf(ctx.l):t("Free lab"))+" · "+ctx.state.parts.length+tr(" items"," उपकरण")+" · "+ctx.state.rows.length+tr(" readings"," माप");
 };
}
