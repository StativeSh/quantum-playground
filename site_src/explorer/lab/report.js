import {mathParts} from "./math.js";
import {theory,results} from "./equations.js";
import {fmt,download} from "./ui.js";
import {defs} from "./faces.js";
import {plotObservations,short} from "./analysis.js";

// Assemble an A4 document locally. Canvas handles Devanagari shaping, math
// symbols and the same SVG diagrams as the workbench, without a font server.
function pdf(pages){
 const data=[],offsets=[0];
 let size=0;
 const put=value=>{
   const bytes=typeof value==="string"?new TextEncoder().encode(value):value;
   data.push(bytes);size+=bytes.length;
 };
 const obj=(id,body,stream)=>{
   offsets[id]=size;
   put(id+" 0 obj\n"+body);
   if(stream){put("\nstream\n");put(stream);put("\nendstream")}
   put("\nendobj\n");
 };
 put("%PDF-1.4\n%âãÏÓ\n");
 obj(1,"<< /Type /Catalog /Pages 2 0 R >>");
 obj(2,`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_,i)=>3+i*3+" 0 R").join(" ")}] >>`);
 pages.forEach(({bytes,width,height},i)=>{
   const p=3+i*3,command="q 595 0 0 842 0 0 cm /PageImage Do Q";
   obj(p,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /PageImage ${p+2} 0 R >> >> /Contents ${p+1} 0 R >>`);
   obj(p+1,`<< /Length ${command.length} >>`,command);
   obj(p+2,`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>`,bytes);
 });
 const xref=size;
 put("xref\n0 "+offsets.length+"\n0000000000 65535 f \n");
 for(const pos of offsets.slice(1))put(String(pos).padStart(10,"0")+" 00000 n \n");
 put(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
 return new Blob(data,{type:"application/pdf"});
}

async function imageOf(svg){
 if(!svg)return null;
 const copy=svg.cloneNode(true);
 copy.setAttribute("width","1600");
 copy.setAttribute("height","1200");
 copy.style.cssText="--fg:#18283d;--muted:#586b80;--accent:#006f66;--tint:#e4f6f1;font-family:system-ui,sans-serif";
 copy.insertAdjacentHTML("afterbegin",defs.slice(defs.indexOf("<defs>"),defs.indexOf("</svg>")));
 const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)],{type:"image/svg+xml"}));
 try{
  const image=new Image();image.src=url;await image.decode();return image;
 }finally{URL.revokeObjectURL(url)}
}
export async function makeReport({title,subject,student,intro,lesson,sections,diagram,sets,notes}){
 await document.fonts.ready;
 const img=await imageOf(diagram);
 const paper=document.createElement("canvas");
 paper.width=1488;paper.height=2105;
 const ctx=paper.getContext("2d");
 const pages=[],ink="#18283d",muted="#466078",teal="#00746a";
 const left=43,right=552,width=right-left;
 let y;
 const font=(size,bold=false)=>{ctx.font=(bold?"600 ":"400 ")+size+"px system-ui,sans-serif"};
 const text=(x,y,str,c=ink,max=width)=>{ctx.fillStyle=c;ctx.fillText(str,x,y,max)};
 function page(){
   ctx.setTransform(2.5,0,0,2.5,0,0);
   ctx.fillStyle="#ffffff";ctx.fillRect(0,0,596,843);
   ctx.fillStyle=teal;ctx.fillRect(left,30,23,4);
   font(9,true);text(left+30,36,"SCIENCE LAB    /    "+subject,teal,340);
   font(9);text(454,36,new Date().toLocaleDateString("en-GB"),muted,96);
   ctx.fillStyle="#deebe9";ctx.fillRect(left,798,width,1);
   font(8);text(left,815,title,muted,440);text(514,815,String(pages.length+1),teal);
   y=65;
 }
 function finish(){
   const raw=atob(paper.toDataURL("image/jpeg",.94).split(",")[1]);
   const bytes=new Uint8Array(raw.length);
   for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
   pages.push({bytes,width:paper.width,height:paper.height});
 }
 function room(n){if(y+n>785){finish();page()}}
 function lines(str,limit){
  const all=[];
  for(const para of String(str).split("\n")){
   let line="";
   for(const word of para.split(/\s+/)){
     if(line&&ctx.measureText(line+" "+word).width>limit){all.push(line);line=""}
     if(ctx.measureText(word).width>limit){
       for(const c of word){if(ctx.measureText(line+c).width>limit){all.push(line);line=""}line+=c}
     }else line+=(line?" ":"")+word;
   }
   all.push(line);
  }
  return all;
 }
 function paragraph(str){
   font(10.8);
   for(const line of lines(str,width)){
    room(17);font(10.8);text(left,y,line);y+=16;
   }
   y+=4;
 }
 // Compose TeX with the same glyphs and baselines as the notebook. Use the
 // original text if an equation cannot be decoded on this device.
 async function richParagraph(str,fallback=str){
   const parts=await mathParts(str).catch(()=>[]);
   if(!parts.some(p=>p.src))return paragraph(fallback);
   const size=11.5;
   let row=[],length=0,above=11,below=4;
   function flush(center=false){
     room(above+below+5);
     const baseline=y+above-9;
     let x=left+(center?(width-length)/2:0);
     font(10.8);
     for(const piece of row){
        if(piece.image)ctx.drawImage(piece.image,x,baseline-piece.top,piece.w,piece.h);
        else text(x,baseline,piece.word);
        x+=piece.w;
     }
     y+=above+below+4;
     row=[];length=0;above=11;below=4;
   }
   function add(piece){
      if(row.length&&length+piece.w>width)flush();
      if(!row.length&&piece.word===" ")return;
      row.push(piece);length+=piece.w;
   }
   font(10.8);
   for(const part of parts){
      if(part.src){
         const image=new Image();image.src=part.src;
         if(await image.decode().then(()=>true,()=>false)){
            if(part.display&&row.length)flush();
            const scale=Math.min(part.display?14:size,width/part.width,140/part.height);
            const w=part.width*scale,h=part.height*scale,top=h-part.drop*scale;
            add({image,w,h,top});
            above=Math.max(above,top);below=Math.max(below,h-top);
            if(part.display)flush(true);
            continue;
         }
      }
      for(const word of part.text.split(/(\n|[^\S\n]+)/).filter(Boolean)){
         if(word==="\n"){flush();continue}
         const w=ctx.measureText(word).width;
         if(w<=width)add({word,w});
         else for(const c of word)add({word:c,w:ctx.measureText(c).width});
      }
   }
   if(row.length)flush();
   y+=4;
 }
 function heading(str,after=22){
   room(32+after);y+=9;font(12,true);text(left,y,str,teal);y+=20;
 }
 function table(rows,keys){
   const cell=(width-32)/keys.length;
   font(8.5,true);
   const labels=keys.map(k=>lines(short(k),cell-10));
   const headerHeight=12+Math.max(...labels.map(c=>c.length))*12;
   function header(){
     room(headerHeight+26);ctx.fillStyle="#e1f1ee";ctx.fillRect(left,y,width,headerHeight);
     font(8.5,true);text(left+6,y+14,"#",teal);
     labels.forEach((column,i)=>column.forEach((v,j)=>text(left+37+i*cell,y+14+j*12,v,teal,cell-8)));
     y+=headerHeight;
   }
   header();
   rows.forEach((r,i)=>{
     if(y+21>785){room(25);header()}
     ctx.fillStyle=i%2?"#f0f5f8":"#fafcfd";ctx.fillRect(left,y,width,20);
     font(9);text(left+6,y+14,i+1,muted,23);
     keys.forEach((k,j)=>text(left+37+j*cell,y+14,fmt(r[k]),ink,cell-10));
     y+=20;
   });
   y+=8;
 }
 page();font(21,true);text(left,y,title);y+=20;
 if(student){font(11,true);text(left,y,student,muted);y+=20}
 for(const [label,v] of intro){
   heading(label);
   if(lesson&&label==="Theory")await richParagraph(theory(lesson),v);
   else paragraph(v);
 }
 if(img){
   heading("Apparatus arrangement",221);
   ctx.fillStyle="#f6f8fa";ctx.fillRect(left,y-5,width,220);
   ctx.drawImage(img,158,y-5,287,215);
   y+=224;
 }
 for(const set of sets){
   const {name,rows,keys,analysis,x,y:yKey,detail}=set;
   const plot=analysis?.points.length>1;
   const size=70+rows.length*20+(plot?272:0);
   if(size<680)room(size);
   heading(name,65);table(rows,keys);
   if(analysis?.points.length>1){
     room(240);
     ctx.fillStyle="#f4f8fb";ctx.fillRect(left,y,width,200);
     const chart=document.createElement("canvas");chart.width=1320;chart.height=530;
     plotObservations(chart,analysis,x,yKey,true);
     ctx.drawImage(chart,left,y,width,201);
     y+=218;
   }
   if(detail)await richParagraph(results(detail),detail);
 }
 for(const [label,v] of sections){heading(label);await richParagraph(results(v),v)}
 if(notes){heading("Calculations and conclusion");await richParagraph(notes)}
 finish();
 download(pdf(pages),"science-practical.pdf");
}

