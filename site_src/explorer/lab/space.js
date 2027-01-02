import {physicalLead} from "./trainer-sockets.js";
import {patchRoute} from "./trainer-3d.js";
import {reflections} from "./finishes.js";
import {addRoom} from "./room.js";
import {isButton,startTurn} from "./controls.js";
import * as T from "./vendor/three.module.min.js";
import {makeKit,release} from "./models.js";
import {action} from "./ui.js";
import {nameOf,gear} from "./equipment.js";
import {measured} from "./instruments.js";

const V=(...args)=>new T.Vector3(...args);
const clamp=(v,min,max)=>Math.max(min,Math.min(v,max));
const reduced=matchMedia("(prefers-reduced-motion: reduce)");

// Coordinates on the simulation stay in a horizontal x-z plane. All edits
// are sent back through the same commands as the SVG workbench.
export function createSpace(host,tile,api){
 const canvas=document.createElement("canvas");
 const gl=canvas.getContext("webgl2",{alpha:false,antialias:true});
 if(!gl)throw new Error("WebGL 2 unavailable");
 const renderer=new T.WebGLRenderer({canvas,context:gl,antialias:true});
 renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.65));
 renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.type=T.PCFSoftShadowMap;
 canvas.setAttribute("aria-label","3D workbench. Drag the surface to orbit.");
 const labels=document.createElement("div");labels.className="spaceLabels";
 host.replaceChildren(canvas,labels);
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,5,4500);
 scene.environment=reflections();scene.environmentIntensity=.64;
 const kit=makeKit(tile),models=new Map(),pins=new Map(),links=new T.Group();
 const sky=new T.HemisphereLight(0xfffbf4,0xb0a79f,1.35);
 const sun=new T.DirectionalLight(0xfff7e8,1.95);sun.position.set(-370,850,-410);
 sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
 Object.assign(sun.shadow.camera,{left:-600,right:600,top:590,bottom:-530,near:80,far:1900});
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00035;sun.shadow.normalBias=.9;
 const warm=new T.DirectionalLight(0xdceaff,.7);warm.position.set(200,40,420);
 scene.background=new T.Color("#adc7ce");
 scene.add(sky,sun,warm,links);
 const tex=new T.CanvasTexture(tile);
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
 const surface=new T.Mesh(new T.BoxGeometry(866,26,666),new T.MeshStandardMaterial({color:"#eeeeee",map:tex,roughness:.83}));
 surface.position.y=-13;surface.receiveShadow=true;scene.add(surface);
 const skirt=new T.Mesh(new T.BoxGeometry(848,48,649),new T.MeshStandardMaterial({color:"#663a1f"}));
 skirt.position.y=-46;scene.add(skirt);
 addRoom(scene);
 let theta=-.16,tilt=.56,scale=1,center=V(0,15,0),opticalAngle=false;
 let priorMode,board,boardKey;
 let changing=true,active=true,animations=[],frame=0,last=-100;
 let drag=null,previousLinks,wood=true;
 const ray=new T.Raycaster(),ground=new T.Plane(V(0,1,0),0);
 function project(pos,el){
    const point=pos.clone().project(camera);
    el.style.left=((point.x+1)*50)+"%";el.style.top=((1-point.y)*50)+"%";
    el.hidden=Math.abs(point.x)>1||Math.abs(point.y)>1||Math.abs(point.z)>1;
    el.style.zIndex=String(1+Math.floor((1-point.z)*100));
 }
 function placeLabels(){
    for(const {group,label} of models.values()){
       const off=V(Math.sin(theta)*51,3,Math.cos(theta)*51);
       project(group.position.clone().add(off),label);
    }
    for(const {point,el} of pins.values())project(point,el);
 }
 function aim(){
   const ratio=camera.aspect;
   const spanX=800*Math.abs(Math.cos(theta))+560*Math.abs(Math.sin(theta));
   const spanZ=560*Math.abs(Math.cos(theta))+800*Math.abs(Math.sin(theta));
   const spanY=spanZ*Math.cos(tilt)+100*Math.sin(tilt);
   const distance=Math.max(750,Math.max(spanX/ratio,spanY)*.5/Math.tan(camera.fov*Math.PI/360)+spanZ*Math.sin(tilt)*.21);
   camera.position.copy(V(Math.sin(theta)*Math.sin(tilt),Math.cos(tilt),Math.cos(theta)*Math.sin(tilt))).multiplyScalar(distance).add(center);
   camera.zoom=scale;camera.far=Math.max(4500,distance+1000);camera.lookAt(center);
   camera.updateProjectionMatrix();camera.updateMatrixWorld();
   placeLabels();invalidate();
 }
 function resize(){
    const w=host.clientWidth,h=host.clientHeight;
    if(!w||!h)return;
    renderer.setSize(w,h,false);camera.aspect=w/h;aim();
 }
 const observer=new ResizeObserver(resize);observer.observe(host);
 function invalidate(){
    changing=true;if(!frame&&active)frame=requestAnimationFrame(paint);
 }
 function paint(now){
   frame=0;
   if(!active)return;
   if(changing||now-last>=40){
     if(!reduced.matches)animations.forEach(fn=>fn(now/1000));
     api.paintLens(renderer,camera,scene);renderer.render(scene,camera);changing=false;last=now;
   }
   if(animations.length&&!reduced.matches)frame=requestAnimationFrame(paint);
 }
 function reset(){
   theta=board?-.09:opticalAngle?-.47:-.16;tilt=board?.46:opticalAngle?.93:.56;
   center.set(0,board?56:opticalAngle?40:15,0);scale=1;aim();
 }
 const harness=new Map();
 function lead(u,v,i,flow,moving,ac,points,patch,wrong){
   if(!pins.has(u)||!pins.has(v))return;
   const a=pins.get(u),b=pins.get(v),p=a.point,q=b.point;
   // The sleeves lift each end off the board. Long leads sag until the
   // rubber jacket is supported by the tabletop.
   const span=p.distanceTo(q);
   function drape(nodes){
     return new T.CatmullRomCurve3(nodes.map(({x,y},j)=>{
        const t=j/(nodes.length-1);
        if(patch)return V(x-400,82+patch.arch*Math.sin(Math.PI*t)**.65,y-300);
        const h=p.y*(1-t)+q.y*t+12*Math.sin(Math.PI*t)-Math.min(48,span*.135)*Math.sin(Math.PI*t)**2;
        return V(x-400,Math.max(3.4,h),y-300);
     }));
   }
   let curve=drape(points);
   const negative=patch?patch.negative:a.negative&&b.negative;
   const color=wrong?"#fdb419":negative?"#202734":"#da3327";
   const wire=new T.Mesh(new T.TubeGeometry(curve,patch?80:36,patch?4.2:3.2,9),new T.MeshStandardMaterial({color,roughness:.42}));
   wire.userData.wire=i;wire.castShadow=true;links.add(wire);
   const sleeves=[p,q].map(end=>{
     const profile=[[4,0],[5.3,2],[5.3,7],[4.6,8],[5,9],[4.6,10],[4.9,11],[4.4,12],[3.45,16]];
     const sleeve=new T.Mesh(new T.LatheGeometry(profile.map(pair=>new T.Vector2(...pair)),16),
       new T.MeshStandardMaterial({color:negative?"#172332":"#af281d",roughness:.37}));
     sleeve.castShadow=true;sleeve.userData.wire=i;sleeve.position.copy(end);
     links.add(sleeve);return sleeve;
   });
   function boots(){
     sleeves.forEach((sleeve,i)=>{
       const tangent=curve.getTangent(i).multiplyScalar(i?-1:1);
       sleeve.quaternion.setFromUnitVectors(V(0,1,0),tangent);
     });
   }
   boots();
   harness.set(i,nodes=>{
     curve=drape(nodes);
     // Keep GPU buffers and the picking mesh stable while the wire flexes.
     const next=new T.TubeGeometry(curve,patch?80:36,patch?4.2:3.2,9);
     for(const name of ["position","normal"]){
        const target=wire.geometry.getAttribute(name);
        target.array.set(next.getAttribute(name).array);
        target.needsUpdate=true;
     }
     wire.geometry.computeBoundingSphere();
     next.dispose();
     boots();
   });
   if(!moving||Math.abs(flow)<1e-7||reduced.matches)return;
   const count=Math.max(2,Math.round(curve.getLength()/39));
   const dots=new T.InstancedMesh(new T.SphereGeometry(patch?5:3.9,7,6),new T.MeshBasicMaterial({color:"#fff4b7"}),count);
   dots.frustumCulled=false;dots.userData.wire=i;links.add(dots);
   const matrix=new T.Matrix4();
   animations.push(time=>{
      const t=ac?Math.sin(time*4)*.15:time*Math.sign(flow)*.21;
      for(let k=0;k<count;k++){
         const point=curve.getPointAt(T.MathUtils.euclideanModulo(t+k/count,1));
         dots.setMatrixAt(k,matrix.makeTranslation(point.x,point.y,point.z));
      }
      dots.instanceMatrix.needsUpdate=true;
   });
 }
 function rays(lines,o){
   const axis=o?.axis;
   const point=(x,y)=>axis?V(x-400,58+axis-y,axis-300):V(x-400,45,y-300);
   for(const l of lines){
      const from=point(l.x,l.y),to=point(l.X,l.Y);
      if(from.distanceTo(to)<1e-5)continue;
      if(l.virtual||l.back){
         const geometry=new T.BufferGeometry().setFromPoints([from,to]);
         const material=new T.LineDashedMaterial({color:l.color,dashSize:8,gapSize:5,depthTest:!l.back});
         const dash=new T.Line(geometry,material);dash.computeLineDistances();dash.renderOrder=l.back?3:0;links.add(dash);
      }else{
         const beam=new T.LineCurve3(from,to);
         const tube=new T.Mesh(new T.TubeGeometry(beam,1,1.18,7),new T.MeshBasicMaterial({color:l.color}));
         links.add(tube);
      }
      if(!l.virtual&&from.distanceTo(to)>65){
        const head=new T.Mesh(new T.ConeGeometry(4,12,10),new T.MeshBasicMaterial({color:l.color}));
        head.quaternion.setFromUnitVectors(V(0,1,0),to.clone().sub(from).normalize());
        head.position.copy(from).lerp(to,l.back?.42:.35);links.add(head);
      }
   }
   if(lines.length&&o?.p){
     for(const [p,angle] of [[o.p,o.i],[o.q,o.normal]]){
       const dir=V(Math.cos(angle)*75,0,Math.sin(angle)*75);
       const centre=point(p.x,p.y);
       const vertices=new T.BufferGeometry().setFromPoints([centre.clone().sub(dir),centre.clone().add(dir)]);
       const normal=new T.Line(vertices,new T.LineDashedMaterial({color:"#38556a",dashSize:4,gapSize:3}));
       normal.computeLineDistances();links.add(normal);
     }
   }
 }
 let linkAnimations=[];
 function clearBoard(){
   if(board)release(board.part);
   board=null;boardKey=null;previousLinks=null;
   for(const child of [...links.children])release(child);
   for(const p of pins.values())p.el.remove();
   pins.clear();harness.clear();animations=[];linkAnimations=[];
 }
 function trainerView(state,result,pending,current,plan){
   const key=JSON.stringify([state.trainer.reverse,state.trainer.sparePlus,state.trainer.spareMinus,state.trainer.outlets,
      state.parts[0].off,state.parts[2].type,state.parts[5].p[0],state.wires,pending]);
   if(boardKey!==key){
     clearBoard();
     for(const {label,group} of models.values()){label.remove();release(group)}
     models.clear();
     boardKey=key;board=kit.trainer(state,pending);
     scene.add(board.part);
     for(const {id,label,point} of board.targets){
       const socket=!!board.ports[id];
       const el=action(labels,"",()=>api.trainer.push(id),"trainerPort");
       el.title=label;el.setAttribute("aria-label",label);
       if(socket)el.dataset.port=id;
       else {
         el.dataset.pn=id;
       }
       if(id.startsWith("dial")){
         el.onkeydown=e=>{api.trainer.keydown(e);el.focus()};
         el.onpointerdown=e=>{
           e.preventDefault();
           // A projected button may be removed during the first update.
           // Keep pointer capture on the canvas for the full dial gesture.
           cast(e);startControl(e,id);
         };
       }
       pins.set(id,{el,point});
     }
     renderer.shadowMap.needsUpdate=true;
   }
   board.turn(state.trainer);
   const flowing=current&&!result.warnings.some(w=>w.includes("Short circuit"));
   const status=JSON.stringify([flowing,result.flow.map(v=>Math.abs(v)<1e-7?0:Math.sign(v))]);
   if(previousLinks!==status){
     for(const child of [...links.children])release(child);
     harness.clear();animations=[];
     state.wires.forEach((wire,i)=>{
        if(i<2)return;
        const [u,v]=physicalLead(state,i);
        const patch=patchRoute(u,v,board,state.trainer.reverse);
        lead(u,v,i,result.flow[i]||0,flowing,false,patch.route,patch,plan.wrong.includes(state.wires[i]));
     });
     previousLinks=status;
   }
   placeLabels();invalidate();
 }
 function refresh(state,result,selected,pending,lit,newScale,current,routes,plan){
   const o=result.optics;
   opticalAngle=["train","diffraction","liquid"].includes(o?.kind);
   const mode=state.trainer?"trainer":opticalAngle?"optics":"bench";
   if(board&&!state.trainer)clearBoard();
   if(state.trainer)trainerView(state,result,pending,current,plan);
   if(priorMode!==mode){priorMode=mode;reset();scale=newScale;aim()}
   const showWood=host.parentElement.classList.contains("wood");
   if(wood!==showWood){
      surface.material.map=showWood?tex:null;
      surface.material.color.set(showWood?"#eeeeee":"#dae7ed");
      surface.material.needsUpdate=true;wood=showWood;
   }
   if(state.trainer)return;
   const face=measured(state,result.out);
   const existing=new Set(state.parts.map(a=>a.id));
   for(const [id,model] of models)if(!existing.has(id)){
     model.label.remove();release(model.group);models.delete(id);
   }
   const fresh=new Set();
   for(const a of state.parts){
      const data=face[a.id]||{};
      const ports=api.pins(a),keys=ports.map(p=>p.id);
      const parked=o?.secondary===a&&a.parked||a.type==="screen"&&o?.returning;
      const extra=o?.primary===a?o.polygon:a.type==="screen"?[o?.color,o?.width,a.x<o?.primary?.x,o?.projection,a.y]:a.type==="bench"?[o?.kind,a.x]:null;
      const stamp=JSON.stringify([a.type,a.p,a.off,a.positiveLeft,a.rotation,o?.rail,Math.abs(a.y-o?.axis)<=8,["A","V","G"].includes(gear[a.type].icon)?null:data,extra,parked,a.id===selected,keys.includes(pending),keys.filter(p=>lit.includes(p))]);
      let model=models.get(a.id);
      if(model?.stamp!==stamp){
         if(model){model.label.remove();release(model.group)}
         const group=kit.build(a,data,api.pins({...a,rotation:0}),a.id===selected,pending,lit,o);
         group.userData.mounted=o?.rail&&[o.source,o.primary,o.secondary,o.screen].includes(a)&&Math.abs(a.y-o.axis)<=8;
         scene.add(group);
         const label=action(labels,nameOf(a.type)+(parked?" · out":""),()=>api.select(a.id),"spaceName");
         group.userData.parked=parked;
         if(a.id===selected)label.classList.add("active");
         label.dataset.focus=a.id;
         model={group,label,stamp,type:a.type};models.set(a.id,model);
      }
      const track=a.type==="bench"&&o?.kind==="train";
      model.group.userData.track=track;
      model.group.position.set(a.x-400,0,(track?o.axis:parked?Math.min(505,a.y+215):a.y)-300);
      for(const pin of ports){
        fresh.add(pin.id);
        const el=pins.get(pin.id)?.el||action(labels,pin.name,()=>api.connect(pin.id),"spacePin");
        el.dataset.port=pin.id;el.textContent=pin.name;
        el.setAttribute("aria-label",nameOf(a.type)+" "+(a.id+1)+" · "+pin.name);
        el.classList.toggle("neg",pin.name.includes("−"));el.classList.toggle("pending",pin.id===pending);el.classList.toggle("lit",lit.includes(pin.id));
        pins.set(pin.id,{el,point:V(pin.x-400,model.group.userData.pinHeight,pin.y-300),negative:pin.name.includes("−"),side:pin.side});
      }
   }
   for(const [id,p] of pins)if(!fresh.has(id)){p.el.remove();pins.delete(id)}
   const ac=state.parts.some(p=>p.type==="ac"&&!p.off);
   const flowing=current&&!result.warnings.some(w=>w.includes("Short circuit"));
   const changed=JSON.stringify([state.wires,plan.wrong,[...pins.values()].map(p=>p.point),result.lines,result.flow,ac,flowing,routes,o?.axis,o?.kind]);
   if(changed!==previousLinks){
     for(const child of [...links.children]){release(child)}
     animations=[];harness.clear();
     state.wires.forEach(([u,v],i)=>lead(u,v,i,result.flow[i]||0,flowing,ac,routes[i],null,plan.wrong.includes(state.wires[i])));
     rays(result.lines,o);
     previousLinks=changed;linkAnimations=animations;
   }
   animations=[...linkAnimations];
   for(const {group} of models.values()){
     const swing=group.userData.swing;
     if(swing)animations.push(time=>swing.arm.rotation.z=swing.angle*Math.cos(2*Math.PI*time/swing.period));
   }
   scale=newScale;
   renderer.shadowMap.needsUpdate=true;
   placeLabels();invalidate();
 }
 function cast(e){
    const r=canvas.getBoundingClientRect();
    ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},camera);
    return ray.ray.intersectPlane(ground,V(0,0,0));
 }
 function hit(){
    const targets=[...models.values()].map(item=>item.group);
    if(board)targets.push(board.part);
    for(const {object,point} of ray.intersectObjects([...targets,links],true)){
      if(object.userData.pn)return {pn:object.userData.pn};
      if(board&&object.userData.wire==null)continue;
      if(object.userData.wire!=null||object.userData.pin)return {...object.userData,height:point.y};
      const control=object.userData.control;
      let obj=object;
      while(obj&&obj.userData.id==null)obj=obj.parent;
      if(obj)return {id:obj.userData.id,control,height:point.y};
    }
    return {};
 }
 function atHeight(y){
   return ray.ray.intersectPlane(new T.Plane(V(0,1,0),-y),V());
 }
 function startControl(e,key){
    if(board.ports[key])return api.beginPatch(e,key);
    if(!key.startsWith("dial"))return api.trainer.push(key);
    const p=atHeight(91);
    if(!p)return;
    drag={panel:true};
    canvas.setPointerCapture(e.pointerId);
    api.trainer.down(e,{x:p.x+400,y:p.z+300},key,true);
 }
 canvas.oncontextmenu=e=>e.preventDefault();
 canvas.onpointerdown=e=>{
    if(drag)return;
    const point=cast(e);
    if(!point)return;
    const hitTarget=hit(),target=e.button||e.shiftKey&&!hitTarget.control?{}:hitTarget;
    if(target.pn)return startControl(e,target.pn);
    if(target.pin)return api.beginPatch(e,target.pin);
    if(board&&target.wire!=null)return api.trainer.push("patch-"+target.wire);
    if(target.wire!=null){
       drag={...target,x:e.clientX,y:e.clientY,point:atHeight(target.height)};
       canvas.setPointerCapture(e.pointerId);
       return;
    }
    if(target.id!=null)api.select(target.id);
    const start=api.selected();
    const item=models.get(target.id)?.group.userData;
    if(item?.parked||item?.track)return;
    const origin=target.control?atHeight(target.height):null;
    const turn=origin&&startTurn(start,target.control,origin.x+400,origin.z+300,true);
    if(isButton(target.control)&&!turn)return api.operate(start,target.control,e.shiftKey);
    drag={...target,turn,origin,reverse:e.shiftKey,point,x:e.clientX,y:e.clientY,theta,tilt,start:start?structuredClone(start):null,center:center.clone(),pan:e.shiftKey||e.button===2};
    canvas.setPointerCapture(e.pointerId);
 };
 canvas.onpointermove=e=>{
   if(!drag)return;
   const point=cast(e);
   if(!point)return;
   if(drag.panel){
      const p=atHeight(91);
      if(p)api.trainer.move(e,{x:p.x+400,y:p.z+300});
      return;
   }
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
   if(!drag.moved&&Math.hypot(dx,dy)<(drag.control?1:3))return;
   if(drag.wire!=null){
     const p=atHeight(drag.height);
     if(!p)return;
     if(!drag.moved)api.pull(drag.wire,drag.point.x+400,drag.point.z+300);
     api.pull(drag.wire,p.x+400,p.z+300);
   }else if(drag.id==null){
     if(drag.pan){
       center.add(drag.point.clone().sub(point));
       center.x=clamp(center.x,-480,480);center.z=clamp(center.z,-350,350);
     }else{
       theta=drag.theta-dx*.008;tilt=clamp(drag.tilt-dy*.006,.08,1.28);
     }
     aim();
   }else{
     if(!drag.moved)api.checkpoint();
     const a=api.selected();
     if(!a||a.id!==drag.id){drag=null;return}
     if(drag.control){
       const angle=drag.start.rotation*Math.PI/180;
       const pos=atHeight(drag.height);
       if(!pos)return;
       const shift=(pos.x-drag.origin.x)*Math.cos(angle)+(pos.z-drag.origin.z)*Math.sin(angle);
       if(drag.turn)api.turn(a,drag.turn,pos.x+400,pos.z+300,dy,e.shiftKey);
       else api.adjust(a,drag.control,drag.start.p[0],shift,dy,e.shiftKey);
     }else{
       a.x=clamp(Math.round(drag.start.x+point.x-drag.point.x),65,735);
       a.y=clamp(Math.round(drag.start.y+point.z-drag.point.z),64,535);
       if(!e.altKey && api.align() && models.get(a.id)?.group.userData.mounted)a.y=drag.start.y;
       if(!e.altKey)api.snap(a);
     }
     api.update();
   }
   drag.moved=true;
 };
 canvas.onpointerup=canvas.onpointercancel=e=>{
   if(!drag)return;
   if(drag.panel){drag=null;api.trainer.up();return}
   if(drag.wire!=null){
      api.drop();
      if(!drag.moved&&e.type==="pointerup")api.disconnect(drag.wire);
      drag=null;return;
   }
   if(drag.turn?.place&&!drag.moved&&e.type==="pointerup")api.operate(api.selected(),drag.control,drag.reverse);
   if(!board&&!drag.moved&&drag.id==null)api.select(null);
   if(drag.id!=null)api.render();
   drag=null;
 };
 canvas.ondragover=e=>e.preventDefault();
 canvas.ondrop=e=>{
   e.preventDefault();
   const p=cast(e);
   if(p)api.add(e.dataTransfer.getData("text/plain"),{x:clamp(Math.round(p.x+400),65,735),y:clamp(Math.round(p.z+300),64,535)});
 };
 canvas.onwheel=e=>{if(!e.ctrlKey){e.preventDefault();api.scale(scale+Math.sign(-e.deltaY)*.1)}};
 canvas.addEventListener("webglcontextlost",api.lost);
 resize();
 return {refresh,reset,redraw:invalidate,zoom(v){scale=v;aim()},
   needle(id,angle){
     const arm=board?.needles.get(id)??models.get(id)?.group.userData.needle;
     if(arm&&arm.rotation.y!==-angle*Math.PI/180){arm.rotation.y=-angle*Math.PI/180;invalidate()}
   },
   bend(index,nodes){
     harness.get(index)?.(nodes);
     renderer.shadowMap.needsUpdate=true;invalidate();
   },
   focus(id){
     const model=models.get(id);
     if(!model)return;
     center.copy(model.group.position);center.y=22;
     theta=model.group.rotation.y-.14;tilt=.46;
     if(opticalAngle && !model.group.userData.track){
       // Look into an upright screen, or across the rims of a lens carriage.
       center.y=58;
       theta=model.type==="screen"?-1.22:-.75;
       tilt=1.18;
     }
     api.scale(2.5);aim();
   },
   dispose(){
    api.drop();active=false;cancelAnimationFrame(frame);observer.disconnect();
    canvas.removeEventListener("webglcontextlost",api.lost);
    scene.environment.dispose();release(scene);kit.dispose();renderer.dispose();renderer.forceContextLoss();host.replaceChildren();
   }
 };
}
