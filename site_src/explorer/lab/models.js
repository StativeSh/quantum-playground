// Lab-scale models in bench units. Local +Y points up, +Z towards the user.
// The identity, electrical terminals and readings are shared with the 2D view.
import * as T from "./vendor/three.module.min.js";
import {gear} from "./equipment.js";
import {fluidColour} from "./chemistry.js";
import {fmt} from "./ui.js";

const steel="#a6b6c0",ink="#283846",dark="#142331",black="#101820",white="#faf8ef",brass="#e9b357",copper="#cb6941",wood="#bd743c",red="#e04538",teal="#088c88",glass="#a4e0ef";
const pi=Math.PI;
const V=(...p)=>new T.Vector3(...p);
const repeat=(n,fn)=>{for(let i=0;i<n;i++)fn(i)};
export function release(group){
 group.traverse(child=>{
   if(child.geometry&&!child.geometry.userData.reuse)child.geometry.dispose();
   const m=child.material;
   if(m&&!m.userData.reuse){m.map?.dispose();m.dispose()}
 });
 group.removeFromParent();
}
export function makeKit(){
 const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(1,24,16),round=new T.CylinderGeometry(1,1,1,28);
 const common=[cube,ball,round],materials=new Map();
 for(const geo of common)geo.userData.reuse=true;
 function material(color,opacity=1){
   if(typeof color!=="string")return color;
   const key=color+opacity;
   if(!materials.has(key)){
     const paint=new T.MeshStandardMaterial({color,metalness:[steel,copper,brass].includes(color)?.4:.04,roughness:.49,transparent:opacity<1,opacity,depthWrite:opacity===1});
     paint.userData.reuse=true;
     materials.set(key,paint);
   }
   return materials.get(key);
 }
 function dispose(){
   common.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
 }
 function build(a,data,pins,focus,pending,lit){
   const part=new T.Group(),type=a.type,def=gear[type],icon=def.icon;
   part.userData.id=a.id;
   part.rotation.y=-a.rotation*pi/180;
   const [v,w]=a.p;
   const value=Object.values(data)[0]??0;
   const tag=(obj,action)=>{obj.userData.control=action;return obj};
   function mesh(geo,c,x,y,z,sx=1,sy=1,sz=1,opacity=1){
     const obj=new T.Mesh(geo,material(c,opacity));
     obj.position.set(x,y,z);obj.scale.set(sx,sy,sz);
     obj.castShadow=obj.receiveShadow=opacity===1;
     part.add(obj);return obj;
   }
   const box=(x,y,z,b,h,d,color,opacity)=>mesh(cube,color,x,y,z,b,h,d,opacity);
   const oval=(x,y,z,r,color,h=r,d=r,opacity=1)=>mesh(ball,color,x,y,z,r,h,d,opacity);
   const drum=(x,y,z,r,h,c,opacity)=>mesh(round,c,x,y,z,r,h,r,opacity);
   const cone=(x,y,z,r1,r2,h,c,opacity)=>mesh(new T.CylinderGeometry(r1,r2,h,24),c,x,y,z,1,1,1,opacity);
   const path=(points,r,c,smooth=false)=>{
     const section=new T.CatmullRomCurve3(points.map(p=>V(...p)),false,"catmullrom",smooth?.5:0);
     return mesh(new T.TubeGeometry(section,Math.max(8,points.length*2),r,7),c,0,0,0);
   };
   const flat=(x,y,z,b,d,painter)=>{
      const canvas=document.createElement("canvas");canvas.width=480;canvas.height=Math.round(480*d/b);
      const ctx=canvas.getContext("2d");
      ctx.scale(480/b,480/b);ctx.translate(b/2,d/2);
      painter(ctx);
      const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
      const plane=mesh(new T.PlaneGeometry(b,d),new T.MeshBasicMaterial({map,side:T.DoubleSide,transparent:true}),x,y,z);
      plane.rotation.x=-pi/2;return plane;
   };
   function display(x,y,z,width,height,label,bg=black,fg="#7ef5d1"){
     flat(x,y,z,width,height,ctx=>{
       ctx.fillStyle=bg;ctx.fillRect(-width/2,-height/2,width,height);
       ctx.font=`bold ${height*.72}px ui-monospace, monospace`;ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillStyle=fg;
       ctx.fillText(label,0,0,width*.92);
     });
   }
   function ticks(y,z=0,b=100){
     flat(0,y,z,b,15,ctx=>{
       ctx.fillStyle="#ffdc95";ctx.fillRect(-b/2,-7.5,b,15);
       ctx.fillStyle=ink;
       ctx.font="bold 4px sans-serif";ctx.textAlign="center";
       repeat(51,i=>{
          const x=(i/50-.5)*(b-5);
          ctx.fillRect(x,-7,.55,i%5?4:7);
          if(i%10===0)ctx.fillText(i*2,x,5);
       });
     });
   }
   const base=(b=103,d=60,c=wood)=>{
     box(0,4,0,b,8,d,c);
     box(0,8,0,b-3,2,d-3,c);
   };
   const support=(height=60,x=0)=>{
     drum(x,4,0,24,8,ink);
     drum(x,height/2,0,3,height,steel);
   };
   const horizontal=(x,y,z,r,L,c)=>{
     const ob=drum(x,y,z,r,L,c);ob.rotation.z=pi/2;return ob;
   };
   const pointer=(angle,length=28)=>{
      const dir=Math.sin(angle),dy=Math.cos(angle);
      for(const sign of [-1,1]){
        const p=box(sign*dir*length/2,14,sign*dy*length/2,6,3,length,sign===-1?red:dark);
        p.rotation.y=angle;
      }
      drum(0,17,0,3,4,brass);
   };
   let pinHeight=14;
   if(focus){
     box(0,1,0,125,2,93,teal,.6);
     box(0,2,0,118,1,86,white,.52);
   }
   if(["A","V","G"].includes(icon)){
     pinHeight=18;
     box(0,12,0,102,23,77,dark);
     box(0,24,0,99,3,74,ink);
     box(0,26,0,89,2,58,black);
     flat(0,27.1,0,85,54,ctx=>{
       ctx.fillStyle="#fff9df";ctx.fillRect(-43,-28,86,56);
       ctx.translate(0,21);
       const max=icon==="G"?30:v;
       const fraction=icon==="G"?value/max:(2*value/max)-1;
       ctx.lineWidth=.7;
       ctx.font="bold 5px sans-serif";ctx.textAlign="center";ctx.fillStyle=ink;
       repeat(51,i=>{
         ctx.save();ctx.rotate((i-25)*.031);
         ctx.strokeStyle=i<46?ink:red;
         ctx.beginPath();ctx.moveTo(0,-46);ctx.lineTo(0,i%5?-43:-40);ctx.stroke();
         if(i%25===0)ctx.fillText(fmt((icon==="G"?i/25-1:i/50)*max),0,-34);
         ctx.restore();
       });
       ctx.font="bold 11px system-ui";ctx.fillText(icon,0,-13);
       ctx.rotate(.774*Math.max(-1,Math.min(1,fraction)));
       ctx.fillStyle="#a42b21";ctx.fillRect(-.66,-42,1.32,42);
     });
     drum(0,28,21,4.2,2.8,ink);
     repeat(4,i=>drum(i%2?45:-45,26,i<2?-32:32,2.1,2.3,steel));
   }else if(["dc","ac"].includes(type)||icon==="M"){
     pinHeight=19;
     box(0,16,0,106,31,73,icon==="M"?"#e69825":ink);
     box(0,32,0,99,2,67,dark);
     display(0,33.2,-14,82,23,icon==="M"?data.OL?"OL":fmt(value):v.toFixed(1)+" V");
     const k=icon==="M"?"cycle":"knob";
     tag(drum(25,38,14,14,10,steel),k);
     tag(drum(25,43,14,12,4,black),k);
     const angle=icon==="M"?.66*v-1.8:v*.155-2.32;
     tag(box(25+6*Math.sin(angle),45.5,14-6*Math.cos(angle),2,1,10,white),k).rotation.y=-angle;
     box(-34,35,15,12,5,8,red);drum(-17,35,15,2.5,6,"#63ffc0");
     display(-4,33.4,14,19,10,icon==="M"?"DMM":type.toUpperCase(),dark,white);
   }else if(icon==="key"){
     base();
     for(const x of [-30,30]){drum(x,15,0,9,13,brass);drum(x,22,0,4,4,steel)}
     const angle=v?.52:0;
     tag(box(-30+30*Math.cos(angle),22+30*Math.sin(angle),0,60,5,11,brass),"toggle").rotation.z=angle;
     const x=-30+60*Math.cos(angle);
     tag(drum(x,28+60*Math.sin(angle),0,7,10,black),"toggle");
     tag(oval(x,34+60*Math.sin(angle),0,10,ink,5),"toggle");
     drum(0,10,18,3,3,v?red:teal);
   }else if(icon==="coil"||icon==="spring"){
     if(icon==="spring"){
        base(80,40,ink);
        drum(-28,54,0,2,101,steel);horizontal(-13,103,0,3,34,steel);
        const L=36+Math.min(38,Math.abs(data["Extension (m)"]||0)*350);
        path(Array.from({length:90},(_,i)=>[9*Math.cos(i*.56),101-L*i/89,9*Math.sin(i*.56)]),1.5,brass,true);
        drum(0,92-L,0,12,17,dark);
     }else{
       base();
       horizontal(0,28,0,11,99,w===1?steel:ink);
       path(Array.from({length:230},(_,i)=>[-42+i*84/229,28+12*Math.cos(i*.62),12*Math.sin(i*.62)]),1.72,copper,true);
       for(const x of [-45,45])box(x,27,0,5,37,32,ink);
       if(type==="rheo"){
         horizontal(0,50,0,2.4,94,steel);
         tag(box(-40+.8*v,50,0,14,16,22,black),"slide");
       }
     }
   }else if(icon==="scale"||icon==="wire"){
     base(116,def.ports.length?59:28);
     ticks(9.2,def.ports.length?-7:0);
     if(icon==="wire"||def.ports.length){
        horizontal(0,15,8,1.3,100,copper);
        for(const x of [-50,50])drum(x,13,8,4,10,brass);
     }
     if(["bridge","pot"].includes(type)){
        tag(box(v-50,18,0,4,5,30,steel),"slide");tag(drum(v-50,27,-4,6,18,ink),"slide");
     }
   }else if(icon==="bulb"||icon==="led"){
     const active=type==="lamp"?v>0:Math.abs(data["I (A)"]||0)>1e-6;
     base(99,52,ink);drum(0,18,0,16,17,brass);
     repeat(4,i=>drum(0,11+4*i,0,17,1.8,dark));
     const color=icon==="led"?red:"#ffdc59";
     oval(0,45,0,24,active?new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:1.4}):icon==="led"?red:glass,25,24,active?1:.58);
     path([[-9,23,0],[-9,44,0],[0,38,0],[9,44,0],[9,23,0]],1.2,active?"#ffffff":copper);
     if(active)oval(0,45,0,33,color,34,33,.14);
   }else if(icon==="box"){
     base(112,65);
     box(0,20,0,101,23,55,wood);box(0,32,0,102,4,56,ink);
     repeat(10,i=>{const x=(i%5-2)*18,z=i<5?-12:12;drum(x,36,z,7,6,brass);drum(x,41,z,4,7,black)});
   }else if(["resistor","diode","cap","ldr"].includes(icon)){
     base(100,48);
     horizontal(0,20,0,1.6,100,steel);
     if(icon==="ldr"){
       drum(0,23,0,20,12,copper);drum(0,30,0,19,2,"#f4d488");
       path([[-10,32,-7],[-5,32,7],[0,32,-7],[5,32,7],[10,32,-7]],1.5,ink);
     }else{
        const r=icon==="cap"?16:9;
        horizontal(0,21,0,r,56,icon==="diode"?ink:icon==="cap"?"#236da4":"#ecc486");
        if(icon==="resistor")["#8c4828",ink,red,brass].forEach((color,i)=>horizontal(i*11-18,21,0,r+.4,4,color));
        else horizontal(17,21,0,r+.4,6,white);
     }
   }else if(icon==="cell"||icon==="mag"){
      if(type==="wood")horizontal(0,16,0,16,91,wood);
      else if(icon==="mag"){
        box(-24,10,0,48,19,25,red);box(24,10,0,48,19,25,"#315ca0");
        display(-24,20,0,18,13,"N",red,white);display(24,20,0,18,13,"S","#315ca0",white);
      }else{
        base(104,55,ink);
        horizontal(0,26,0,17,88,dark);horizontal(-27,26,0,17.6,30,copper);horizontal(-45,26,0,7,7,steel);
        display(0,43,0,40,12,fmt(v)+" V",dark,white);
      }
   }else if(icon==="transformer"){
      base(115,70,ink);
      for(const x of [-32,32]){box(x,28,0,16,45,18,steel);repeat(9,i=>drum(x,15+i*4,0,15,3.5,copper))}
      for(const y of [12,51])box(0,y,0,81,10,19,steel);
   }else if(icon==="candle"){
      drum(0,6,0,20,10,ink);drum(0,31,0,10,44,"#ffe3ad");drum(0,57,0,1.2,8,black);
      oval(0,67,0,7,"#fa752d",14,7);oval(0,64,4,4,"#ffde71",8,4);
   }else if(["convex","concave","cm","vm","plane"].includes(icon)){
      support(45);
      if(["convex","concave"].includes(icon)){
        const points=[];
        repeat(19,i=>{
          const r=i*35/18;
          const y=icon==="convex"?9-6*(r/35)**2:2.2+6*(r/35)**2;
          points.push(new T.Vector2(r,y));
        });
        points.push(...[...points].reverse().map(p=>new T.Vector2(p.x,-p.y)));
        mesh(new T.LatheGeometry(points,40),glass,0,58,0,1,1,1,.65).rotation.z=pi/2;
      }else{
        const surface=new T.PlaneGeometry(72,72,28,28);
        const pos=surface.getAttribute("position");
        for(let i=0;i<pos.count;i++){
           const z=(pos.getX(i)**2+pos.getY(i)**2)/175;
           pos.setZ(i,icon==="plane"?0:icon==="cm"?z:-z);
        }
        surface.computeVertexNormals();
        const mat=new T.MeshStandardMaterial({color:"#bfd5e1",side:T.DoubleSide,roughness:.13,metalness:.45});
        mesh(surface,mat,0,58,0).rotation.y=-pi/2;
      }
      mesh(new T.TorusGeometry(35,2,8,48),ink,0,58,0).rotation.y=pi/2;
   }else if(icon==="screen"||icon==="slit"){
     support(45);
     box(0,61,0,6,81,86,ink);
     if(icon==="slit")box(0,61,0,7,56,Math.max(1,v*6),white);
     else {
       box(0,61,0,7,73,78,white);
       if(data["Image height (cm)"]!=null){
         const h=Math.min(30,Math.max(-30,data["Image height (cm)"]*4));
         box(-4,61+h/2,0,1,Math.abs(h),4,"#d9742f");
         oval(-4,61+h,0,3,"#ffad26",4,4);
       }
     }
   }else if(icon==="prism"||icon==="slab"){
     base(90,74,ink);
     if(icon==="prism")mesh(new T.CylinderGeometry(42,42,57,3),glass,0,38,0,1,1,1,.8);
     else box(0,28,0,73,38,59,glass,.74);
   }else if(icon==="power"||icon==="laser"){
     support(55);
     if(icon==="laser"){horizontal(0,56,0,15,82,dark);horizontal(42,56,0,7,7,red)}
     else{box(0,56,0,78,32,44,ink);box(42,56,0,8,18,24,brass)}
   }else if(icon==="scope"){
     base(92,58,ink);
     drum(-34,49,0,3,89,steel);horizontal(-5,64,0,4,66,steel);
     drum(14,68,0,11,56,ink);drum(14,99,0,9,9,brass);drum(14,35,0,8,14,steel);
     ticks(9.3,14,78);
   }else if(icon==="compass"||icon==="watch"||icon==="pro"){
     drum(0,6,0,36,12,brass);drum(0,12,0,32,2,white);
     if(type==="tg")mesh(new T.TorusGeometry(40,5,8,48),copper,0,45,0);
     flat(0,13.2,0,63,63,ctx=>{
       ctx.fillStyle=ink;
       repeat(36,i=>{ctx.rotate(pi/18);ctx.fillRect(-.55,-31,1.1,i%3?3:6)});
     });
     pointer(((data["Angle (°)"]??data["Incidence (°)"]??v??0)+180)*pi/180);
   }else if(icon==="mass"){
     const n=Math.min(7,Math.ceil(v*2)+1);
     repeat(n,i=>{drum(0,5+i*9,0,22,8,brass);drum(0,9+i*9,0,21,1,dark)});
     drum(0,n*9+9,0,4,20,steel);
     mesh(new T.TorusGeometry(7,2,8,16),steel,0,n*9+24,0);
   }else if(icon==="gauge"){
     path([[-43,9,-12],[-43,9,13],[-29,9,24],[-9,9,24],[4,9,12],[4,9,-12]],6,ink,true);
     horizontal(-39,9,-11,5,12,steel);horizontal(7,9,-11,4,68,steel);horizontal(34,9,-11,9,34,brass);
     ticks(19,-11,49);
   }else if(["pendulum","balls"].includes(icon)){
     base(98,57,ink);
     for(const x of [-43,43])drum(x,55,0,2,93,steel);
     horizontal(0,102,0,3,91,steel);
     for(const sign of icon==="balls"?[-1,1]:[1]){
       const arm=new T.Group();arm.position.y=100;
       const length=type==="pendulum"?Math.min(69,28+v*.3):64;
       const string=drum(0,-length/2,0,.85,length,black),bob=oval(0,-length,0,10,brass);
       arm.add(string,bob);part.add(arm);
       arm.rotation.z=sign*(icon==="balls"?Math.min(.55,w/40):.1);
       if(icon==="pendulum")part.userData.swing={arm,period:data["Period (s)"]||2,angle:(a.p[2]&&type==="pendulum"?a.p[2]:6)*pi/180};
     }
   }else if(icon==="balance"){
     base(105,57,ink);drum(0,38,0,4,65,steel);
     const arm=new T.Group();part.add(arm);arm.position.y=67;
     arm.add(horizontal(0,0,0,3,83,brass));
     for(const x of [-39,39]){
       arm.add(path([[x-12,-26,0],[x,0,0],[x+12,-26,0]],1,ink),cone(x,-28,0,16,9,7,copper));
     }
     arm.rotation.z=Math.max(-.27,Math.min(.27,(data["Imbalance (g)"]||0)*.01));
   }else if(["incline","ramp","launcher"].includes(icon)){
     base(110,57,ink);
     const angle=Math.max(.05,Math.min(pi/2,(v??30)*pi/180)),h=42*Math.sin(angle);
     box(0,14+h,0,92,7,44,wood).rotation.z=angle;
     const bob=drum(-12*Math.sin(angle),14+h+12*Math.cos(angle),0,9,28,steel);bob.rotation.x=pi/2;
   }else if(icon==="wheel"||icon==="block"){
     if(icon==="wheel"){drum(0,20,0,20,45,wood).rotation.x=pi/2;drum(0,20,0,6,49,steel).rotation.x=pi/2}
     else {base(105,65,ink);box(0,25,0,52,30,40,wood);drum(0,44,0,14,10,brass)}
   }else if(icon==="fork"){
     drum(0,19,0,4,36,steel);
     path([[-14,91,0],[-14,32,0],[0,25,0],[14,32,0],[14,91,0]],4,steel);
   }else if(["thermometer","burette","dropper","probe","syringe"].includes(icon)){
      base(56,39,ink);
      const d=icon==="syringe"?14:6;
      drum(0,55,0,d,90,glass,.54);
      const h=Math.max(3,Math.min(87,(icon==="burette"?1-v/50:icon==="thermometer"?v/100:.62)*85));
      drum(0,h/2+10,0,d*.61,h,icon==="thermometer"?red:"#498ace");
      repeat(12,i=>box(0,20+i*6,d,7,1,1,black));
      if(icon==="burette")horizontal(0,17,0,3,32,brass);
      if(icon==="dropper")oval(0,97,0,9,red,13,9);
   }else if(["vessel","liquid","tube","flask","tubes","bottle","cellPair"].includes(icon)){
     const number=icon==="tubes"?3:icon==="cellPair"?2:1;
     const r=number===3?10:icon==="tube"?13:number===2?17:26;
     const h=number===3||icon==="tube"?74:55;
     const fill=fluidColour(type,data,a.p).replace(/^hsl\((\S+) (\S+) (\S+)\)$/,"hsl($1,$2,$3)");
     repeat(number,i=>{
       const x=(i-(number-1)/2)*(r*2+9);
       const level=h*(type==="vessel"?Math.min(.95,v/100):.58);
       if(icon==="flask"){
         cone(x,33,0,10,32,63,glass,.38);cone(x,level/2,0,18,30,level,fill,.93);
         drum(x,72,0,10,21,glass,.55);drum(x,84,0,13,3,steel);
       }else{
         drum(x,h/2+1,0,r,h,glass,.36);
         drum(x,level/2+1,0,r-1.2,level,i===1?"#e7a546":fill,.92);
         drum(x,h+1,0,r+1.2,3,glass,.7);
         repeat(6,j=>box(x,9+j*8,r,8,1.4,1.4,ink));
         if(icon==="cellPair")box(x,40,0,9,72,6,i?copper:steel);
       }
     });
   }else if(["stand","elastic","needle"].includes(icon)){
      support(81);
      if(icon==="needle"){drum(0,85,0,2,26,brass);oval(0,99,0,4,red)}
      else{horizontal(10,78,0,3,61,steel);drum(0,78,0,7,10,ink);drum(32,77,0,7,5,brass)}
   }else if(icon==="grid"||icon==="chrom"||icon==="lamina"){
      box(0,2,0,91,4,71,white);
      repeat(10,i=>box(i*9-41,4.4,0,.65,.5,71,"#93acb7"));
      repeat(8,i=>box(0,4.4,i*9-32,91,.5,.65,"#93acb7"));
      if(icon==="chrom")[teal,red,brass].forEach((c,i)=>oval(i*19-19,5,17-i*18,5,c,1,8));
      if(icon==="lamina")drum(0,6,0,28,3,copper);
   }else if(icon==="bell"){drum(0,7,0,24,13,ink);oval(0,25,0,26,brass,19)}
   else if(icon==="venturi"){
     horizontal(0,18,0,14,96,glass);horizontal(0,18,0,10,100,teal);
     for(const x of [-33,0,33])drum(x,38,0,4,x?70:44,glass);
   }else if(icon==="vectors"){
     base(102,68);for(const sign of [-1,1])path([[0,14,23],[0,14,0],[sign*43,14,-19]],1,black);
     for(const x of [-43,43])drum(x,14,-19,8,10,brass);
   }else box(0,4,0,86,7,19,brass);
   for(const p of pins){
      const x=p.x-a.x,z=p.y-a.y,y=pinHeight;
      const on=p.id===pending,color=on?teal:p.name.includes("−")?dark:red;
      if(lit.includes(p.id))drum(x,y-5,z,12,4,teal);
      const lead=drum(x,y/2,z,6,y,brass);
      const socket=drum(x,y,z,8,8,color);
      const end=drum(x,y+5,z,4,3,steel);
      for(const obj of [lead,socket,end])obj.userData.pin=p.id;
   }
   part.userData.pinHeight=pinHeight+7;
   return part;
 }
 return {build,dispose};
}
