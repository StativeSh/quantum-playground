import {isAmmeter,currentFactor} from "./equipment.js";
// The solver remains ideal. Round on the instrument face only, and model a
// repeatable zero error plus small observation-to-observation reading scatter.
export function scaleSpec(a,trainer){
 const [v]=a.p;
 return ({
   amp:["I (A)",v/50,0,v],
   milli:["I (mA)",v/50,0,v],
   micro:["I (µA)",v/50,0,v],
   volt:["V (V)",v/(trainer?60:50),0,v],
   gal:["Deflection (div)",0.5,-30,30],
   gauge:["Diameter (mm)",0.01,0,5],
   vernier:["Opening (mm)",0.1,0,150],
   scale:["Length (cm)",0.1,0,200],
   spher:["Sag (mm)",0.001,0,2],
   bridge:["Contact (cm)",0.1,0,100],
   pot:["Contact (cm)",0.1,0,100],
   scope:["Focus depth (cm)",0.01,0,12],
   pro:["Incidence (°)",0.5,0,90],
   thermometer:["Temperature (°C)",0.5,0,100],
   burette:["Delivered (mL)",0.05,0,50],
   pipette:["Volume (mL)",0.5,0,100],
   weigh:["Display (g)",0.01,0,100],
   watch:["Cycles",1,0,100],
   balance:["Counterweight (g)",0.1,0,200],
   ph:["pH",0.01,0,14]
 })[a.type];
}
export function indication(a,data,state){
 const spec=scaleSpec(a,state.trainer);
 if(!spec||data[spec[0]]==null)return null;
 const [key,step,min,max]=spec;
 const trueValue=data[key];
 const error=a.type==="watch"?0:((a.id%3===1?-1:1)*(a.id%2+1)*step);
 const offset=state.realistic&&!a.zeroed?error:0;
 const scatter=a.type==="watch"?0:Math.sin(74.7*a.id+state.rows.length*129.17)*step*0.43;
 const value=state.realistic?+(Math.round((trueValue+offset+scatter)/step)*step).toPrecision(10):trueValue;
 return {key,value,trueValue,offset,step,min,max};
}
export function measured(state,out){
 const readings={...out};
 if(state.realistic)for(const a of state.parts){
   const raw=out[a.id]||{},r=indication(a,raw,state);
   if(r){
     readings[a.id]={...raw,[r.key]:r.value};
     if(isAmmeter(a.type))readings[a.id]["I (A)"]=r.value/currentFactor(a.type);
   }
 }
 return readings;
}
export function dialSvg({value,key,step,min,max,offset},fmt){
 const ticks=[];
 const x=v=>45+430*(v-min)/(max-min);
 const at=Math.max(min,Math.min(max,value));
 const centre=Math.round(value/step)*step;
 for(let i=0;i<=10;i++){
   const v=min+i*(max-min)/10;
   ticks.push(`<path d="M${x(v)} 85v-19"/><text x="${x(v)}" y="59">${fmt(v)}</text>`);
 }
 const fine=[];
 for(let i=-10;i<=10;i++){
   const v=centre+i*step;
   const pos=260+i*21;
   fine.push(`<path d="M${pos} 170v-${i%5?10:22}"/>`);
   if(!(i%5))fine.push(`<text x="${pos}" y="141">${fmt(+v.toPrecision(10))}</text>`);
 }
 return `<svg class="dialFace" viewBox="0 0 520 214" role="img" aria-label="${key}">
 <text x="260" y="25" font-weight="bold">${key}</text>
 <path d="M45 85H475 M50 170H470"/>${ticks.join("")}${fine.join("")}
 <path d="M${x(at)} 66v32M${260+(value-centre)*21/step} 145v37" style="stroke:#db4a30;stroke-width:3"/>
 <text x="260" y="204">Δ = ${fmt(step)} · 0 → ${fmt(offset)}</text></svg>`;
}
