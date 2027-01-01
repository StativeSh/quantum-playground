import {meterAngle} from "./motion.js";
import { gear,currentUnit } from "./equipment.js";
import { fluidColour, observation } from "./chemistry.js";

import {range,dark,silver,brass,ink,box,disc,path,text,screw,action,wood,stand,rail,glass,ruler} from "./drawing.js";
import {bands,brightness,placesFor,knobX,placeLabel,digit} from "./controls.js";
export {defs} from "./drawing.js";

function meter(a,value){
 const kind=gear[a.type].icon,gal=kind==="G",max=gal?30:a.p[0];
 const n=gal?120:50;
 const arc=range(n+1,i=>{
    const angle=(2*i/n-1)*48;
    const red=i>n-4||gal&&i<4;
    return `<g transform="translate(0 22) rotate(${angle})">${box(gal?-.19:-.37,-47,gal?.38:.74,gal?(i%2?1.75:i%10?3.5:6):i%5?3:i%10?5:7,red?"#ae422f":ink,0)}</g>`;
 });
 const marks=range(gal?7:6,i=>{
    const f=i/(gal?6:5),angle=(2*f-1)*48*Math.PI/180;
    const v=gal?10*i-30:max*f;
    return text(35*Math.sin(angle),24-35*Math.cos(angle),+v.toPrecision(3),max%1?4.6:5.6);
 });
 const unit=kind==="A"?currentUnit(a.type):kind;
 return box(-54,-37,108,77,dark,10)+box(-52,-36,104,72,"url(#casing)",9)+
 box(-46,-31,92,59,"#0b1521",7)+box(-44,-29,88,55,"#f9f3da",5)+
 (gal?path("M-32 -7 A43 43 0 0 1 32 -7",silver,4)+path("M0 -26V-15","#007567",1.5)+text(-31,13,"−",7)+text(31,13,"+",7):"")+
 path("M-34.9 -9.45 A47 47 0 0 1 34.9 -9.45",dark,.6)+arc+marks+
 text(0,9,unit,13)+
 `<g class="meterNeedle" transform="translate(0 22) rotate(${meterAngle(a,value)})">${path("M1 0V-44","#37271d40",1.6)}${path("M0 3V-45","#ac3224",1.12)}</g>`+
 path("M-42 -26L23 -26L-35 20H-42Z","none",0,"#ffffff30")+
 disc(0,22,5,dark)+screw(0,22)+screw(-47,-31)+screw(47,-31)+text(0,35,gal?"µA / div · "+a.p[1]:"0 – "+max+" "+unit,6,"#e5e9e8");
}
function knob(x,y,r,angle){
 const rotate=(a,html)=>`<g transform="rotate(${a})">${html}</g>`;
 return `<g transform="translate(${x} ${y}) scale(${r/14})">`+
 disc(0,1,14,"#081117")+disc(0,0,13,silver)+disc(0,0,11.5,"url(#casing)")+
 range(20,i=>rotate(i*18,box(-.45,-12,.9,2.5,"#142432",0)))+
 rotate(angle,box(-1.2,-11,2.4,8,"white"))+"</g>";
}
function supply(a){
 const v=a.p[0],on=!a.off;
 return box(-54,-34,108,72,dark,7)+box(-53,-34,106,66,"url(#casing)",6)+
 box(-47,-28,94,29,"#70828a",4)+box(-46,-27,92,27,"#101e25")+
 text(0,-7,on?v.toFixed(1)+" V":"OFF",18,on?"#71edd7":"#8da0a5")+
 path("M-43 -25L6 -25L-10 -14H-43Z","none",0,"#ffffff16")+
 action("power",box(-45,5,21,24,"#0b141b",4)+box(-43,7,17,20,"url(#lacquer)")+
 box(-42,on?21:8,15,5,"#ffb09670")+text(-34.5,20,on?"I":"O",9,"white"))+
 disc(-16,17,4,"#10212a")+disc(-16,17,2.7,on?"#64ffad":"#566162")+
 text(-2,20,a.type.toUpperCase(),8,"#ecf5fa")+
 range(11,i=>`<g transform="translate(26 16) rotate(${i*27-135})">${box(-.45,-17,.9,i%5?1.4:2.6,"#e3e6dc",0)}</g>`)+
 action("knob",knob(26,16,14,v*9-135));
}
function resistanceBox(v,type){
 const shunt=type==="shunt",r=shunt?7:9;
 return box(-56,-29,112,63,"#773f20",6)+box(-55,-31,110,59,"url(#walnut)",5)+box(-51,-28,102,52,"url(#bakelite)",4)+
 box(-36,-25,72,14,"#000e14")+text(0,-15,(shunt?"S  ":"R  ")+(+v.toFixed(3))+" Ω",9,"#9ce6d1")+screw(-45,-21)+screw(45,-21)+
 placesFor(type).map((place,i)=>{
    const x=knobX(type,i),n=digit(v,place);
    return action("decade-"+place,box(x-r-1,-10,2*r+2,27,"transparent")+knob(x,0,r,n*30-135)+
      text(x,3,n,7,"#fff")+text(x,16,placeLabel(place),5.8,"#f6dba7"));
 }).join("");
}
function light(a,data){
 const led=a.type==="led",b=brightness(a,data);
 const glow=disc(0,-10,led?49:65,led?"url(#diodeGlow)":"url(#lampLight)");
 const halo=`<g class="illumination" pointer-events="none" data-brightness="${b.toFixed(4)}" opacity="${b}">${glow}</g>`;
 if(led)return wood+path("M-10 -3V13H-39M10 -3V13H39",silver,3)+
  path("M-16 2V-19a16 16 0 1 1 32 0V2Z","#7f2e24",1,"#ba332e")+
  box(-19,1,38,5,"#8d241b")+path("M-10 -27Q-4 -34 4 -30","#ffb19d",2)+
  path("M-8 1V-9H0M8 1V-15H2","#681b16",2)+halo;
 return halo+box(-33,26,66,9,"url(#casing)")+
  box(-18,17,36,12,"url(#bakelite)")+
  path("M-11 11 C-12 5 -25 1 -25 -16 A25 25 0 1 1 25 -16 C25 2 12 5 11 11Z","#718e92",.9,"url(#bulbGlass)")+
  `<g opacity="${b}">${disc(0,-15,22,"#fff168")}</g>`+
  path("M-6 10L-10 -16M6 10L10 -16","#655442",1.35)+
  path("M-10 -16l3 4 4 -6 3 6 3 -6 4 6 3 -4",b>.1?"#fffcce":ink,1.8)+
  path("M-19 -14Q-22 -25 -9 -33","#fff",3)+disc(-4,-35,1.7,"#fff")+
  box(-12,8,24,12,brass)+range(4,i=>path(`M-12 ${10+i*3}l24 -2`,"#6e4927",1.15));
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
 if(t==="dc"||t==="ac")return supply(a);
 if(t==="box"||t==="shunt")return resistanceBox(v,t);
 if(t==="r")return path("M-50 0H50",silver,4)+box(-32,-11,64,22,"url(#ceramic)",10)+
 bands(v).map((color,i)=>box([-21,-12,-3,16][i],-10.9,5,21.8,color,1)).join("")+
 box(-24,-8,47,3,"#ffffff52")+text(0,21,+v.toFixed(2)+" Ω",7);
 if(icon==="key")return wood+action("toggle",box(-46,-29,92,43,"transparent")+box(-36,-8,17,17,brass)+box(19,-8,17,17,brass)+
 path(v?"M-28 -7L20 -29":"M-28 -7H28","#845121",7)+path(v?"M-28 -9L20 -31":"M-28 -9H28","#e4b562",4)+disc(-28,-7,5,silver)+box(v?12:20,v?-36:-16,16,16,"url(#bakelite)",4)+disc(0,16,3,v?"#bf4938":"#27b18c"));
 if(icon==="bulb"||icon==="led")return light(a,data);
 if(icon==="coil")return wood+box(-46,-13,92,23,dark)+range(33,i=>box(-41+i*2.5,-14,2.35,28,"url(#copper)",1))+box(-46,-13,5,26,silver)+box(41,-13,5,26,silver)+(t==="rheo"?action("slide",box(-47,-30,94,5,silver)+box(-48,-38,96,25,"transparent")+box(-42+v*.8,-26,4,15,brass)+box(-47+v*.8,-36,14,21,"url(#bakelite)")+screw(-40+v*.8,-25)):"");
 if(t==="sono"){
   const amplitude=Math.min(17,Math.abs(data["Relative amplitude"]||0)*17);
   const end=-37+(v-5)/145*80;
   return wood+box(-53,-5,106,18,"url(#walnut)")+
    path("M-51 1H51",ink,1)+path("M-44 -16L-51 2H-37Z",ink,1,brass)+
    path(`M-44 -16Q${(end-44)/2} ${-16-amplitude} ${end} -16`,"#8c4222",2)+
    path(`M-44 -16Q${(end-44)/2} ${-16+amplitude} ${end} -16`,"#8c4222",1.25)+
    action("slide",path(`M${end} -16l-7 18h14Z`,ink,1,brass)+box(end-3,-25,6,9,ink))+
    text(0,20,v+" cm",7);
 }
 if(t==="wire"){
   return wood+box(-48,-19,96,25,"#f3d497")+ruler(-46,-19,24,4)+
      disc(-45,0,5,brass)+disc(45,0,5,brass)+screw(-45,0)+screw(45,0)+path("M-45 0H45","#8c4222",Math.max(.9,Math.min(4,w*3)))+
      text(0,18,v+" cm  ·  "+w+" mm",7);
 }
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

