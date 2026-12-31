export const $=id=>document.getElementById(id);
export const fmt=v=>Number.isFinite(v)?String(+v.toPrecision(5)):"–";
export function escapeHTML(value){
 return String(value).replace(/[<>&"']/g,x=>({"<":"&lt;",">":"&gt;","&":"&amp;",'"':"&quot;","'":"&#39;"}[x]));
}
export const read=(key,fallback)=>{
 try{return JSON.parse(localStorage.getItem("qplay.lab."+key))??fallback}catch{return fallback}
};
export const write=(key,value)=>{
 try{
 if(value==null)localStorage.removeItem("qplay.lab."+key);
 else localStorage.setItem("qplay.lab."+key,JSON.stringify(value));
 return true;
 }catch{return false}
};
export const hindi=read("language","en")==="hi";
export const tr=(en,hi)=>hindi?hi:en;
export function download(blob,name){
 const a=document.createElement("a");
 a.href=URL.createObjectURL(blob);
 a.download=name;
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
export const content=$("content"), modal=$("modal");
export function show(title,style=""){
 $("heading").textContent=title;
 content.replaceChildren();
 modal.className=style;
 if(!modal.open)modal.showModal();
 modal.scrollTop=0;
}
let timer;
export function notify(message){
 $("notice").textContent=message;
 clearTimeout(timer);
 timer=setTimeout(()=>$("notice").textContent="",3200);
}
export function panel(name,scroll=false){
 for(const button of $("tabs").children){
   const active=button.dataset.panel===name;
   button.classList.toggle("active",active);
   button.setAttribute("aria-pressed",String(active));
   $(button.dataset.panel).hidden=!active;
 }
 $("right").scrollTop=0;
 if(scroll&&matchMedia("(max-width:860px)").matches)$("right").scrollIntoView({block:"start"});
}
export function action(parent,label,fn,cls=""){
 const button=document.createElement("button");
 button.textContent=label;button.className=cls;button.onclick=fn;
 parent.append(button);
 return button;
}
export const storageWarning=()=>notify(tr("Storage unavailable or full. Export your work.","संग्रहण उपलब्ध नहीं है। अपनी फ़ाइल डाउनलोड करें।"));
export const modalClose=()=>modal.close();
$("close").onclick=modalClose;
modal.onclose=()=>{if(!modal.open)content.replaceChildren()};
export function initUI(){
  document.documentElement.lang=hindi?"hi":"en";
  $("language").textContent=tr("हिन्दी","English");
  $("language").lang=tr("hi","en");
  $("language").onclick=()=>{
   if(write("language",tr("hi","en")))location.reload();
   else storageWarning();
  };
  $("full").onclick=async()=>{
    if(document.fullscreenElement){await document.exitFullscreen();return}
    if(document.body.classList.contains("maximised")){document.body.classList.remove("maximised");return}
    try{await document.documentElement.requestFullscreen()}
    catch{document.body.classList.add("maximised")}
  };
  window.addEventListener("keydown",e=>{if(e.key==="Escape")document.body.classList.remove("maximised")});
  for(const button of $("tabs").children)button.onclick=()=>panel(button.dataset.panel);
}
export function surface(){
 // A tileable maple texture with subtle growth rings. The drawing remains
 // readable when CSS backgrounds are disabled or reduced transparency is used.
 const tile=document.createElement("canvas"),w=tile.width=1024,h=tile.height=640;
 const ctx=tile.getContext("2d"),image=ctx.createImageData(w,h);
 let seed=149;
 const rand=()=> (seed=seed*16807%2147483647)/2147483647;
 const pi=Math.PI*2;
 const stripe=Array.from({length:h},()=>rand()-0.5);
 for(let y=0;y<h;y++){
   const board=Math.floor(y/160);
   for(let x=0;x<w;x++){
     const u=x*pi/w;
     const curve=y+3*Math.sin(u*2+board)+6*Math.sin(u+y*.014)+2*Math.cos(4*u+y*.012);
     const grain=2*Math.sin(curve*1.36)+3*Math.sin(curve*.29)+1.5*Math.sin(curve*2.2);
     const seam=y%160===0?-42:y%160===1?16:y%160===159?-8:0;
     const ring=3.5*Math.sin(curve*.12+1.4*Math.sin(u*3+board*2))+1.75*Math.cos(6*u+curve*.09);
     const value=grain+ring+seam+stripe[(Math.round(curve)+h)%h]*12+9*(rand()-0.5)-[1,7,0,4][board];
     const i=(y*w+x)*4;
     image.data.set([230+value*.69,194+value,148+value,255],i);
   }
 }
 ctx.putImageData(image,0,0);
 return tile;
}

