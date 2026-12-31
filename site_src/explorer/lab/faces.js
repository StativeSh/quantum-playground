import { gear } from "./equipment.js";
import { fluidColour, observation } from "./chemistry.js";

const range=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join("");
const dark="#223644",silver="url(#steel)",brass="url(#brass)",ink="#2c3c47";
const box=(x,y,w,h,fill,rx=3)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${rx}"/>`;
const disc=(x,y,r,fill)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const path=(d,c=ink,w=2,fill="none")=>`<path d="${d}" fill="${fill}" stroke="${c}" stroke-linecap="round" stroke-linejoin="round" stroke-width="${w}"/>`;
const text=(x,y,str,size=8,c=ink)=>`<text x="${x}" y="${y}" fill="${c}" font-size="${size}" font-family="system-ui,sans-serif" font-weight="700" text-anchor="middle">${str}</text>`;
const screw=(x,y)=>disc(x,y,2.2,silver)+path(`M${x-1} ${y+1}l2 -2`,dark,0.7);
const action=(control,body)=>`<g data-control="${control}" style="cursor:${control==="slide"?"ew-resize":"pointer"}">${body}</g>`;
const wood=box(-53,11,106,18,"#754629")+box(-53,7,106,16,"url(#walnut)")+screw(-45,12)+screw(45,12);
const stand=box(-33,29,66,7,dark)+box(-31,27,62,5,silver)+box(-3,-30,6,59,silver);
const rail=box(-52,20,104,9,dark)+box(-50,18,100,5,silver);
const glass=box(-24,-28,48,60,"url(#glass)",6);
const ruler=(x,y,n=21,spacing=4)=>range(n,i=>box(x+i*spacing,y,0.8,i%5?4:8,ink,0));
const gradients={
 steel:["#647781","#f4f6f4","#a0acb2","#e8ebef","#617685"],brass:["#875526","#f8d38a","#d69b4b","#ffe19a","#774819"],
 glass:["#72a1ae88","#fbffffbb","#bddfe566","#e2fcff99","#6394a488"],
 casing:["#50606d","#3e4d58","#253644","#182633"],
 walnut:["#e5b37a","#c38c52","#d6a064","#a76834"],
 bakelite:["#50616b","#172938","#192a37","#0f1920"],
 copper:["#7b3a18","#f6b663","#bc5929","#794028"]
};
export const defs=`<svg width="0" height="0" aria-hidden="true" style="position:absolute"><defs>${Object.entries(gradients).map(([id,colors])=>`<linearGradient id="${id}" ${["casing","walnut","copper"].includes(id)?'x2="0" y2="1"':""}>${colors.map((c,i)=>`<stop offset="${i/(colors.length-1)}" stop-color="${c}"/>`).join("")}</linearGradient>`).join("")}<radialGradient id="lampLight"><stop stop-color="#fff8a4"/><stop offset=".5" stop-color="#ffb725" stop-opacity=".65"/><stop offset="1" stop-color="#ffb725" stop-opacity="0"/></radialGradient></defs></svg>`;

function meter(a,value){
 const kind=gear[a.type].icon,gal=kind==="G",max=gal?30:a.p[0];
 const pct=Math.max(-1,Math.min(1,value/max)),ratio=gal?pct:2*pct-1;
 const arc=range(51,i=>`<g transform="translate(0,30) rotate(${(i-25)*1.68})">${box(-.45,-54,.9,i%5?3:6,i>46?"#a94836":ink,0)}</g>`);
 const marks=[gal?-30:0,gal?0:max/2,max].map((v,i)=>text(30*(i-1),i===1?-9:1,+v.toPrecision(3),7)).join("");
 return box(-54,-37,108,77,dark,10)+box(-52,-36,104,72,"url(#casing)",9)+
 box(-46,-31,92,59,"#0b1521",7)+box(-44,-29,88,55,"#f9f3da",5)+arc+marks+
 text(0,10,kind,15)+
 `<g transform="translate(0,22) rotate(${Math.max(-45,ratio*42)})">${path("M0 0V-44","#c23d28",1.5)}</g>`+
 path("M-42 -26L23 -26L-35 20H-42Z","none",0,"#ffffff30")+
 disc(0,22,5,dark)+screw(0,22)+screw(-47,-31)+screw(47,-31)+text(0,35,gal?"µA / div · "+a.p[1]:"0 – "+max+" "+kind,6,"#e5e9e8");
}
function vessel(fill="#67bcd9",level=34){
 return box(-22,30-level,44,level,fill,3)+glass+path("M-26 -28H25L21 -23M-19 -24v48","#f8ffff",2)+range(6,i=>box(10,20-i*8,i%2?7:10,1.3,ink));
}
function tube(fill,h=40){
 return box(-9,30-h,18,h,fill,8)+box(-11,-34,22,67,"url(#glass)",10)+box(-13,-35,26,4,silver)+path("M-6 -26v44","#fff",1.5);
}
function spring(x,y,h,N=12){
 return path(`M${x} ${y}`+range(N,i=>`l${i%2?-14:14} ${h/N}`),ink,2.7);
}
export function face(a,value,data={}){
 const t=a.type,icon=gear[t].icon,[v,w]=a.p;
 const hue=fluidColour(t,data,a.p);
 if(["A","V","G"].includes(icon))return meter(a,value);
 if(icon==="M")return box(-30,-39,60,79,"#dd8c1d",8)+box(-27,-36,54,73,dark,7)+box(-22,-29,44,20,"#d4e3c1")+text(0,-15,data.OL?"OL":+value.toPrecision(3),10)+action("cycle",disc(0,12,18,silver)+disc(0,12,16,ink)+`<g transform="translate(0 12) rotate(${v*40-120})">${box(-3,-14,6,19,"#dd8c1d")}</g>`)+text(0,35,gear[t].settings[0][5][v],6,"white");
 if(t==="dc"||t==="ac")return box(-54,-34,108,72,dark,7)+box(-53,-34,106,66,"url(#casing)",6)+box(-46,-26,92,28,"#101e25",3)+text(0,-6,v.toFixed(1)+" V",18,"#71edd7")+box(-39,11,11,11,"#df6548")+disc(-18,17,3,"#69f9ab")+text(0,20,t.toUpperCase(),7,"#ecf5fa")+action("knob",disc(26,17,14,dark)+disc(26,17,12,silver)+disc(26,17,10,ink)+`<g transform="translate(26 17) rotate(${v*9-135})">${box(-1,-10,2,8,"white")}</g>`);
 if(icon==="key")return wood+action("toggle",box(-46,-29,92,43,"transparent")+box(-36,-8,17,17,brass)+box(19,-8,17,17,brass)+
 path(v?"M-28 -7L20 -29":"M-28 -7H28","#845121",7)+path(v?"M-28 -9L20 -31":"M-28 -9H28","#e4b562",4)+disc(-28,-7,5,silver)+box(v?12:20,v?-36:-16,16,16,"url(#bakelite)",4)+disc(0,16,3,v?"#bf4938":"#27b18c"));
 if(icon==="bulb"||icon==="led"){
   const power=t==="lamp"?v/80:t==="led"?value:Math.abs((data["I (A)"]||0)*(data["V (V)"]||0));
   const lit=power>0.00001;
   return (lit?`<g opacity="${Math.min(1,Math.sqrt(power))}">${disc(0,-8,50,"url(#lampLight)")}</g>`:"")+
   box(-22,20,44,10,dark)+box(-11,8,22,15,brass)+range(4,i=>box(-12,9+i*3,24,1,ink))+disc(0,-9,23,icon==="led"?(lit?"#ff3c28":"#a43731"):lit?"#fff4a3":"url(#glass)")+
   path("M-6 10L-9 -10l5 4 4 -5 4 5 5 -4 -3 20",lit?"#fb8a14":ink,1.6)+path("M-17 -11Q-16 -21 -8 -24","#fff",3);
 }
 if(icon==="coil")return wood+box(-46,-13,92,23,dark)+range(33,i=>box(-41+i*2.5,-14,2.35,28,"url(#copper)",1))+box(-46,-13,5,26,silver)+box(41,-13,5,26,silver)+(t==="rheo"?action("slide",box(-47,-30,94,5,silver)+box(-48,-38,96,25,"transparent")+box(-46+v*.8,-36,13,24,"url(#bakelite)")):"");
 if(t==="bridge"||t==="pot")return wood+box(-54,-10,108,21,"#ffdf9e")+ruler(-50,-10,21,5)+path("M-50 4H50",dark)+action("slide",box(-53,-37,106,42,"transparent")+box(v-52,-29,4,33,silver)+box(v-56,-32,12,21,"url(#bakelite)"))+text(0,20,v+" cm",7);
 if(t==="gauge"||t==="vernier")return (t==="gauge"?path("M-40 -6Q-40 29 -10 29Q8 28 8 0",ink,10):path("M-46 20V-26M-46 -10H51",ink,5)) +box(-49,-13,12,12,silver)+box(-37+v*(t==="gauge"?7:.22),-11,76-v*(t==="gauge"?7:.22),7,silver)+box(-7,-16,36,18,"#f8e6c4")+ruler(-5,-15,14,2.4)+box(25,-20,24,26,silver)+range(6,i=>box(25+i*4,-20,1,26,"#71818a"));
 if(t==="wire"||t==="sono"){
   const amplitude=(data["Relative amplitude"]||0)*15;
   return wood+box(-48,-13,96,21,"#f3d497")+ruler(-46,-13,24,4)+disc(-45,0,5,brass)+disc(45,0,5,brass)+path(`M-45 0Q0 ${amplitude} 45 0`,"#8c4222",2)+(amplitude?path(`M-45 0Q0 ${-amplitude} 45 0`,"#8c4222",1):"");
 }
 if(icon==="screen"&&t==="screen")return stand+box(-36,-34,72,54,dark)+box(-33,-31,66,48,"#fffcf5",1);
 if(icon==="watch")return box(-6,-40,12,10,silver)+disc(0,0,32,dark)+disc(0,0,28,"#fffefa")+range(12,i=>`<g transform="rotate(${i*30})">${box(-1,-26,2,5,dark)}</g>`)+path("M0 0L12 -15","#cd5842",2)+text(0,13,v+"×");
 if(icon==="vessel")return vessel(hue,Math.min(48,t==="vessel"?v*.47:36));
 if(icon==="probe")return box(-30,-36,60,37,dark)+box(-25,-29,50,22,"#e8f4ce")+text(0,-13,(data.pH??7).toFixed(2),14)+box(-5,0,10,36,silver)+disc(0,32,5,hue);
 if(icon==="tube")return tube(hue);
 if(icon==="tubes")return range(3,i=>`<g transform="translate(${(i-1)*30} -3) scale(.78)">${tube(i===a.p[1]?(observation(t,data)==="Negative test"?"#e7f2ec":"#e47948"):["#58bad4","#efc441","#779bd8"][i])}</g>`)+wood;
 if(icon==="chrom")return box(-23,-36,46,72,"#fff4d9")+box(-20,28-v*5,40,2,"#46b7c4")+disc(-7,28-v*(w?1.05:2.1),4,"#dd9a2c")+disc(8,28-v*(w?3.1:4.25),4,"#3a9266")+path("M-20 28h40");
 if(icon==="flask")return path("M-11 -32V-9L-32 27Q-32 32 -28 32H28Q32 32 32 27L11 -9V-32Z","#71a1b0",2,"url(#glass)")+path("M-17 5H17L29 28H-29Z",hue,1,hue)+box(-15,-34,30,5,silver);
 if(icon==="burette"||icon==="dropper"||icon==="thermometer")return box(-6,-37,12,67,silver)+box(-4,-35,8,62,"#f6fbfa")+box(-2,25-Math.min(58,t==="burette"?58-v:v*.75),4,Math.min(58,t==="burette"?58-v:v*.75),t==="thermometer"?"#d5573b":"#5d97b3")+range(12,i=>box(0,-34+i*5,5,1,ink))+(icon==="thermometer"?disc(0,30,8,"#dd5839"):box(-2,28,4,11,dark)+box(-14,21,28,5,brass));
 if(icon==="bottle")return box(-20,-16,40,51,"#4c899d")+box(-11,-30,22,15,brass)+box(-11,-34,22,6,dark)+text(0,11,"%",13,"#fff");
 if(icon==="strip")return path(`M-47 8Q0 8 45 ${8-(data["Deflection (mm)"]||0)*4}`,"#bc6940",9)+path("M-47 0H45",silver,6);
 if(icon==="cellPair")return `<g transform="translate(-26 7) scale(.81)">${vessel("#d7eded")}</g><g transform="translate(26 7) scale(.81)">${vessel("#4f9dd8")}</g>`+path("M-27 4V-26H27V4",ink,4)+box(-40,-30,6,48,silver)+box(34,-30,6,48,brass);
 if(icon==="balance")return stand+`<g transform="rotate(${Math.max(-18,Math.min(18,-(data["Imbalance (g)"]||0)))})">${box(-45,-23,90,5,brass)+path("M-48 9L-31 -20L-14 9M14 9L31 -20L48 9",dark,1.2)+box(-50,8,38,7,dark)+box(12,8,38,7,dark)}</g>`;
 if(icon==="pendulum"){
   const length=t==="pendulum"?32+v/7:50,period=data["Period (s)"]||2;
   return rail+box(-31,-36,5,55,silver)+box(-32,-36,38,4,dark)+`<g class="swing" style="transform-origin:0px -33px;animation-duration:${period}s;--arc:${t==="pendulum"?a.p[2]:(data["Amplitude (cm)"]||0)}deg">${path(`M0 -33v${length}`,dark,1)+disc(0,length-33,8,brass)}</g>`;
 }
 if(icon==="spring"||icon==="elastic"){const h=Math.min(50,25+100*(data["Extension (m)"]||0));return box(-32,-35,64,7,dark)+box(-30,-34,5,61,silver)+spring(-7,-28,h)+box(-10,h-28,20,13,brass)+rail;}
 if(icon==="vectors")return path("M-40 20L33 20L-40 -26Z","#70859b",1,"#eace99")+path("M-40 -26V20H33",dark,3)+disc(-40,20,5,brass);
 if(icon==="incline")return rail+`<g transform="translate(-30 18) rotate(${-v})">${box(-4,-4,60,5,brass)+disc(33,-13,10,ink)}</g>`;
 if(icon==="ramp")return path("M-44 -25L0 24L44 -25",ink,6)+disc(-27,-20,8,brass);
 if(icon==="launcher")return path("M-31 20Q0 -66 42 20","#9f622d",1)+`<g transform="translate(-31 20) rotate(${-v})">${box(-4,-8,37,16,dark)}</g>`+disc(4,-22,5,brass)+rail;
 if(icon==="block"||icon==="lamina")return (icon==="block"?box(-32,-15,64,32,"url(#walnut)"):path("M-30 -20L-3 -28L29 -3L15 15L-10 25L-39 0Z",ink,1,"#9aabba"))+rail;
 if(icon==="fork")return path("M-12 -35V0Q0 21 12 0V-35M0 10V36",silver,7);
 if(icon==="syringe")return box(-44,-16,88,32,"url(#glass)")+box(-42,-14,v*.8,28,"#8dd6d9")+box(-42+v*.8,-16,6,32,ink)+box(-38+v*.8,-3,90-v*.8,6,silver);
 if(icon==="venturi")return path("M-51 -21L-11 -7H11L51 -21V21L11 7H-11L-51 21Z",ink,2,"#92deef")+path("M-44 0H40M32 -4L40 0L32 4");
 return "";
}

