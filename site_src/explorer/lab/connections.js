import { gear } from "./equipment.js";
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
 const pool=[...state.parts], used=[], missing=[];
 for(const type of l.kit){
   const i=pool.findIndex(a=>a.type===type||alternatives[l.kind]?.[type]===a.type);
   if(i<0)missing.push(type);
   else used.push(pool.splice(i,1)[0]);
 }
 const base={used,missing,wrong:[],needed:[],pairs:[],pins:[]};
 if(missing.length || !l.nets || l.kind==="multi")return base;
 const actual=nodes(state),choices=[l.nets];
 if(l.kind==="pair")choices.push("0a1a 1b2a3a4a 2b3b0b4b");
 const reversible=used.map((a,i)=>passive.has(a.type)||((l.kind==="iv"||l.kind==="test")&&["diode","led"].includes(a.type))?i:-1).filter(i=>i>=0);
 const attached=reversible.filter(i=>state.wires.some(w=>w.some(pin=>parseInt(pin)===used[i].id)));
 let best,score=Infinity;
 for(const nets of choices){
   const ideal=nets.split(" ").map(s=>s.match(/\d+[a-d]/g));
   for(const order of state.wires.length?arrangements(used):[used]){
     for(let mask=0;mask<2**attached.length;mask++){
       const spec={},groups=ideal.map((net,k)=>net.map(ref=>{
         const i=parseInt(ref),j=attached.indexOf(i);
         let label=ref.at(-1);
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
       best={...base,used:order,wrong,needed,pairs,pins:targets??wrong[0]??needed[0]??[]};
       if(!cost) return best;
     }
   }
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

