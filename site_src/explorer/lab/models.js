import {paintScreen} from "./screen.js";
import {buildTrainer} from "./trainer-3d.js";
import {finishes} from "./finishes.js";
import {intensity,wavelengthColor} from "./optics.js";
// Lab-scale models in bench units. Local +Y points up, +Z towards the user.
// The identity, electrical terminals and readings are shared with the 2D view.
import * as T from "./vendor/three.module.min.js";
import {gear,currentUnit} from "./equipment.js";
import {fluidColour} from "./chemistry.js";
import {brightness,bands,digit,placesFor,placeLabel,knobX} from "./controls.js";
import {fmt} from "./ui.js";

const steel="#a6b6c0",ink="#283846",dark="#142331",black="#101820",white="#faf8ef",brass="#e9b357",copper="#cb6941",wood="#bd743c",red="#e04538",teal="#088c88",glass="#a4e0ef";
const pi=Math.PI;
const V=(...p)=>new T.Vector3(...p);
const repeat=(n,fn)=>{for(let i=0;i<n;i++)fn(i)};
export function release(group){
 group.traverse(child=>{
   if(child.isInstancedMesh)child.dispose();
   if(child.geometry&&!child.isSprite&&!child.geometry.userData.reuse)child.geometry.dispose();
   const m=child.material;
   if(m&&!m.userData.reuse){m.map?.dispose();m.dispose()}
 });
 group.removeFromParent();
}
export function makeKit(tile){
 const detail=finishes(tile);
 const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(1,24,16),round=new T.CylinderGeometry(1,1,1,28);
 const common=[cube,ball,round],materials=new Map();
 for(const geo of common)geo.userData.reuse=true;
 function material(color,opacity=1){
   if(typeof color!=="string")return color;
   const key=color+opacity;
   if(!materials.has(key)){
     const metal=[steel,copper,brass].includes(color);
     const paint=new T.MeshStandardMaterial({color,metalness:metal?.76:.04,roughness:metal?.23:color===glass?.085:color===black?.3:.44,transparent:opacity<1,opacity,depthWrite:opacity===1});
     paint.userData.reuse=true;
     materials.set(key,paint);
   }
   return materials.get(key);
 }
 function dispose(){
   detail.dispose();common.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
 }
 function build(a,data,pins,focus,pending,lit,optics,trainer){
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
      plane.rotation.x=-pi/2;plane.castShadow=false;return plane;
   };
   function display(x,y,z,width,height,label,bg=black,fg="#7ef5d1"){
     return flat(x,y,z,width,height,ctx=>{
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
       repeat(101,i=>{
          const x=(i/100-.5)*b;
          ctx.fillRect(x,-7,.39,i%5?4:7);
          if(i%10===0)ctx.fillText(i,Math.min(46,Math.max(-46,x)),5);
       });
     });
   }
   const housing=(x,y,z,w,h,d,c,r=4)=>mesh(detail.casing(w,h,d,r),c,x,y,z);
   const grip=(x,y,z,r,h,c,teeth=24)=>mesh(detail.knurl(teeth),c,x,y,z,r,h,r);
   function screw(x,y,z){
     drum(x,y,z,2.25,1.35,steel);
     box(x,y+.75,z,3.7,.3,.55,black).rotation.y=(x+z)*.13;
   }
   const base=(b=103,d=60,c=wood)=>{
     housing(0,4.5,0,b,8.8,d,c===wood?detail.walnut:c,3);
   };
   const mounted=optics?.kind==="train" && optics.rail && !a.parked && Math.abs(a.y-optics.axis)<=8 && !(type==="screen"&&optics.returning);
   function carriage(x){
     housing(x,14,0,31,6,49,ink,3);
     for(const side of [-1,1]){
       horizontal(x,8,side*17,7.1,27,black);
       screw(x+side*10,17,-17);
     }
     box(x,15,27,7,3,15,brass);
     box(x,16.6,29,1,1,15,red);
     drum(x,19,0,9,6,steel);
     horizontal(x+10,19,0,2,13,brass);
     grip(x+17,19,0,4,5,black).rotation.z=pi/2;
   }
   const support=(height=60,x=0)=>{
     if(mounted){
       carriage(x);
       drum(x,(height+19)/2,0,3.3,Math.max(2,height-19),steel);
       return;
     }
     drum(x,2,0,24,4,black);
     cone(x,6,0,19,24,5,ink);
     drum(x,9,0,12,2,steel);
     drum(x,14,0,7,10,black);
     horizontal(x+9,14,0,2,12,brass);
     horizontal(x+15,14,0,4,4,brass);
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
   if(trainer)return buildTrainer(trainer,pending,{part,box,housing,flat,drum,grip,oval,screw,display});
   let pinHeight=14;
   if(focus){
     box(0,1,0,125,2,93,teal,.6);
     box(0,2,0,118,1,86,white,.52);
   }
   if(["A","V","G"].includes(icon)){
     pinHeight=27;
     housing(0,11,0,106,21,81,black,9);
     housing(0,22.5,0,104,6,79,ink,9);
     housing(0,25.2,0,93,3,62,steel,6);
     housing(0,26,0,90,3,59,black,5);
     flat(0,27.6,0,85,54,ctx=>{
       ctx.fillStyle="#fff9df";ctx.fillRect(-43,-28,86,56);
       ctx.translate(0,21);
       const max=icon==="G"?30:v;
       if(icon==="G"){
         const strip=ctx.createLinearGradient(-35,0,35,0);
         for(const [t,c] of [[0,"#869195"],[.35,"#f9ffff"],[.58,"#c2d0d2"],[1,"#899495"]])strip.addColorStop(t,c);
         ctx.strokeStyle=strip;ctx.lineWidth=6;
         ctx.beginPath();ctx.arc(0,0,41,-pi/2-.84,-pi/2+.84);ctx.stroke();
         ctx.fillStyle=teal;ctx.fillRect(-.7,-47,1.4,10);
         ctx.font="bold 7px sans-serif";ctx.fillStyle=ink;ctx.fillText("−",-28,-9);ctx.fillText("+",28,-9);
       }
       ctx.strokeStyle="#a18d65";ctx.lineWidth=.48;
       ctx.beginPath();ctx.arc(0,0,38,-pi/2-.84,-pi/2+.84);ctx.stroke();
       ctx.beginPath();ctx.arc(0,0,45,-pi/2-.84,-pi/2+.84);ctx.stroke();
       ctx.lineWidth=.7;
       ctx.font="bold 5px sans-serif";ctx.textAlign="center";ctx.fillStyle=ink;
       const n=icon==="G"?120:50;
       if(icon==="G")ctx.lineWidth=.39;
       repeat(n+1,i=>{
         const angle=(2*i/n-1)*.834;
         ctx.save();ctx.rotate(angle);
         ctx.strokeStyle=i>n-4||icon==="G"&&i<4?red:ink;
         ctx.beginPath();ctx.moveTo(0,-46);ctx.lineTo(0,icon==="G"?(i%2?-44:i%10?-42:-39):i%5?-43:i%10?-41:-39);ctx.stroke();
         ctx.restore();
         if(i%(icon==="G"?20:10)===0)ctx.fillText(fmt(icon==="G"?i/2-30:max*i/n),34*Math.sin(angle),2-34*Math.cos(angle),11);
       });
       ctx.font="bold 11px system-ui";ctx.fillText(icon==="A"?currentUnit(a.type):icon,0,-13);
       ctx.font="bold 3.2px sans-serif";ctx.fillText("CLASS  1.5     ⊥",0,-7);
     });
     const needle=new T.Group();
     part.add(needle);part.userData.needle=needle;
     needle.position.set(0,29.4,21);
     const blade=box(0,0,-20,1.15,.6,48,"#ad281a");
     needle.add(blade);blade.castShadow=false;
     const balance=box(0,0,2,2.3,1.2,6,brass);
     needle.add(balance);balance.castShadow=false;
     drum(0,29.5,21,4.2,3.2,ink);
     screw(0,31,21);
     box(0,32.2,0,87,.65,55,glass,.085).castShadow=false;
     display(0,25.75,35,43,6,icon==="G"?a.p[1]+" µA / div":"0 – "+v+" "+(icon==="A"?currentUnit(a.type):"V"),ink,white);
     repeat(4,i=>screw(i%2?46:-46,26,i<2?-33:33));
   }else if(["dc","ac"].includes(type)||icon==="M"){
     pinHeight=34;
     housing(0,16,0,108,31,77,icon==="M"?"#e69825":ink,7);
     housing(0,31,0,101,4,70,dark,5);
     for(const side of [-1,1]){
       screw(side*46,33,-30);
       repeat(7,i=>box(side*54,18,-21+i*6,.7,15,2.8,black));
     }
     housing(0,33,-14,86,3,26,steel);
     display(0,34.6,-14,82,23,icon==="M"?data.OL?"OL":fmt(value):a.off?"OFF":v.toFixed(1)+" V");
     const k=icon==="M"?"cycle":"knob";
     tag(drum(25,38,14,14,10,steel),k);
     tag(grip(25,42,14,12,9,black,30),k);
     tag(drum(25,46.4,14,10,1,ink),k);
     if(icon!=="M"){
       flat(25,33.1,14,36,36,ctx=>{
         ctx.fillStyle=white;
         repeat(31,i=>{
           ctx.save();ctx.rotate((i*9-135)*pi/180);
           ctx.fillRect(-.35,-17,.7,i%5===0?3:1.5);ctx.restore();
         });
       });
     }
     const angle=icon==="M"?.66*v-1.8:(v*9-135)*pi/180;
     tag(box(25+6*Math.sin(angle),47.2,14-6*Math.cos(angle),2,1,10,white),k).rotation.y=-angle;
     if(icon!=="M"){
       tag(box(-34,35,14,19,5,22,black),"power");
       tag(box(-34,38,14,16,6,19,red),"power").rotation.x=a.off?.13:-.13;
       tag(display(-34,42.5,14,10,10,a.off?"O":"I",red,white),"power");
       drum(-16,35,15,3,6,a.off?"#42535d":"#63ffc0");
       display(-3,33.4,14,16,10,type.toUpperCase(),dark,white);
     }else tag(display(-20,33.4,14,46,14,def.settings[0][5][v],dark,white),"cycle");
   }else if(icon==="key"){
     base();
     for(const x of [-30,30]){drum(x,15,0,9,13,brass);drum(x,22,0,4,4,steel)}
     // Keep the handle's original position clickable when the arm is raised.
     // The ends and outer rim of the base still work as drag handles.
     const hitZone=tag(box(3,30,0,72,40,21,ink,0),"toggle");
     hitZone.visible=false;
     const angle=v?.52:0;
     tag(box(-30+30*Math.cos(angle),22+30*Math.sin(angle),0,60,5,11,brass),"toggle").rotation.z=angle;
     const x=-30+60*Math.cos(angle);
     tag(drum(x,28+60*Math.sin(angle),0,7,10,black),"toggle");
     tag(grip(x,34+60*Math.sin(angle),0,10,7,black),"toggle");
     tag(drum(x,38+60*Math.sin(angle),0,8.8,1.8,ink),"toggle");
     for(const side of [-1,1]){
       box(side*37,10,9,7,2,26,brass).rotation.y=side*.65;
       screw(side*43,9.5,-18);
     }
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
         const x=-40+.8*v;
         tag(box(x,45,0,6,10,7,brass),"slide");
         tag(box(x,55,0,14,16,23,black),"slide");
         tag(grip(x,63,0,8,6,black),"slide");
         tag(drum(x,66,0,4,1,brass),"slide");
         for(const s of [-1,1]){
           drum(s*45,43,0,3.6,18,steel);
           screw(s*43,10,20);
         }
         display(0,9.3,22,46,9,"0 – 100 Ω",black,white);
       }
     }
   }else if(type==="bench"&&optics?.kind==="train"){
     const origin=400-a.x;
     for(const sign of [-1,1]){
       horizontal(origin,7,sign*17,4.8,735,steel);
       for(const side of [-1,1]){
         const x=origin+side*353;
         housing(x,6,0,28,11,75,ink);
         drum(x,3,sign*31,7,6,black);screw(x,12,sign*30);
       }
     }
     box(origin,6,39,740,7,24,ink);
     box(origin,10,39,736,3,23,steel);
     // A long rail scale needs more pixels per centimetre than a meter dial.
     for(let segment=0;segment<6;segment++){
       flat(origin-300+segment*120,11.7,39,120,22,ctx=>{
          ctx.fillStyle=white;ctx.fillRect(-60,-11,120,22);
          ctx.fillStyle=ink;ctx.font="bold 7px sans-serif";ctx.textAlign="center";
          for(let j=0;j<20;j++){
             const n=7+segment*20+j,x=j*6-58;
             ctx.fillRect(x,-11,.65,n%5?5:9);
             if(n%10===0)ctx.fillText(n,x,7);
          }
       });
     }
     for(const x of [-343,343])drum(origin+x,8,39,4,16,brass);
   }else if(icon==="scale"||icon==="wire"){
     if(type==="bridge"){
        base(176,85);
        for(const sign of [-1,1]){
          // Independent copper end straps and the centre strip leave two gaps.
          box(sign*66,10,-25,32,2,12,copper);
          box(sign*77,10,-5,10,2,50,copper);
          box(sign*63,10,19,38,2,10,copper);
          for(const x of [26,60,77]){
             drum(sign*x,13,-25,4.8,6,brass);
             screw(sign*x,16,-25);
          }
          display(sign*42,9.6,-25,13,8,sign<0?"X":"R",black,white);
        }
        box(0,10,-25,63,2,12,copper);
        display(0,11.2,-25,29,8,"G",copper,black);
        display(0,9.3,-36,70,7,"METRE BRIDGE",ink,white);
        for(const x of [-74,74])screw(x,10,33);
     }else base(116,def.ports.length?59:28);
     ticks(9.2,def.ports.length?-7:0);
     if(icon==="wire"||def.ports.length){
        horizontal(0,15,8,1.3,100,copper);
        for(const x of [-50,50])drum(x,13,8,4,10,brass);
     }
     if(type==="scale"){
        const x=-48+v/(v>100?200:100)*96;
        tag(box(x,14,0,5,4,22,red),"slide");
        tag(drum(x,17,0,5,5,brass),"slide");
     }
     if(type==="sono")tag(box(-37+(v-5)/145*80,14,0,6,16,32,brass),"slide");
     if(["bridge","pot"].includes(type)){
        const pos=v-50;
        for(const sign of [-1,1]){
          box(sign*50,9.6,17,7,1.6,21,brass);
          screw(sign*50,18,8);
        }
        tag(box(pos,18,-1,3.5,4,21,steel),"slide");
        tag(cone(pos,18,8,2.4,.65,5,brass),"slide");
        tag(grip(pos,27,-4,6,17,ink),"slide");
        tag(drum(pos,36,-4,5.8,2,brass),"slide");
        tag(drum(pos,37,-4,3.6,2,black),"slide");
        tag(box(pos,20.2,-3,.8,.45,17,red),"slide");
        tag(box(0,10,-7,100,4,16,ink,0),"slide").visible=false;
        if(type!=="bridge")display(0,9.2,-21,55,7,"POTENTIOMETER",ink,white);
        else{
          tag(drum(pos,38,-4,3,1,red),"slide");
          for(const sign of [-1,1])display(sign*28,9.4,30,24,7,sign<0?"L":"R",ink,white);
        }
     }
   }else if(icon==="bulb"||icon==="led"){
     const b=brightness(a,data);
     const led=icon==="led";
     base(99,52,ink);drum(0,18,0,led?12:16,17,brass);
     repeat(4,i=>drum(0,11+4*i,0,led?13:17,1.8,dark));
     const color=led?"#fd2c14":"#ffcd49";
     if(led)drum(0,32,0,17,14,red,.75);
     const bulb=new T.MeshStandardMaterial({color:led?red:"#b7d4dd",emissive:color,emissiveIntensity:b*1.1,
       transparent:true,opacity:.26+b*.44,roughness:.22,depthWrite:false});
     const globe=oval(0,45,0,led?17:24,bulb,led?16:25);
     globe.castShadow=false;
     oval(-11,56,-8,3,"#fffefa",4,2,.83).castShadow=false;
     path([[-9,23,0],[-9,44,0],[-4,40,0],[0,45,0],[4,40,0],[9,44,0],[9,23,0]],1.2,b?"#fff5aa":copper);
     if(b){
       // A soft additive pool of light on the table and a camera-facing halo.
       // No extra shadow maps are needed for groups of lamps.
       const spot=(ctx,r)=>{
          const gradient=ctx.createRadialGradient(0,0,0,0,0,r);
          gradient.addColorStop(0,led?"#ff5334":"#ffe28e");
          gradient.addColorStop(1,led?"#ff533400":"#ffac1d00");
          ctx.fillStyle=gradient;ctx.fillRect(-r,-r,2*r,2*r);
       };
       const pool=flat(0,1.55,0,160,160,ctx=>spot(ctx,80));
       pool.material.opacity=b*.67;pool.material.depthWrite=false;
       pool.raycast=()=>{};
       const halo=new T.Sprite(new T.SpriteMaterial({map:pool.material.map,opacity:b*.45,blending:T.AdditiveBlending,depthWrite:false}));
       halo.scale.set(110,110,1);halo.position.set(0,49,0);halo.raycast=()=>{};
       part.add(halo);
     }
   }else if(icon==="box"||type==="shunt"){
     const shunt=type==="shunt";
     base(112,65);
     pinHeight=33;
     housing(0,20,0,110,23,62,detail.walnut);
     housing(0,32,0,103,4,58,ink);
     for(const x of [-46,46])screw(x,34,-23);
     display(0,34.5,-19,77,13,(shunt?"S  ":"R  ")+(+v.toFixed(3))+" Ω",black,shunt?"#ffe8ad":"#7ef5d1");
     display(0,35,26,62,6,shunt?"SHUNT  ·  Ω":"RESISTANCE  ·  Ω",ink,white);
     placesFor(type).forEach((place,i)=>{
       const x=knobX(type,i),k="decade-"+place,d=digit(v,place),angle=(d*30-135)*pi/180;
       tag(drum(x,37,2,shunt?7.8:9,6,steel),k);
       tag(grip(x,43,2,shunt?6.9:8,8,black,18),k);
       tag(box(x+6*Math.sin(angle),47.5,2-6*Math.cos(angle),1.2,1,3,white),k).rotation.y=-angle;
       tag(display(x,47.6,2,8,8,d,black,white),k);
       tag(display(x,34.5,18,15,7,placeLabel(place),ink,white),k);
     });
   }else if(["resistor","diode","cap","ldr"].includes(icon)){
     base(100,48);
     horizontal(0,20,0,1.6,100,steel);
     if(icon==="ldr"){
       drum(0,23,0,20,12,copper);drum(0,30,0,19,2,"#f4d488");
       path([[-10,32,-7],[-5,32,7],[0,32,-7],[5,32,7],[10,32,-7]],1.5,ink);
     }else{
        const r=icon==="cap"?16:9;
        horizontal(0,21,0,r,56,icon==="diode"?ink:icon==="cap"?"#236da4":"#ecc486");
        if(type==="r")bands(v).forEach((color,i)=>horizontal([-19,-10,-1,16][i],21,0,r+.4,4,color));
        else if(type==="fuse"){
          for(const x of [-24,24])horizontal(x,21,0,r+.4,10,steel);
          display(0,30.1,0,34,11,fmt(v)+" A",ink,white);
        }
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
      if(mounted)carriage(0);
      else drum(0,5,0,21,9,ink);
      drum(0,35,0,4,35,brass);
      drum(0,53,0,14,8,ink);
      const height=6*v;
      drum(0,55+height/2,0,9,Math.max(6,height-4),"#ffe3ad");
      drum(0,53+height,0,1,9,black);
      oval(0,58+height,0,6,new T.MeshBasicMaterial({color:"#ff9128"}),10,6);
      oval(0,56+height,4,4,new T.MeshBasicMaterial({color:"#ffdf89"}),7,4);
      const light=new T.PointLight(0xffaf42,5200,145,2);
      light.position.set(0,58+height,0);part.add(light);
      const halo=flat(0,58+height,0,79,79,g=>{
        const grad=g.createRadialGradient(0,0,0,0,0,39);
        grad.addColorStop(0,"#fff1c8cd");grad.addColorStop(.4,"#ffb22152");grad.addColorStop(1,"#ff6f1200");
        g.fillStyle=grad;g.fillRect(-40,-40,80,80);
      });
      halo.rotation.x=0;halo.material.depthWrite=false;halo.material.blending=T.AdditiveBlending;
   }else if(type==="needle"){
      support(34);drum(0,35,0,7,14,ink);drum(0,47,0,1.5,22,steel);oval(0,58,0,4.6,red);
   }else if(["convex","concave","cm","vm","plane"].includes(icon)){
      support(24);
      const lens=["convex","concave"].includes(icon);
      if(lens){
        const points=[];
        repeat(19,i=>{
          const r=i*35/18;
          const y=icon==="convex"?9-6*(r/35)**2:2.2+6*(r/35)**2;
          points.push(new T.Vector2(r,y));
        });
        points.push(...[...points].reverse().map(p=>new T.Vector2(p.x,-p.y)));
        const crystal=new T.MeshPhysicalMaterial({color:"#96d9e6",transparent:true,opacity:.37,depthWrite:false,roughness:.08,clearcoat:1,clearcoatRoughness:.035,side:T.DoubleSide});
        const lensBody=mesh(new T.LatheGeometry(points,64),crystal,0,58,0);
        lensBody.rotation.z=pi/2;lensBody.castShadow=false;
      }else{
        const surface=new T.PlaneGeometry(72,72,28,28);
        const pos=surface.getAttribute("position");
        for(let i=0;i<pos.count;i++){
           const z=(pos.getX(i)**2+pos.getY(i)**2)/Math.max(145,24*v);
           pos.setZ(i,icon==="plane"?0:icon==="cm"?z:-z);
        }
        surface.computeVertexNormals();
        const mat=new T.MeshStandardMaterial({color:"#bfd5e1",side:T.DoubleSide,roughness:.13,metalness:.45});
        mesh(surface,mat,0,58,0).rotation.y=-pi/2;
      }
      if(lens){
        const rim=icon==="convex"?3:8;
        for(const side of [-1,1]){
          mesh(new T.TorusGeometry(35,1.6,8,64),black,side*rim,58,0).rotation.y=pi/2;
          mesh(new T.TorusGeometry(35,.65,8,64),brass,side*(rim+1.4),58,0).rotation.y=pi/2;
        }
        const collar=mesh(new T.CylinderGeometry(36.4,36.4,2*rim,64,1,true),ink,0,58,0);
        collar.rotation.z=pi/2;
      }else{
        for(const sign of [-1,1]){
           box(0,58+sign*36,0,4,2,74,ink);box(0,58,sign*36,4,72,2,ink);
        }
      }
   }else if(type==="board"){
     box(0,4,0,116,8,78,wood);box(0,8.4,0,107,1,70,white);
     for(const x of [-44,44])for(const z of [-28,28])drum(x,11,z,3,5,brass);
     box(0,10,-34,27,4,6,ink);
   }else if(icon==="screen"||icon==="slit"){
     support(43);
     if(icon==="slit"){
       const gap=1.5+v*9;
       for(const sign of [-1,1])box(0,58,sign*(16+gap*.25),6,67,32-gap*.5,ink);
       for(const y of [22,94])box(0,y,0,8,6,69,steel);
       tag(drum(0,101,0,9,9,ink),"knob");
     }else{
       box(0,58,0,6,99,83,ink);
       const face=flat(0,58,0,75,91,ctx=>{
         ctx.fillStyle=white;ctx.fillRect(-38,-46,76,92);
         if(optics?.kind==="diffraction"){
           ctx.fillStyle="#06101c";ctx.fillRect(-38,-46,76,92);
           ctx.fillStyle=optics.color;
           for(let i=-150;i<=150;i++){
             ctx.globalAlpha=intensity(i/16,optics.width)**.56;
             ctx.fillRect(i/4,-42,.32,84);
           }
         }else if(optics?.kind==="train")paintScreen(ctx,optics,75,91);
       });
       face.rotation.set(0,-pi/2,0);face.position.x=-3.35;
       const other=face.clone();other.position.x=3.35;part.add(other);
     }
   }else if(icon==="prism"||icon==="slab"){
     base(114,93,ink);
     if(optics?.primary===a&&optics.polygon){
       const pts=optics.polygon.map(p=>new T.Vector2(p.x-a.x,a.y-p.y));
       const shape=new T.Shape(pts);
       const prism=new T.ExtrudeGeometry(shape,{depth:64,bevelEnabled:false});
       const mat=new T.MeshStandardMaterial({color:glass,transparent:true,opacity:.40,roughness:.16,side:T.DoubleSide,depthWrite:false});
       const element=mesh(prism,mat,0,11,0);element.rotation.x=-pi/2;element.castShadow=false;
       const outline=new T.LineSegments(new T.EdgesGeometry(prism),new T.LineBasicMaterial({color:"#5c899e"}));
       element.add(outline);
     }else if(icon==="prism")mesh(new T.CylinderGeometry(42,42,57,3),glass,0,38,0,1,1,1,.65);
     else box(0,28,0,73,38,59,glass,.68);
   }else if(icon==="power"||icon==="laser"){
     const height=icon==="laser"?58:45;
     support(height);
     if(icon==="laser"){
        horizontal(0,height,0,15,82,dark);horizontal(42,height,0,7,7,wavelengthColor(v));
        display(0,height+15.3,0,37,13,fmt(v)+" nm","#ffdc67",ink);
     }else{
        box(0,height,0,78,32,44,ink);box(42,height,0,8,18,24,brass);
        repeat(6,i=>box(-20+i*7,height+16.5,-7,3,1,17,black));
        display(-4,height+16.5,9,48,11,"RAY BOX",dark,white);
     }
   }else if(icon==="scope"){
     base(92,58,ink);
     drum(-34,49,0,3,89,steel);horizontal(-5,64,0,4,66,steel);
     const y=79-1.9*v;
     drum(14,y,0,11,56,ink);drum(14,y+31,0,9,9,brass);drum(14,y-33,0,8,14,steel);
     tag(drum(-15,67,6,9,15,brass),"knob").rotation.x=pi/2;
     ticks(9.3,14,78);
   }else if(icon==="pro"){
     const section=new T.CylinderGeometry(52,52,4,72,1,false,pi/2,pi);
     mesh(section,white,0,3,21);
     flat(0,5.2,-5,106,54,ctx=>{
       ctx.translate(0,26);
       ctx.fillStyle=ink;ctx.font="bold 5px sans-serif";ctx.textAlign="center";
       repeat(37,i=>{
          ctx.save();ctx.rotate((i-18)*pi/36);
          ctx.fillRect(-.45,-52,.85,i%2?4:7);
          if(i%6===0)ctx.fillText(180-i*5,0,-36);
          ctx.restore();
       });
       ctx.rotate((90-v)*pi/180);ctx.fillStyle=red;ctx.fillRect(-.95,-48,1.9,48);
     });
     drum(0,6,21,4,4,brass);
   }else if(icon==="compass"||icon==="watch"){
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
   }else if(type==="vernier"){
     box(0,9,0,109,6,18,steel);
     ticks(12.3,0,97);
     const x=-39+v*67/150;
     for(const pos of [-45,x]){
        const jaw=box(pos,10,0,7,9,62,ink);
        if(pos===x)tag(jaw,"slide");
     }
     tag(box(x+6,15,1,17,5,24,steel),"slide");
     tag(drum(x+7,19,0,5,6,brass),"slide");
   }else if(icon==="gauge"){
     path([[-43,9,-12],[-43,9,13],[-29,9,24],[-9,9,24],[4,9,12],[4,9,-12]],6,ink,true);
     horizontal(-39,9,-11,5,12,steel);
     const gap=type==="gauge"?v*6:12;
     horizontal(4+gap/2,9,-11,4,74-gap,steel);
     const head=type==="gauge"?22+4*v:30;
     const thimble=horizontal(head,9,-11,10,25,brass);
     if(type==="gauge"){
       tag(thimble,"knob");
       tag(horizontal(head+15,9,-11,6,10,ink),"knob");
       tag(display(head,19.4,-11,22,11,v.toFixed(2),ink,white),"knob");
     }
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
   }else if(type==="weigh"){
     base(93,62,ink);
     drum(0,16,-10,24,12,steel);
     display(0,10,20,42,13,(data["Display (g)"]??v).toFixed(2)+" g");
     drum(34,12,20,5,5,red);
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
   }else if(type==="spher"){
     repeat(3,i=>{
       const a=2*pi*i/3;
       drum(Math.sin(a)*29,13,Math.cos(a)*29,2,26,steel);
     });
     drum(0,26,0,34,4,brass);drum(0,35,0,4,62,steel);
     drum(0,59,0,23,9,ink);
     repeat(40,i=>{
       const a=i*pi/20;
       box(Math.sin(a)*20,64,Math.cos(a)*20,.7,1,4,white).rotation.y=a;
     });
     drum(0,70,0,7,15,brass);
   }else if(type==="jockey"){
      const axis=40*pi/180;
      const shaft=(z,r,h,c,ridged=false)=>{
        const shape=ridged?grip:drum;
        const piece=shape(-Math.sin(axis)*z,10,Math.cos(axis)*z,r,h,c);
        piece.rotation.order="YXZ";piece.rotation.y=-axis;piece.rotation.x=pi/2;
      };
      shaft(24,1.6,26,steel);shaft(4,6,19,brass);
      shaft(-20,9.8,31,black,true);shaft(-6,10,3,ink);
   }else if(type==="pins"){
      repeat(4,i=>{
        const x=i*12-20;
        box(x,3,0,2,2,74,steel);
        oval(x,4,-35,4,i%2?red:teal);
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
      const lead=drum(x,y/2,z,5.7,y,brass);
      const ring=drum(x,y+1,z,8.5,2,steel);
      const socket=grip(x,y+5,z,7.7,7,color,18);
      const end=drum(x,y+9,z,4.4,2,brass);
      const bore=drum(x,y+10,z,3,1,black);
      for(const obj of [lead,ring,socket,end,bore])obj.userData.pin=p.id;
   }
   part.userData.pinHeight=pinHeight+11;
   return part;
 }
 return {build,dispose,trainer:(state,pending)=>build(state.parts[0],{},[],false,pending,[],null,state)};
}
