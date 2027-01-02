import { leadList } from "./trainer-sockets.js";
import { gear,isAmmeter } from "./equipment.js";
import { nodes } from "./circuit.js";

const passive=new Set(["r","wire","box","rheo","switch","key","tap","fuse","bulb","coil","shunt","em","ldr","cap","bell"]);
const alternatives={image:{convex:"cm"},test:{led:"diode"},bridge:{wire:"r"}};
export const pinName=(pin,parts)=>{
 const a=parts.find(p=>p.id===parseInt(pin));
 return gear[a.type].name+" "+(a.id+1)+" ("+gear[a.type].ports["abcd".indexOf(pin.at(-1))]+")";
};
function permutations(items){
 if(items.length<2)return [items];
 return items.flatMap((v,i)=>permutations(items.filter((_,j)=>i!==j)).map(rest=>[v,...rest]));
}
function arrangements(used){
 let orders=[used];
 for(const type of new Set(used.map(a=>a.type))){
   const slots=used.map((a,i)=>a.type===type?i:-1).filter(i=>i>=0);
   if(slots.length<2 || !gear[type].ports.length)continue;
   const choices=permutations(slots);
   orders=orders.flatMap(order=>choices.map(perm=>{
     const mapped=[...order];
     perm.forEach((src,i)=>mapped[slots[i]]=order[src]);
     return mapped;
   }));
 }
 return orders;
}

// Translate reference terminals to actual parts, even when added out of order.
// Score only electrical nodes, so any equivalent routing through a junction works.
export function connections(state,l,pending){
 if(l.kind==="multi"){
   const mode=state.parts.find(p=>p.type==="multi")?.p[0]??0;
   const isolated=[3,4,5].includes(mode);
   const source=[1,2].includes(mode)?"ac":state.parts.find(a=>["dc","cell","battery"].includes(a.type))?.type||"dc";
   const kit=isolated?["r","multi"]:[source,"r","multi"];
   const nets=isolated?"0a1a 0b1b":[2,6].includes(mode)?"0a2a 2b1a 1b0b":l.nets;
   return connections(state,{kit,nets,kind:"probes"},pending);
 }
 const pool=[...state.parts], used=[], missing=[];
 for(const type of l.kit){
   const i=pool.findIndex(a=>a.type===type||(type==="amp"&&isAmmeter(a.type))||alternatives[l.kind]?.[type]===a.type);
   if(i<0)missing.push(type);
   else used.push(pool.splice(i,1)[0]);
 }
 const base={used,missing,wrong:[],needed:[],pairs:[],pins:[]};
 if(missing.length || !l.nets)return base;
 const actual=nodes(state),choices=[l.nets];
 // Both DC sockets can be used at once. The current meter and its series
 // protection may sit on the return side, with V still across the diode.
 const returnNets="0a1a 1b4a5a 4b5b2a 2b3a 3b0b";
 if(state.trainer&&l.kind==="iv")choices.push(returnNets);
 if(l.kind==="pair")choices.push("0a1a 1b2a3a4a 2b3b0b4b");
 const reversible=state.trainer?[]:used.map((a,i)=>passive.has(a.type)||((l.kind==="iv"||l.kind==="test")&&["diode","led"].includes(a.type))?i:-1).filter(i=>i>=0);
 const attachedIds=new Set(state.wires.flat().map(p=>parseInt(p)));
 let best,score=Infinity;
 for(const nets of choices){
   const ideal=nets.split(" ").map(s=>s.match(/\d+[a-d]/g));
   for(const order of state.wires.length?arrangements(used):[used]){
     const attached=reversible.filter(i=>attachedIds.has(order[i].id));
     for(let mask=0;mask<2**attached.length;mask++){
       const spec={},groups=ideal.map((net,k)=>net.map(ref=>{
         const i=parseInt(ref),j=attached.indexOf(i);
         let label=ref.at(-1);
         if(state.trainer?.reverse && order[i].type==="diode")label=label==="a"?"b":"a";
         if(j>=0&&(mask & (1<<j)))label=label==="a"?"b":"a";
         const pin=order[i].id+label;
         spec[pin]=k;
         return pin;
       }));
       const wrong=state.wires.filter(([a,b])=>spec[a]!==spec[b]);
       if(wrong.length*100>=score)continue;
       const needed=[],pairs=[];
       for(const group of groups){
         const connected=new Set([actual[group[0]]]);
         for(let i=1;i<group.length;i++){
           const pair=[group[i-1],group[i]];
           pairs.push(pair);
           if(connected.has(actual[group[i]]))continue;
           connected.add(actual[group[i]]);
           needed.push(pair);
         }
       }
       const cost=100*wrong.length+needed.length;
       if(cost>=score)continue;
       score=cost;
       const targets=pending&&spec[pending]!=null?groups[spec[pending]].filter(pin=>actual[pending]!==actual[pin]):null;
       best={...base,used:order,groups,returnMeter:nets===returnNets,wrong,needed,pairs,pins:targets??wrong[0]??needed[0]??[]};
       if(!cost) return best;
     }
   }
 }
 // The electrical groups alone can suggest a second plug on A or K.
 // Use the same physical route as the patch list for unfinished trainers.
 if(state.trainer && best){
   const pairs=leadList(state.trainer.reverse,best.returnMeter,state.wires).map(([a,b])=>[a,b]);
   const matches=([a,b],w)=>w.includes(a)&&w.includes(b);
   best.needed=pairs.filter(pair=>!state.wires.some(w=>matches(pair,w)));
   best.pins=best.wrong[0]??best.needed[0]??[];
   if(!best.wrong.length)best.blocked=state.wires.slice(2).find(w=>!pairs.some(pair=>matches(pair,w)));
 }
 return best;
}
export function wireMessage(state,plan){
 if(plan.missing.length)return "Add "+gear[plan.missing[0]].name;
 const pair=plan.wrong[0]??plan.needed[0];
 if(!pair)return "";
 const [a,b]=pair.map(p=>pinName(p,state.parts));
 return (plan.wrong.length?"Disconnect ":"Connect ")+a+" ↔ "+b;
}

