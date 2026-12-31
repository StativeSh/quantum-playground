import {minimumDeviation} from "./optics.js";
import {fitLine,prep,axes,line,dot,tok} from "../core.js";
import {fmt,tr} from "./ui.js";
import {t} from "./locale.js";

export const short=k=>t(k.split(" · ").at(-1));
export function groups(state){
 const list=[...new Set((state.trials||[]).map(t=>t?.group).filter(Boolean))];
 return list.length>1?list:[""];
}
export function sampleRows(state,group){
 return group?state.rows.filter((r,i)=>state.trials[i]?.group===group):state.rows;
}
export function columns(rows){
 return [...new Set(rows.flatMap(Object.keys))];
}
export function curve(l){return l?.curve||[1,2,3,4,40,41,8,9,10,11,12,13,14,15,16,17,25,27,28,29,31,34,35,36].includes(l?.id)}
export function analyse(rows,x,y,l,linear){
 const points=rows.filter(r=>Number.isFinite(r[x])&&Number.isFinite(r[y])).map(r=>[r[x],r[y],y==="Y"?r["Error ±"]||0:0]).sort((a,b)=>a[0]-b[0]);
 const distinct=new Set(points.map(p=>p[0])).size;
 const fit=linear&&distinct>=3?fitLine(points.map(p=>p[0]),points.map(p=>p[1])):null;
 const details=[];
 if(fit)details.push(tr("Linear fit · slope ","रैखिक ढाल ")+fmt(fit.gradient)+" ± "+fmt(fit.gradientSE<1e-10*Math.abs(fit.gradient)?0:fit.gradientSE)+tr(" · intercept "," · अंतःखंड ")+fmt(Math.abs(fit.intercept)<1e-10?0:fit.intercept));
 else if(linear)details.push(tr("Record three distinct settings to fit a line.","रेखा के लिए तीन अलग माप लें।"));
 else if(points.length)details.push(tr("Observed range","देखा गया परास")+" · "+fmt(Math.min(...points.map(p=>p[1])))+" … "+fmt(Math.max(...points.map(p=>p[1])))+" · "+short(y));
 const first=rows[0]||{};
 let value,reference,quantity,minimum;
 function result(label,n,r){if(Number.isFinite(n)){quantity=label;value=n;reference=r}}
 const mean=key=>{const series=rows.map(r=>r[key]).filter(Number.isFinite);return series.reduce((a,b)=>a+b,0)/series.length};
 const same=key=>rows.every(r=>r[key]===first[key]);
 if(!l)return {details,points,fit};
 if(l.kind==="rho"&&fit&&x==="Current (A)"&&y==="Voltage (V)"){
  const d=mean("Diameter (mm)"),L=mean("Length (cm)");
  const key="Resistance wire · set Resistivity (µΩ m)";
  if(d&&L&&same(key))result("ρ (µΩ m)",fit.gradient*Math.PI*d*d*25/L,first[key]);
 }else if(l.kind==="bridge"){
   const X=mean("X at null (Ω)");
   if(l.id===1&&Number.isFinite(mean("ρ (µΩ m)"))){
     details.push("X = "+fmt(X)+" Ω");
     const rho="Resistance wire · set Resistivity (µΩ m)";
     result("ρ (µΩ m)",mean("ρ (µΩ m)"),same(rho)?first[rho]:undefined);
   }else if([2,3].includes(l.id)&&same("Expected (Ω)")&&Number.isFinite(first["Expected (Ω)"])){
      details.push((l.id===2?"R₁ + R₂":"R₁R₂ / (R₁ + R₂)")+" = "+fmt(first["Expected (Ω)"])+" Ω");
      result("X (Ω)",X,first["Expected (Ω)"]);
   }else result("X (Ω)",X);
 }
 else if(l.kind==="half")result("G (Ω)",mean("G at half (Ω)"),first["Galvanometer · set Coil R (Ω)"]);
 else if(l.id===7)result("f (Hz)",mean("AC resonance (Hz)"),first["AC supply · set Frequency (Hz)"]);
 else if([8,10,28].includes(l.id)){
   const key=first["Convex lens · set Focal length magnitude (cm)"]!=null?"Convex lens · set Focal length magnitude (cm)":"Concave mirror · set Focal length magnitude (cm)";
   if(same(key)){
     if(fit&&x==="1/u (cm⁻¹)"&&y==="1/v (cm⁻¹)"&&fit.intercept>0){
       details.push(tr("f = 1 / intercept","f = 1 / अंतःखंड"));
       result("f (cm)",1/fit.intercept,first[key]);
     }else result("f (cm)",mean("Measured f (cm)"),first[key]);
   }else details.push(tr("Use a single optical element to estimate its focal length.","एक ही प्रकाशीय उपकरण की फोकस दूरी निकालें।"));
 }
 else if(l.id===9)result("|f| (cm)",mean("f at return (cm)"),first["Convex mirror · set Focal length magnitude (cm)"]);
 else if(l.id===11)result("f₂ (cm)",mean("f₂ (cm)"),-first["Concave lens · set Focal length magnitude (cm)"]);
 else if([12,34].includes(l.id)&&x.endsWith("i (°)")&&y.endsWith("Deviation (°)")){
   const prefix=l.id===12?"Glass prism · ":"Hollow prism · ";
   const apex=prefix+"set Apex (°)",index=prefix+"Index",deg=Math.PI/360;
   if(!same(apex)||!same(index))details.push(tr("Keep apex angle and medium fixed for each curve.","प्रत्येक वक्र में कोण और माध्यम स्थिर रखें।"));
   else if((minimum=minimumDeviation(points))){
      details.push(tr("Lowest reading ","न्यूनतम माप ")+fmt(minimum.sampled)+"°");
      details.push(tr("Local estimate","स्थानीय अनुमान")+" · i ≈ "+fmt(minimum.incidence)+"° · δmin ≈ "+fmt(minimum.delta)+"°");
      result("n",Math.sin((first[apex]+minimum.delta)*deg)/Math.sin(first[apex]*deg),first[index]);
   }else details.push(tr("Record angles on both sides of the minimum.","न्यूनतम के दोनों ओर के कोण दर्ज करें।"));
 }else if(l.id===13)result("n",mean("Measured index"),first["Glass slab · set Refractive index"]);
 else if(l.id===30&&fit&&x==="Load current (A)"&&y==="Terminal voltage (V)"){details.push("EMF = "+fmt(Math.abs(fit.intercept)<1e-10?0:fit.intercept)+" V");result("r (Ω)",-fit.gradient,first["Cell · set Internal R (Ω)"])}
 else if(l.id===38)result("R/L (Ω/cm)",mean("R/L (Ω/cm)"));
 else if(l.instrument==="pendulum"&&fit&&x==="Length (m)"&&y==="T² (s²)")result("g (m/s²)",4*Math.PI**2/fit.gradient,9.8);
 else if(l.instrument==="spring"&&fit&&x==="Extension (m)"&&y==="Load (N)")result("k (N/m)",fit.gradient,first["Helical spring · set Spring constant (N/m)"]);
 else if(l.instrument==="friction"&&fit&&x==="Normal (N)"&&y==="Limiting force (N)")result("μ",fit.gradient,first["Friction block · set Static friction μ"]);
 else if(l.instrument==="resonance")result("v (m/s)",mean("Sound speed (m/s)"));
 else if(l.kind==="neutral"||l.kind==="acidbase"||l.kind==="redox"){
   const k=l.kind==="neutral"?"Excess acid (mmol)":l.kind==="redox"?"Excess (mL)":"Excess (mmol)";
   const nearest=rows.filter(r=>Number.isFinite(r[k])).sort((a,b)=>Math.abs(a[k])-Math.abs(b[k]))[0];
   if(nearest){
     details.push(tr("Closest recorded volume","निकटतम दर्ज आयतन")+" · "+fmt(nearest["Delivered (mL)"]??nearest["Acid (mL)"])+" mL");
     if(Math.abs(nearest[k])<.01)result("c (M)",nearest["Estimate at end (M)"]);
   }
 }
 if(quantity)details.push(quantity+" = "+fmt(value));
 return {points,fit,details,quantity,value,reference,minimum};
}

export function plotObservations(canvas,analysis,x,y,print=false){
 const {points,fit,minimum}=analysis;
 const {ctx,w,h}=print?{ctx:canvas.getContext("2d"),w:660,h:265}:prep(canvas);
 if(print)ctx.setTransform(2,0,0,2,0,0);
 ctx.clearRect(0,0,w,h);
 if(!points.length)return;
 const range=a=>{
  const lo=Math.min(...a),hi=Math.max(...a);
  const d=hi-lo>Math.abs(hi)*1e-10?(hi-lo)*.06:Math.abs(hi)*.05||.01;
  return [lo-d,hi+d];
 };
 const xs=points.map(p=>p[0]),ys=points.flatMap(p=>[p[1]-p[2],p[1]+p[2]]);
 if(minimum)ys.push(minimum.delta);
 const color=print?"#00776d":tok("--accent"),blue=print?"#345ba0":tok("--accent-2");
 const {X,Y}=axes(ctx,w,h,range(xs),range(ys),{xlabel:short(x),l:67,t:31,r:28,nx:w<480?3:5,ny:4,...(print?{fg:"#18283d",muted:"#526477",grid:"#d8e3ed"}:{})});
 ctx.save();ctx.fillStyle=print?"#18283d":tok("--fg");ctx.textAlign="left";ctx.font="12px system-ui";ctx.fillText(short(y),67,14,w-95);ctx.restore();
 if(fit)line(ctx,[xs[0],xs.at(-1)].map(v=>[X(v),Y(v*fit.gradient+fit.intercept)]),blue,2);
 else if(minimum){
   const {xl,xr,a,incidence,delta}=minimum;
   const curve=Array.from({length:51},(_,i)=>{const x=xl+(xr-xl)*i/50;return [X(x),Y(delta+a*(x-incidence)**2)]});
   line(ctx,[...points.filter(p=>p[0]<xl).map(([x,y])=>[X(x),Y(y)]),...curve,...points.filter(p=>p[0]>xr).map(([x,y])=>[X(x),Y(y)])],blue,1.9);
   const cx=X(incidence),cy=Y(delta),orange="#bf5d1f";
   line(ctx,[[67,cy],[cx,cy],[cx,32]],orange,1.2,[4,4]);
   dot(ctx,cx,cy,5.5,orange);
   ctx.save();ctx.font="bold 12px system-ui";ctx.fillStyle=orange;ctx.textAlign=cx>w*.66?"right":"left";
   ctx.fillText("δmin ≈ "+fmt(delta)+"°",cx+(cx>w*.66?-8:8),cy-38);ctx.restore();
 }
 else if(points.length>=2)line(ctx,points.map(([x,y])=>[X(x),Y(y)]),blue,1.6,[4,3]);
 for(const [x,y,dy] of points){
   if(dy){
     const u=X(x),v=Y(y+dy),w=Y(y-dy);
     line(ctx,[[u-5,v],[u+5,v],[u,v],[u,w],[u+5,w],[u-5,w]],color,1.3);
   }
   dot(ctx,X(x),Y(y),4,color);
 }
}

