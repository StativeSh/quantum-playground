import {lessons} from "./lessons.js";
import {progress} from "./learning.js";
import {check,simulate} from "./physics.js";

// The 30-mark category totals follow CBSE Physics (2026–27). The checks
// within each category are practice criteria, not an official marking key.
export const sections=["A · Experiments","B · Experiments","Activities","Project"];
export function drawPaper(subject){
 const bank=lessons.filter(l=>l.subject===subject);
 const pick=arr=>arr[Math.floor(Math.random()*arr.length)];
 const A=pick(bank.filter(l=>l.section===sections[0]));
 const B=pick(bank.filter(l=>l.section===sections[1]));
 const activity=pick(bank.filter(l=>l.section.endsWith("Activities")));
 // Class XI has no prescribed list. Use another investigation for the project.
 const project=subject==="Physics XII"?pick(bank.filter(l=>l.section==="Projects")):pick(bank.filter(l=>[52,54,55,60,62,64,65,68,77,79].includes(l.id)&&![A,B,activity].includes(l)));
 const selected=[A,B,activity,project];
 const extra=pick(bank.filter(l=>!l.section.startsWith("Accessible")&&!selected.some(x=>x.viva===l.viva)));
 return {
   subject,index:0,tasks:selected.map(l=>({id:l.id,answer:""})),
   questions:[...selected,extra].map(l=>({id:l.id,correct:Math.random()<.5?0:1})),
 };
}

export function calculation(id,row,hindi=false){
 const t=(en,hi)=>hindi?hi:en, r=row||{};
 const ask=(en,hi,value)=>({prompt:t(en,hi),value});
 switch(id){
 case 0:return ask("Resistance of the sample (Ω)","नमूने का प्रतिरोध (Ω)",r["Voltage (V)"]/r["Current (A)"]);
 case 1:case 2:case 3:return ask("Unknown resistance at balance (Ω)","संतुलन पर अज्ञात प्रतिरोध (Ω)",r["Known (Ω)"]*r["Balance (cm)"]/(100-r["Balance (cm)"]));
 case 4:return ask("Target deflection after closing the shunt key (divisions)","शंट कुंजी बंद करने पर लक्ष्य विक्षेप (खाने)",r["Initial θ"]/2);
 case 5:return ask("Reading on the converted meter (mV)","परिवर्तित मीटर का पाठ्यांक (mV)",r["Converted (V)"]*1000);
 case 6:return ask("Reading on the converted meter (mA)","परिवर्तित मीटर का पाठ्यांक (mA)",r["Converted (A)"]*1000);
 case 7:return ask("Vibration frequency at resonance (Hz)","अनुनाद पर कंपन आवृत्ति (Hz)",2*r["AC resonance (Hz)"]);
 case 8:case 10:return ask("Focal length magnitude (cm)","फोकस दूरी का परिमाण (cm)",r["Measured f (cm)"]);
 case 9:return ask("Focal length of the mirror (cm)","दर्पण की फोकस दूरी (cm)",r["Distance (cm)"]/2);
 case 11:return ask("Signed focal length of the diverging lens (cm)","अपसारी लेंस की चिह्न सहित फोकस दूरी (cm)",r["f₂ (cm)"]);
 case 12:return ask("Angle of emergence (degrees)","निर्गमन कोण (डिग्री)",r["Glass prism · Deviation (°)"]+r["Glass prism · set Apex (°)"]-r["Glass prism · i (°)"]);
 case 13:return ask("Refractive index of the slab","पट्टी का अपवर्तनांक",r["Thickness (cm)"]/r["Focus (cm)"]);
 case 14:return ask("Power of the liquid lens alone (dioptres)","केवल द्रव लेंस की क्षमता (डायोप्टर)",100/r["Liquid (cm)"]-100/r["Air (cm)"]);
 case 15:return ask("Refractive index of the liquid","द्रव का अपवर्तनांक",r["Air (cm)"]/r["Liquid (cm)"]);
 case 16:return ask("Power dissipated in the diode (mW)","डायोड में क्षय शक्ति (mW)",r["Diode voltage (V)"]*r["Diode current (mA)"]);
 case 46:return ask("Radius of the sample (cm)","नमूने की त्रिज्या (cm)",r["Diameter (mm)"]/20);
 case 47:return ask("Thickness or diameter in micrometres","मोटाई या व्यास माइक्रोमीटर में",r["Thickness (mm)"]*1000);
 case 48:return ask("Volume of the lamina (mm³)","पटल का आयतन (mm³)",r["Volume (cm³)"]*1000);
 case 49:return ask("Curvature radius (cm)","वक्रता त्रिज्या (cm)",r["Radius (cm)"]);
 case 50:return ask("Weight of the object (N) at g = 9.8 m/s²","g = 9.8 m/s² पर वस्तु का भार (N)",(r["Counterweight (g)"]+r["Imbalance (g)"])*.0098);
 case 51:return ask("Mass balancing the resultant (kg) at g = 9.8 m/s²","g = 9.8 m/s² पर संतुलक द्रव्यमान (kg)",r["Weight (N)"]/9.8);
 case 52:return ask("Acceleration due to gravity (m/s²)","गुरुत्वीय त्वरण (m/s²)",4*Math.PI**2*r["Length (m)"]/r["T² (s²)"]);
 case 53:return ask("Oscillation frequency (Hz)","दोलन आवृत्ति (Hz)",1/r["Period (s)"]);
 case 54:return ask("Static friction coefficient","स्थैतिक घर्षण गुणांक",r["Limiting force (N)"]/r["Normal (N)"]);
 case 55:return ask("Total weight of the roller (N)","बेलन का कुल भार (N)",Math.hypot(r["Normal (N)"],r["Downhill force (N)"]));
 case 63:return ask("Young’s modulus (GPa)","यंग प्रत्यास्थता गुणांक (GPa)",r["Stress (MPa)"]/r.Strain/1000);
 case 64:return ask("Spring constant (N/m)","स्प्रिंग नियतांक (N/m)",r["Load (N)"]/r["Extension (m)"]);
 case 65:return ask("Pressure × volume (kPa mL)","दाब × आयतन (kPa mL)",r["Pressure (kPa)"]*r["Volume (mL)"]);
 case 66:return ask("Surface tension (N/m)","पृष्ठ तनाव (N/m)",r["Surface tension (mN/m)"]/1000);
 case 67:return ask("Distance travelled at the terminal speed during the measured time (cm)","मापे गए समय में सीमांत चाल पर चली दूरी (cm)",100*r["Terminal speed (m/s)"]*r["Fall time (s)"]);
 case 68:return ask("Ambient temperature (°C)","परिवेश का तापमान (°C)",r["Temperature (°C)"]-r["Excess (°C)"]);
 case 69:return ask("Heat capacity of the solid (J/K)","ठोस की ऊष्मा धारिता (J/K)",r["Specific heat (J/kg K)"]*r["Solid mass (g)"]/1000);
 case 70:case 71:return ask("Transverse wave speed on the resonating wire (m/s)","अनुनादी तार की अनुप्रस्थ तरंग की चाल (m/s)",.02*r["L (cm)"]*r["Frequency (Hz)"]);
 case 72:return ask("Wavelength in air (m)","हवा में तरंगदैर्घ्य (m)",2*(r["2nd length (m)"]-r["1st length (m)"]));
 }
}
// Use the first applicable reading. In the half-deflection task it has
// to be an open-key reading, even if the student recorded a closed key first.
export function challenge(task,hindi=false){
 const rows=task.state?.rows||[];
 const index=rows.findIndex(r=>Number.isFinite(calculation(task.id,r).value));
 return {...calculation(task.id,rows[index],hindi),index};
}
export const hasRecord=state=>state.rows.length>0&&state.notes.trim().split(/\s+/u).length>=5&&/[0-9०-९]/u.test(state.notes);
export function markTask(task,i){
 const l=lessons[task.id],s=task.state;
 const exp=i<2;
 const {count,need}=progress(l,s);
 const setup=count>0||(s.parts.length>0&&!check(s,l,simulate(s)));
 const {value}=exp?challenge(task):{};
 const correct=Number.isFinite(value)&&String(task.answer).trim()!==""&&Math.abs(Number(task.answer)-value)<=Math.max(1e-12,Math.abs(value)*.02);
 const setupPoints=setup?(exp?2:1):0;
 const evidence=Math.floor((exp?3:2)*count/need);
 const calculation=correct?2:0;
 return {setupPoints,evidence,calculation,points:setupPoints+evidence+calculation,need,count,value,record:hasRecord(s)};
}
export function grade(paper){
 const tasks=paper.tasks.map(markTask);
 const viva=paper.questions.reduce((total,q)=>total+(q.selected===q.correct?1:0),0);
 const graph=paper.tasks.slice(0,2).some(({state})=>{
   const [x,y]=state.axes||[];
   const rows=state.rows.filter(r=>Number.isFinite(r[x])&&Number.isFinite(r[y]));
   return x!==y&&new Set(rows.map(r=>r[x])).size>=2;
 });
 const record=tasks.filter(r=>r.record).length+Number(graph);
 const total=record+viva+tasks.reduce((n,r)=>n+r.points,0);
 return {total,viva,record,graph,tasks};
}

