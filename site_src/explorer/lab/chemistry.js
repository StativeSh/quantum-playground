import { apparatus, select, practical } from "./stations.js";

// Numerical teaching models. Concentrations are mol/L, pressure is 1 atm,
// molar activities are ideal, and water equilibria use Kw at 25 °C.
const chem=(id,name,icon,settings,model)=>apparatus(id,name,"Chemistry",icon,settings,model);
const time=["Time (min)",5,0,60,0.5],temperature=["Temperature (°C)",25,5,65,1],concentration=["Concentration (M)",0.1,0.001,1,0.001];
const volume=["Volume (mL)",25,1,100,0.5],mass=["Sample mass (g)",2,0.1,10,0.01];
const amount=get=>get("burette")?.[0]??0;
const water=get=>get("vessel")?.[0]??25;
const thermal=get=>get("thermometer")?.[0]??25;
function ionPH(excess){
 const h=(Math.abs(excess)+Math.hypot(excess,2e-7))/2;
 return excess>=0?-Math.log10(h):14+Math.log10(h);
}
const weak=(c,k,common=0)=>2*k*c/(Math.sqrt((k+common)**2+4*k*c)+k+common);
const indicator=p=>p<3?"#da414d":p<5?"#f89829":p<6.4?"#e6c12e":p<7.8?"#5cba71":p<10?"#3aa3be":"#7b4bad";
export function fluidColour(type,data={},p=[]){
 if(data.pH!=null)return indicator(data.pH);
 if(type==="redox")return data["Excess (mL)"]>0.02?"#ec8eaf":"#e0edf8";
 if(type==="equilibrium")return `hsl(4 78% ${90-50*(data["Bound (%)"]||0)/100}%)`;
 if(type==="hydration")return `hsl(${335-115*(data["Blue (%)"]||0)/100} 65% 65%)`;
 if(type==="sol"||type==="emulsion")return "#f9e9bf";
 if(type==="crystal")return p[0]?"#55bfe9":"#b1dce8";
 return "#68c2e7";
}
chem("vessel","Beaker","vessel",[volume]);
chem("thermometer","Thermometer","thermometer",[temperature]);
chem("burette","Burette","burette",[["Delivered (mL)",10,0,50,0.05]]);
chem("dropper","Dropper","dropper",[["Drops",3,1,20,1]]);
chem("paperPH","Indicator paper","strip",[]);
chem("pipette","Pipette","dropper",[volume]);
chem("glasswork","Glassware station","tube",[select("Task","Measure length","Bend","Taper","Check cork fit"),["Length (cm)",20,5,50,1],["Bend (°)",60,0,180,1],["Inner diameter (mm)",4,1,10,0.1]],
 ([task,l,a,d])=>({"Task":task,"Length (cm)":l,"Bend (°)":a,"Bore area (mm²)":Math.PI*d*d/4}));
chem("phase","Phase bath","vessel",[["Heat supplied (kJ)",2,0,50,0.1],select("Sample","Ice","Water")],
 ([q,s])=>{
   // 10 g, 1 atm. Start with ice at -20 °C or liquid at 0 °C.
   const warmIce=.42,fusion=3.34,water=4.18,boil=22.6;
   const energy=q+(s?warmIce+fusion:0),liquid=energy-warmIce-fusion;
   const vapour=liquid-water;
   const T=energy<warmIce?-20+energy/.021:liquid<0?0:vapour<0?liquid/.0418:
     vapour<boil?100:100+(vapour-boil)/.020;
   const fraction=n=>Math.min(100,Math.max(0,100*n));
   return {"Heat (kJ)":q,"Temperature (°C)":T,"Converted (%)":fraction(s?vapour/boil:(energy-warmIce)/fusion),"Vaporised (%)":fraction(vapour/boil)};
 });
chem("crystal","Crystallising dish","vessel",[select("Solute","Alum","Copper sulphate"),["Dissolved (g)",10,1,30,0.5]],
 ([s,m],get)=>{const T=thermal(get),limit=(s?14+0.32*T:5+0.42*T)*water(get)/100;
 return {"Temperature (°C)":T,"Crystal mass (g)":Math.max(0,m-limit),"Capacity (g)":limit}});
chem("ph","pH meter","probe",[select("Solution","Lemon juice","Water","Strong acid","Weak acid","Strong base","Neutral salt","Weak base"),concentration],
 ([s,c])=>({"Concentration (M)":c,pH:[2.3,7,ionPH(c),-Math.log10(weak(c,1.8e-5)),ionPH(-c),7,14+Math.log10(weak(c,1.8e-5))][s],"Solution":s}));
chem("common","Common-ion vessel","vessel",[["Salt (M)",0.1,0,1,0.01],concentration,select("Type","Weak acid","Weak base")],
 ([salt,c,b])=>{const h=weak(c,1.8e-5,salt);return {"Salt (M)":salt,pH:b?14+Math.log10(h):-Math.log10(h),"Ionised (%)":100*h/c}});
chem("neutral","Titration flask","flask",[["Base (M)",0.1,0.01,0.2,0.01],["Acid (M)",0.1,0.01,0.2,0.01]],
 ([base,acid],get)=>{
 const v=amount(get),u=get("pipette")?.[0]??25;
 return {"Acid (mL)":v,pH:ionPH((v*acid-base*u)/(v+u)),"Excess acid (mmol)":v*acid-base*u};
 });
chem("equilibrium","Equilibrium cell","tube",[["Iron(III) (mM)",2,0.1,10,0.1],["Thiocyanate (mM)",2,0.1,10,0.1]],
 ([a,b])=>{const K=0.14,h=1+K*(a+b),x=2*K*a*b/(h+Math.sqrt(h*h-4*K*K*a*b));
 return {"Iron (mM)":a,"Complex (mM)":x,"Bound (%)":100*x/a,"Ligand (mM)":b}});
chem("hydration","Colour equilibrium","tube",[["Relative chloride",1,0,3,0.05],["Relative water",1,0.2,3,0.05]],
 ([c,w])=>({"Relative chloride":c,"Blue (%)":100*c**4/(c**4+w**6),"Relative water":w}));
chem("weigh","Electronic balance","balance",[mass,["Container (g)",12,1,50,1],select("Tare","On","Off")],
 ([m,c,t])=>({"Sample (g)":m,"Display (g)":m+c*t,"Container (g)":c}));
chem("standard","Volumetric flask","flask",[select("Standard","Oxalic acid dihydrate","Sodium carbonate","Ferrous ammonium sulphate"),["Final volume (mL)",250,50,1000,25]],
 ([s,V],get)=>{const m=get("weigh")?.[0]??2;return {"Mass (g)":m,"Molarity (M)":m*1000/([126.07,105.99,392.14][s]*V),"Volume (mL)":V}});
chem("acidbase","Equivalent flask","flask",[select("Pair","Oxalic acid / NaOH","Carbonate / HCl"),["Standard (M)",0.05,0.01,0.08,0.005],["Unknown (M)",0.1,0.08,0.25,0.005]],
 ([s,c,u],get)=>{const v=amount(get),V=get("pipette")?.[0]??25;return {"Delivered (mL)":v,"Excess (mmol)":v*u-2*V*c,...(v?{"Estimate at end (M)":2*V*c/v}:{}),"Pair":s}});
chem("salt","Salt analysis rack","tubes",[select("Sample","A","B","C","D"),select("Test","Flame","Anion","Cation")],
 ([s,t])=>({"Sample":s,"Test":t,"Evidence code":[[1,2,3,4],[5,6,7,5],[8,9,10,11]][t][s]}));
chem("element","Element test rack","tubes",[select("Sample","A","B","C"),select("Screen","Nitrogen","Sulphur","Chlorine")],
 ([s,t])=>({"Sample":s,"Screen":t,"Positive (1=yes)":+(s===t)}));
chem("sol","Colloid vessel","vessel",[select("Dispersion","Starch","Hydroxide"),["Salt index",1,0,10,0.1]],
 ([s,c])=>({"Salt index":c,"Dispersed (%)":100*Math.exp(-(s?0.6:0.03)*c),"Type":s}));
chem("dialysis","Dialysis bag","tube",[time,["Membrane rate (/min)",0.2,0.05,0.5,0.01]],
 ([t,k])=>({"Time (min)":t,"Small ions left (%)":100*Math.exp(-k*t),"Colloid left (%)":100}));
chem("emulsion","Emulsion column","tube",[time,select("Emulsifier","Absent","Present"),select("Oil","A","B")],
 ([t,e,o])=>({"Time (min)":t,"Separated (%)":100*(1-Math.exp(-(o?0.2:0.1)*t/(e?8:1))),"Emulsifier":e}));
chem("kinetics","Reaction clock","flask",[concentration,["Threshold",1,0.2,2,0.1]],
 ([c,threshold],get)=>{const T=thermal(get),rate=0.2*c*Math.exp(4500*(1/298.15-1/(T+273.15)));
 return {"Concentration (M)":c,"Rate (1/s)":rate,"Time (s)":threshold/rate,"Temperature (°C)":T}});
chem("enthalpy","Solution calorimeter","vessel",[select("Process","Dissolution","Neutralisation","Mixing"),["Amount (mmol)",10,1,50,1],["Solution mass (g)",100,50,200,1]],
 ([s,n,m],get)=>{const Q=n*[34.9,-57.1,-3][s];return {"Amount (mmol)":n,"Heat (J)":Q,"Final (°C)":thermal(get)-Q/(m*4.18),"ΔH (kJ/mol)":Q/n}});
chem("daniel","Zn–Cu cell","cellPair",[["Zinc ions (M)",0.1,0.001,1,0.001],["Copper ions (M)",1,0.001,1,0.001]],
 ([zn,cu])=>({"log₁₀ Q":Math.log10(zn/cu),"EMF (V)":1.1-0.05916/2*Math.log10(zn/cu),"Q":zn/cu}));
chem("chrom","Chromatogram","chrom",[["Solvent front (cm)",8,1,12,0.1],select("Mixture","Pigments","Metal ions")],
 ([f,s])=>({"Front (cm)":f,"Spot A (cm)":f*(s?0.21:0.42),"Spot B (cm)":f*(s?0.62:0.85),"Rf A":s?0.21:0.42,"Rf B":s?0.62:0.85}));
chem("yield","Product balance","balance",[["Expected (g)",5,1,10,0.1],["Recovery (%)",80,10,100,1],["Impurity (g)",0,0,1,0.01]],
 ([m,p,x])=>({"Expected (g)":m,"Collected (g)":m*p/100+x,"Apparent yield (%)":p+100*x/m}));
chem("functional","Functional groups","tubes",[select("Sample","Alkene","Alcohol","Phenol","Aldehyde","Ketone","Acid","Amine"),select("Test","Unsaturation","Alcohol","Phenol","Carbonyl","Aldehyde","Acid","Amine")],
 ([s,t])=>({"Sample":s,"Test":t,"Positive (1=yes)":+([0,1,2,3,3,5,6][s]===t||(s===3&&t===4))}));
chem("food","Food sample tray","tubes",[select("Sample","Rice","Oil","Egg white","Water"),select("Test","Starch","Fat","Protein")],
 ([s,t])=>({"Sample":s,"Test":t,"Positive (1=yes)":+(s===t)}));
chem("redox","Permanganate flask","flask",[select("Standard","Oxalate","Iron(II)"),["Standard (M)",0.05,0.01,0.08,0.005],["Permanganate (M)",0.02,0.01,0.05,0.001]],
 ([s,c,m],get)=>{const v=amount(get),u=get("pipette")?.[0]??25,n=c*u*(s?1:2)/5;
 return {"Delivered (mL)":v,"Excess (mL)":v-n/m,...(v?{"Estimate at end (M)":n/v}:{})}});
export function observation(type,data){
 const code=data?.["Evidence code"];
 if(code)return ["","Yellow flame","Lilac flame","Brick red flame","Apple green flame","White chloride test","Sulphate signal","Carbonate signal","Sodium","Potassium","Calcium","Barium"][code];
 if(data?.["Positive (1=yes)"]!=null)return data["Positive (1=yes)"]?"Positive test":"Negative test";
 if(type==="acidbase"||type==="redox"){
   const excess=data?.["Excess (mmol)"]??data?.["Excess (mL)"];
   return Math.abs(excess)<0.0001?"Equivalence point":excess>0?"Past the end point":"Before the end point";
 }
 return "";
}
let subject="Chemistry XI";
function experiment(chapter,title,kit,method,theory,question,answer,other,options={}){
 practical(subject,"Experiments",chapter,title,kit,method,theory,question,answer,other,{curve:true,...options});
}
const matter=(...args)=>experiment("Matter & measurement",...args), equilibrium=(...args)=>experiment("Equilibrium",...args), quantitative=(...args)=>experiment("Quantitative analysis",...args), tests=(...args)=>experiment("Qualitative analysis",...args);
matter("Glassware geometry","glasswork vernier pro",
"Choose a task. Compare lengths, bend angles, tapers and cork openings using the virtual tube.","A = πd²/4","What happens when bore diameter halves?","Area falls to one quarter.","Area doubles.");
matter("Melting and boiling plateaus","phase thermometer",
"Choose ice or water and advance heat through the transition. Locate the plateau for a 10 g sample at 1 atm.","Q = mL during a change of state","Why can temperature stay constant?","Energy changes the phase.","Heat capacity becomes zero.");
matter("Crystallisation","crystal vessel thermometer",
"Compare two salts. Lower temperature and note how much can remain dissolved. Solubility curves are illustrative.","Crystals = max(0, mass − capacity)","What promotes crystallisation in this model?","Lower solubility on cooling.","Unlimited solubility.");
equilibrium("pH and acid strength","ph paperPH vessel",
"Compare strong and weak acids at equal concentration, then test the other samples. Read the indicator colour.","pH = −log₁₀[H⁺]","Which acid gives more hydrogen ions at the same concentration?","The strong acid dissociates more fully.","The weak acid dissociates more fully.");
equilibrium("pH curve of a strong base","neutral burette pipette paperPH",
"Adjust delivered acid volume. Take smaller increments near equivalence and plot pH against volume.","[H⁺] − [OH⁻] = (caVa − cbVb)/(Va + Vb)","What is the ideal equivalence pH at 25 °C?","7 for a strong acid and strong base.","0 for every neutral solution.");
equilibrium("Common-ion effect","common paperPH",
"Increase common-ion concentration at fixed initial concentration. Compare weak acid and base ionisation.","Ka = x(csalt + x)/(c − x)","How does a common ion affect ionisation?","It suppresses ionisation.","It always doubles ionisation.");
equilibrium("Iron complex equilibrium","equilibrium dropper",
"Change one ion concentration at a time. Relate colour intensity to the modelled complex concentration.","K = [complex]/([Fe³⁺][SCN⁻])","Why can the colour deepen?","More coloured complex forms.","All the ions disappear.");
equilibrium("Hydrated complex colours","hydration dropper",
"Change relative chloride and water levels. Compare the blue fraction in this simplified equilibrium.","Blue / pink ∝ [Cl⁻]⁴/[H₂O]⁶","What does adding water favour?","The hydrated pink form.","Only the blue form.");
quantitative("Weighing and tare","weigh vessel",
"Compare the displayed mass with tare on and off for the same sample.","Net = gross − tare","What does the tare key remove?","Container mass.","Sample mass.");
quantitative("Standard solutions","standard weigh",
"Choose a standard. Change the weighed mass at fixed final volume. Compare two solutes.","c = m/(MV) with V in L","Which volume enters molarity?","Total final solution volume.","Only the initial solvent volume.",{curve:false});
quantitative("Acid–base equivalence","acidbase burette pipette",
"Select an acid–base pair. Vary the delivered volume until the displayed excess crosses zero. Compare endpoint estimates.","2c₁V₁ = c₂V₂ for either listed pair","Why is there a factor of two?","The given standards exchange two protons per formula unit.","Volumes are measured in mL.");
function salt(){
tests("Identify a salt","salt tubesHolder",
"Select an unknown. Record the flame, cation and anion evidence. Use all three signals to infer its identity.","A neutral salt has equal total positive and negative charge.","Why use more than one test?","Independent evidence reduces ambiguity.","Every ion gives the same flame.");
}
chem("tubesHolder","Test tube stand","stand",[]);
salt();
tests("Element screening","element tubesHolder",
"Compare the nitrogen, sulphur and chlorine signals for simulated unknowns. Record positives and negatives.","A positive test indicates the selected element in this model.","What is a negative control for?","Detecting false positives.","Forcing a positive result.");
subject="Chemistry XII";
const colloid=(...args)=>experiment("Surface chemistry",...args),rate=(...args)=>experiment("Kinetics",...args);
colloid("Colloid stability","sol vessel",
"Change salt level for each dispersion. Compare the fraction remaining dispersed.","Dispersed fraction = exp(−kc) in this model","Which dispersion resists salt here?","Starch, with the smaller loss coefficient.","Both respond identically.");
colloid("Dialysis of a sol","dialysis sol vessel",
"Advance time and compare the fraction of small ions and colloid retained.","c/c₀ = exp(−kt)","Why do the colloidal particles remain?","They are larger than the membrane pores.","They are smaller than the ions.");
colloid("Emulsion stability","emulsion vessel",
"Compare separation over time with and without an emulsifier. Use the same oil.","Separated fraction = 1 − exp(−kt)","What does an emulsifier do?","It slows separation in this model.","It increases the separation rate.");
rate("Temperature and reaction rate","kinetics thermometer watch",
"Vary temperature at constant concentration. Record time to the same threshold in this model clock.","k ∝ exp(−Ea/RT)","What does raising temperature do here?","It increases the rate constant.","It increases the activation energy.",{axes:["Temperature (°C)","Rate (1/s)"]});
rate("Concentration and the clock","kinetics thermometer watch",
"Hold temperature steady. Double concentration and compare time to a fixed threshold.","Rate = kc in this model","If concentration doubles, what happens to the clock time?","It halves at the same threshold.","It also doubles.",{curve:false});
experiment("Thermochemistry","Enthalpy by calorimetry","enthalpy thermometer",
"Choose dissolution, neutralisation or mixing. Compare model temperature changes for several amounts.","ΔH = −mcΔT/n","What sign describes exothermic enthalpy?","Negative because the system releases heat.","Positive because the solution warms.",{curve:false});
experiment("Electrochemistry","Daniell cell and concentration","daniel",
"Change zinc and copper ion concentrations separately at 25 °C. Plot voltage against log Q.","E = 1.10 − (0.05916/2) log₁₀ Q","What is E at Q = 1?","1.10 V, the standard potential.","0 V because log Q is zero.",{curve:false});
experiment("Separation","Paper chromatography","chrom scale vessel",
"Choose a mixture. Advance the solvent front. Compare distances and calculate both Rf values.","Rf = spot distance / solvent distance","Can a spot normally outrun the solvent front?","No, Rf is at most one.","Yes, Rf must exceed one.",{curve:false});
quantitative("Inorganic crystal yield","yield crystal",
"Compare dry and impure sample masses. Explain any apparent yield above 100%.","Yield (%) = 100 × actual / theoretical","Why might apparent yield exceed 100%?","Residual impurities add mass.","Matter has been created.");
quantitative("Organic product recovery","yield weigh",
"Vary recovery and residual mass. Compare measured yield with the expected mass in this virtual balance.","Pure mass = collected − impurities","What does a recovery below 100% mean?","Some expected product was not recovered.","The balance has no units.");
tests("Functional group identification","functional tubesHolder",
"Compare screens for different groups. Use a second test to distinguish aldehyde from ketone.","Aldehydes and ketones both contain a carbonyl group.","Which group can give both signals?","An aldehyde in the carbonyl and aldehyde tests.","A simple ketone in the aldehyde test.");
tests("Food constituents","food tubesHolder",
"Compare starch, fat and protein indicators for each sample. Use water as a blank.","Compare each signal to the blank.","What does a blank reveal?","The background signal.","The nutritional value of a food.");
quantitative("Redox titration curve","redox burette pipette",
"Choose the reference. Adjust delivered volume towards zero excess and compare the calculated concentration at equivalence.","5cV = z cₛVₛ with z = 2 or 1","Why does the factor z change?","The reference species exchange different numbers of electrons.","The volume unit changes.");
salt();

