// Each instrument supplies its editable dimensions and a model for the
// measured values. Models take apparatus parameters in the labelled units.
export const stations={};
export const courses=[];
export const select=(label,...choices)=>[label,0,0,choices.length-1,1,choices];
export function apparatus(type,name,hi,group,icon,settings,measure,description){
  stations[type]={name,hi,group,icon,settings,measure,description,ports:[]};
}
export function practical(subject,section,chapter,title,hi,kit,method,methodHi,theory,question,answer,other,options={}){
 const parts=kit.split(" ");
 courses.push({subject,section,chapter,title,hi,kit:parts,method,methodHi,theory,viva:question,answer,other,
    instrument:parts[0],kind:parts[0],nets:"",settings:{},...options});
}
export function measurements(parts,out){
 const get=type=>parts.find(a=>a.type===type)?.p;
 for(const a of parts){
   const model=stations[a.type]?.measure;
   if(model)out[a.id]=model(a.p,get);
 }
}

