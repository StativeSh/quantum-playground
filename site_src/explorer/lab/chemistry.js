import { apparatus, select, practical } from "./stations.js";

// Numerical teaching models. Concentrations are mol/L, pressure is 1 atm,
// molar activities are ideal, and water equilibria use Kw at 25 °C.
const chem=(id,name,hi,icon,settings,model)=>apparatus(id,name,hi,"Chemistry",icon,settings,model);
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
chem("vessel","Beaker","बीकर","vessel",[volume]);
chem("thermometer","Thermometer","तापमापी","thermometer",[temperature]);
chem("burette","Burette","ब्यूरेट","burette",[["Delivered (mL)",10,0,50,0.05]]);
chem("dropper","Dropper","ड्रॉपर","dropper",[["Drops",3,1,20,1]]);
chem("paperPH","Indicator paper","सूचक पत्र","strip",[]);
chem("pipette","Pipette","पिपेट","dropper",[volume]);
chem("glasswork","Glassware station","काँच उपकरण","tube",[select("Task","Measure length","Bend","Taper","Check cork fit"),["Length (cm)",20,5,50,1],["Bend (°)",60,0,180,1],["Inner diameter (mm)",4,1,10,0.1]],
 ([task,l,a,d])=>({"Task":task,"Length (cm)":l,"Bend (°)":a,"Bore area (mm²)":Math.PI*d*d/4}));
chem("phase","Phase bath","अवस्था पात्र","vessel",[["Heat supplied (kJ)",2,0,50,0.1],select("Sample","Ice","Water")],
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
chem("crystal","Crystallising dish","क्रिस्टल पात्र","vessel",[select("Solute","Alum","Copper sulphate"),["Dissolved (g)",10,1,30,0.5]],
 ([s,m],get)=>{const T=thermal(get),limit=(s?14+0.32*T:5+0.42*T)*water(get)/100;
 return {"Temperature (°C)":T,"Crystal mass (g)":Math.max(0,m-limit),"Capacity (g)":limit}});
chem("ph","pH meter","pH मीटर","probe",[select("Solution","Lemon juice","Water","Strong acid","Weak acid","Strong base","Neutral salt","Weak base"),concentration],
 ([s,c])=>({"Concentration (M)":c,pH:[2.3,7,ionPH(c),-Math.log10(weak(c,1.8e-5)),ionPH(-c),7,14+Math.log10(weak(c,1.8e-5))][s],"Solution":s}));
chem("common","Common-ion vessel","सम आयन पात्र","vessel",[["Salt (M)",0.1,0,1,0.01],concentration,select("Type","Weak acid","Weak base")],
 ([salt,c,b])=>{const h=weak(c,1.8e-5,salt);return {"Salt (M)":salt,pH:b?14+Math.log10(h):-Math.log10(h),"Ionised (%)":100*h/c}});
chem("neutral","Titration flask","अनुमापन फ्लास्क","flask",[["Base (M)",0.1,0.01,0.2,0.01],["Acid (M)",0.1,0.01,0.2,0.01]],
 ([base,acid],get)=>{
 const v=amount(get),u=get("pipette")?.[0]??25;
 return {"Acid (mL)":v,pH:ionPH((v*acid-base*u)/(v+u)),"Excess acid (mmol)":v*acid-base*u};
 });
chem("equilibrium","Equilibrium cell","साम्य सेल","tube",[["Iron(III) (mM)",2,0.1,10,0.1],["Thiocyanate (mM)",2,0.1,10,0.1]],
 ([a,b])=>{const K=0.14,h=1+K*(a+b),x=2*K*a*b/(h+Math.sqrt(h*h-4*K*K*a*b));
 return {"Iron (mM)":a,"Complex (mM)":x,"Bound (%)":100*x/a,"Ligand (mM)":b}});
chem("hydration","Colour equilibrium","रंग साम्य","tube",[["Relative chloride",1,0,3,0.05],["Relative water",1,0.2,3,0.05]],
 ([c,w])=>({"Relative chloride":c,"Blue (%)":100*c**4/(c**4+w**6),"Relative water":w}));
chem("weigh","Electronic balance","इलेक्ट्रॉनिक तुला","balance",[mass,["Container (g)",12,1,50,1],select("Tare","On","Off")],
 ([m,c,t])=>({"Sample (g)":m,"Display (g)":m+c*t,"Container (g)":c}));
chem("standard","Volumetric flask","मापी फ्लास्क","flask",[select("Standard","Oxalic acid dihydrate","Sodium carbonate","Ferrous ammonium sulphate"),["Final volume (mL)",250,50,1000,25]],
 ([s,V],get)=>{const m=get("weigh")?.[0]??2;return {"Mass (g)":m,"Molarity (M)":m*1000/([126.07,105.99,392.14][s]*V),"Volume (mL)":V}});
chem("acidbase","Equivalent flask","तुल्यता फ्लास्क","flask",[select("Pair","Oxalic acid / NaOH","Carbonate / HCl"),["Standard (M)",0.05,0.01,0.08,0.005],["Unknown (M)",0.1,0.08,0.25,0.005]],
 ([s,c,u],get)=>{const v=amount(get),V=get("pipette")?.[0]??25;return {"Delivered (mL)":v,"Excess (mmol)":v*u-2*V*c,...(v?{"Estimate at end (M)":2*V*c/v}:{}),"Pair":s}});
chem("salt","Salt analysis rack","लवण विश्लेषण","tubes",[select("Sample","A","B","C","D"),select("Test","Flame","Anion","Cation")],
 ([s,t])=>({"Sample":s,"Test":t,"Evidence code":[[1,2,3,4],[5,6,7,5],[8,9,10,11]][t][s]}));
chem("element","Element test rack","तत्व परीक्षण","tubes",[select("Sample","A","B","C"),select("Screen","Nitrogen","Sulphur","Chlorine")],
 ([s,t])=>({"Sample":s,"Screen":t,"Positive (1=yes)":+(s===t)}));
chem("sol","Colloid vessel","कोलॉइड पात्र","vessel",[select("Dispersion","Starch","Hydroxide"),["Salt index",1,0,10,0.1]],
 ([s,c])=>({"Salt index":c,"Dispersed (%)":100*Math.exp(-(s?0.6:0.03)*c),"Type":s}));
chem("dialysis","Dialysis bag","अपोहन थैली","tube",[time,["Membrane rate (/min)",0.2,0.05,0.5,0.01]],
 ([t,k])=>({"Time (min)":t,"Small ions left (%)":100*Math.exp(-k*t),"Colloid left (%)":100}));
chem("emulsion","Emulsion column","पायस स्तंभ","tube",[time,select("Emulsifier","Absent","Present"),select("Oil","A","B")],
 ([t,e,o])=>({"Time (min)":t,"Separated (%)":100*(1-Math.exp(-(o?0.2:0.1)*t/(e?8:1))),"Emulsifier":e}));
chem("kinetics","Reaction clock","अभिक्रिया घड़ी","flask",[concentration,["Threshold",1,0.2,2,0.1]],
 ([c,threshold],get)=>{const T=thermal(get),rate=0.2*c*Math.exp(4500*(1/298.15-1/(T+273.15)));
 return {"Concentration (M)":c,"Rate (1/s)":rate,"Time (s)":threshold/rate,"Temperature (°C)":T}});
chem("enthalpy","Solution calorimeter","विलयन ऊष्मामापी","vessel",[select("Process","Dissolution","Neutralisation","Mixing"),["Amount (mmol)",10,1,50,1],["Solution mass (g)",100,50,200,1]],
 ([s,n,m],get)=>{const Q=n*[34.9,-57.1,-3][s];return {"Amount (mmol)":n,"Heat (J)":Q,"Final (°C)":thermal(get)-Q/(m*4.18),"ΔH (kJ/mol)":Q/n}});
chem("daniel","Zn–Cu cell","जस्ता–ताम्र सेल","cellPair",[["Zinc ions (M)",0.1,0.001,1,0.001],["Copper ions (M)",1,0.001,1,0.001]],
 ([zn,cu])=>({"log₁₀ Q":Math.log10(zn/cu),"EMF (V)":1.1-0.05916/2*Math.log10(zn/cu),"Q":zn/cu}));
chem("chrom","Chromatogram","वर्णलेख","chrom",[["Solvent front (cm)",8,1,12,0.1],select("Mixture","Pigments","Metal ions")],
 ([f,s])=>({"Front (cm)":f,"Spot A (cm)":f*(s?0.21:0.42),"Spot B (cm)":f*(s?0.62:0.85),"Rf A":s?0.21:0.42,"Rf B":s?0.62:0.85}));
chem("yield","Product balance","उत्पाद तुला","balance",[["Expected (g)",5,1,10,0.1],["Recovery (%)",80,10,100,1],["Impurity (g)",0,0,1,0.01]],
 ([m,p,x])=>({"Expected (g)":m,"Collected (g)":m*p/100+x,"Apparent yield (%)":p+100*x/m}));
chem("functional","Functional groups","क्रियात्मक समूह","tubes",[select("Sample","Alkene","Alcohol","Phenol","Aldehyde","Ketone","Acid","Amine"),select("Test","Unsaturation","Alcohol","Phenol","Carbonyl","Aldehyde","Acid","Amine")],
 ([s,t])=>({"Sample":s,"Test":t,"Positive (1=yes)":+([0,1,2,3,3,5,6][s]===t||(s===3&&t===4))}));
chem("food","Food sample tray","खाद्य नमूने","tubes",[select("Sample","Rice","Oil","Egg white","Water"),select("Test","Starch","Fat","Protein")],
 ([s,t])=>({"Sample":s,"Test":t,"Positive (1=yes)":+(s===t)}));
chem("redox","Permanganate flask","परमैंगनेट फ्लास्क","flask",[select("Standard","Oxalate","Iron(II)"),["Standard (M)",0.05,0.01,0.08,0.005],["Permanganate (M)",0.02,0.01,0.05,0.001]],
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
function experiment(chapter,title,hi,kit,method,methodHi,theory,question,answer,other,options={}){
 practical(subject,"Experiments",chapter,title,hi,kit,method,methodHi,theory,question,answer,other,{curve:true,...options});
}
const matter=(...args)=>experiment("Matter & measurement",...args), equilibrium=(...args)=>experiment("Equilibrium",...args), quantitative=(...args)=>experiment("Quantitative analysis",...args), tests=(...args)=>experiment("Qualitative analysis",...args);
matter("Glassware geometry","काँच उपकरण की ज्यामिति","glasswork vernier pro",
"Choose a task. Compare lengths, bend angles, tapers and cork openings using the virtual tube.","कार्य चुनकर नली की लंबाई, मोड़, संकरा सिरा और छिद्र का मिलान करें।","A = πd²/4","What happens when bore diameter halves?","Area falls to one quarter.","Area doubles.");
matter("Melting and boiling plateaus","गलन और क्वथन","phase thermometer",
"Choose ice or water and advance heat through the transition. Locate the plateau for a 10 g sample at 1 atm.","बर्फ या जल को चुनकर ऊष्मा बढ़ाएं। तापमान का स्थिर भाग खोजें।","Q = mL during a change of state","Why can temperature stay constant?","Energy changes the phase.","Heat capacity becomes zero.");
matter("Crystallisation","क्रिस्टलीकरण","crystal vessel thermometer",
"Compare two salts. Lower temperature and note how much can remain dissolved. Solubility curves are illustrative.","दो लवणों की तुलना करें। तापमान घटाकर शेष घुली मात्रा देखें।","Crystals = max(0, mass − capacity)","What promotes crystallisation in this model?","Lower solubility on cooling.","Unlimited solubility.");
equilibrium("pH and acid strength","pH और अम्ल की प्रबलता","ph paperPH vessel",
"Compare strong and weak acids at equal concentration, then test the other samples. Read the indicator colour.","समान सांद्रता पर प्रबल और दुर्बल अम्ल की तुलना करें और सूचक का रंग देखें।","pH = −log₁₀[H⁺]","Which acid gives more hydrogen ions at the same concentration?","The strong acid dissociates more fully.","The weak acid dissociates more fully.");
equilibrium("pH curve of a strong base","प्रबल क्षार का pH वक्र","neutral burette pipette paperPH",
"Adjust delivered acid volume. Take smaller increments near equivalence and plot pH against volume.","अम्ल का आयतन बदलें। तुल्यता के पास छोटे अंतराल पर pH अंकित करें।","[H⁺] − [OH⁻] = (caVa − cbVb)/(Va + Vb)","What is the ideal equivalence pH at 25 °C?","7 for a strong acid and strong base.","0 for every neutral solution.");
equilibrium("Common-ion effect","सम आयन प्रभाव","common paperPH",
"Increase common-ion concentration at fixed initial concentration. Compare weak acid and base ionisation.","सम आयन की सांद्रता बढ़ाकर दुर्बल अम्ल और क्षार का आयनन देखें।","Ka = x(csalt + x)/(c − x)","How does a common ion affect ionisation?","It suppresses ionisation.","It always doubles ionisation.");
equilibrium("Iron complex equilibrium","लौह संकुल साम्य","equilibrium dropper",
"Change one ion concentration at a time. Relate colour intensity to the modelled complex concentration.","एक बार में एक आयन की सांद्रता बदलकर रंग की तुलना करें।","K = [complex]/([Fe³⁺][SCN⁻])","Why can the colour deepen?","More coloured complex forms.","All the ions disappear.");
equilibrium("Hydrated complex colours","जलयोजित संकुल का रंग","hydration dropper",
"Change relative chloride and water levels. Compare the blue fraction in this simplified equilibrium.","क्लोराइड और जल का सापेक्ष स्तर बदलकर नीले अंश को देखें।","Blue / pink ∝ [Cl⁻]⁴/[H₂O]⁶","What does adding water favour?","The hydrated pink form.","Only the blue form.");
quantitative("Weighing and tare","तौल और तार भार","weigh vessel",
"Compare the displayed mass with tare on and off for the same sample.","एक ही नमूने के लिए पात्र भार हटाकर और जोड़कर तुलना करें।","Net = gross − tare","What does the tare key remove?","Container mass.","Sample mass.");
quantitative("Standard solutions","मानक विलयन","standard weigh",
"Choose a standard. Change the weighed mass at fixed final volume. Compare two solutes.","मानक चुनें। अंतिम आयतन नियत रखकर द्रव्यमान बदलें और मोलरता निकालें।","c = m/(MV) with V in L","Which volume enters molarity?","Total final solution volume.","Only the initial solvent volume.",{curve:false});
quantitative("Acid–base equivalence","अम्ल–क्षार तुल्यता","acidbase burette pipette",
"Select an acid–base pair. Vary the delivered volume until the displayed excess crosses zero. Compare endpoint estimates.","एक युग्म चुनें। आयतन बदलकर आधिक्य शून्य होने पर अनुमान लिखें।","2c₁V₁ = c₂V₂ for either listed pair","Why is there a factor of two?","The given standards exchange two protons per formula unit.","Volumes are measured in mL.");
function salt(){
tests("Identify a salt","लवण की पहचान","salt tubesHolder",
"Select an unknown. Record the flame, cation and anion evidence. Use all three signals to infer its identity.","अज्ञात चुनें। ज्वाला, धनायन और ऋणायन परीक्षण के संकेत लिखें।","A neutral salt has equal total positive and negative charge.","Why use more than one test?","Independent evidence reduces ambiguity.","Every ion gives the same flame.");
}
chem("tubesHolder","Test tube stand","परखनली स्टैंड","stand",[]);
salt();
tests("Element screening","तत्वों की पहचान","element tubesHolder",
"Compare the nitrogen, sulphur and chlorine signals for simulated unknowns. Record positives and negatives.","अज्ञात नमूनों के लिए नाइट्रोजन, सल्फर और क्लोरीन संकेतों की तुलना करें।","A positive test indicates the selected element in this model.","What is a negative control for?","Detecting false positives.","Forcing a positive result.");
subject="Chemistry XII";
const colloid=(...args)=>experiment("Surface chemistry",...args),rate=(...args)=>experiment("Kinetics",...args);
colloid("Colloid stability","कोलॉइड का स्थायित्व","sol vessel",
"Change salt level for each dispersion. Compare the fraction remaining dispersed.","दोनों परिक्षेपणों में लवण का स्तर बदलकर स्थायित्व देखें।","Dispersed fraction = exp(−kc) in this model","Which dispersion resists salt here?","Starch, with the smaller loss coefficient.","Both respond identically.");
colloid("Dialysis of a sol","सॉल का अपोहन","dialysis sol vessel",
"Advance time and compare the fraction of small ions and colloid retained.","समय बढ़ाकर शेष छोटे आयनों और कोलॉइड के अंशों की तुलना करें।","c/c₀ = exp(−kt)","Why do the colloidal particles remain?","They are larger than the membrane pores.","They are smaller than the ions.");
colloid("Emulsion stability","पायस का स्थायित्व","emulsion vessel",
"Compare separation over time with and without an emulsifier. Use the same oil.","एक ही तेल में पायसीकारक के साथ और बिना पृथक्करण देखें।","Separated fraction = 1 − exp(−kt)","What does an emulsifier do?","It slows separation in this model.","It increases the separation rate.");
rate("Temperature and reaction rate","तापमान और अभिक्रिया दर","kinetics thermometer watch",
"Vary temperature at constant concentration. Record time to the same threshold in this model clock.","सांद्रता नियत रखकर तापमान बदलें। समान सीमा तक का समय मापें।","k ∝ exp(−Ea/RT)","What does raising temperature do here?","It increases the rate constant.","It increases the activation energy.",{axes:["Temperature (°C)","Rate (1/s)"]});
rate("Concentration and the clock","सांद्रता और अभिक्रिया घड़ी","kinetics thermometer watch",
"Hold temperature steady. Double concentration and compare time to a fixed threshold.","तापमान नियत रखकर सांद्रता दोगुनी करें और समय की तुलना करें।","Rate = kc in this model","If concentration doubles, what happens to the clock time?","It halves at the same threshold.","It also doubles.",{curve:false});
experiment("Thermochemistry","Enthalpy by calorimetry","ऊष्मामिति से एन्थैल्पी","enthalpy thermometer",
"Choose dissolution, neutralisation or mixing. Compare model temperature changes for several amounts.","विघटन, उदासीनीकरण या मिश्रण चुनें। अलग मात्राओं पर ताप परिवर्तन देखें।","ΔH = −mcΔT/n","What sign describes exothermic enthalpy?","Negative because the system releases heat.","Positive because the solution warms.",{curve:false});
experiment("Electrochemistry","Daniell cell and concentration","डेनियल सेल और सांद्रता","daniel",
"Change zinc and copper ion concentrations separately at 25 °C. Plot voltage against log Q.","25 °C पर दोनों आयनों की सांद्रता अलग बदलें। log Q के विरुद्ध विभव देखें।","E = 1.10 − (0.05916/2) log₁₀ Q","What is E at Q = 1?","1.10 V, the standard potential.","0 V because log Q is zero.",{curve:false});
experiment("Separation","Paper chromatography","कागज़ वर्णलेखन","chrom scale vessel",
"Choose a mixture. Advance the solvent front. Compare distances and calculate both Rf values.","मिश्रण चुनें। विलायक की दूरी बदलकर दोनों Rf मान निकालें।","Rf = spot distance / solvent distance","Can a spot normally outrun the solvent front?","No, Rf is at most one.","Yes, Rf must exceed one.",{curve:false});
quantitative("Inorganic crystal yield","अकार्बनिक क्रिस्टल की उपज","yield crystal",
"Compare dry and impure sample masses. Explain any apparent yield above 100%.","शुष्क और अशुद्ध नमूनों की उपज की तुलना करें और अधिक उपज का कारण बताएं।","Yield (%) = 100 × actual / theoretical","Why might apparent yield exceed 100%?","Residual impurities add mass.","Matter has been created.");
quantitative("Organic product recovery","कार्बनिक उत्पाद की प्राप्ति","yield weigh",
"Vary recovery and residual mass. Compare measured yield with the expected mass in this virtual balance.","प्राप्ति और अशुद्धि बदलें। मापी उपज और अपेक्षित द्रव्यमान की तुलना करें।","Pure mass = collected − impurities","What does a recovery below 100% mean?","Some expected product was not recovered.","The balance has no units.");
tests("Functional group identification","क्रियात्मक समूह पहचान","functional tubesHolder",
"Compare screens for different groups. Use a second test to distinguish aldehyde from ketone.","समूहों के संकेतों की तुलना करें। ऐल्डिहाइड और कीटोन में अंतर के लिए दूसरा परीक्षण लें।","Aldehydes and ketones both contain a carbonyl group.","Which group can give both signals?","An aldehyde in the carbonyl and aldehyde tests.","A simple ketone in the aldehyde test.");
tests("Food constituents","खाद्य घटक","food tubesHolder",
"Compare starch, fat and protein indicators for each sample. Use water as a blank.","हर नमूने में स्टार्च, वसा और प्रोटीन के संकेत जांचें। जल को नियंत्रण रखें।","Compare each signal to the blank.","What does a blank reveal?","The background signal.","The nutritional value of a food.");
quantitative("Redox titration curve","ऑक्सीकरण अपचयन अनुमापन","redox burette pipette",
"Choose the reference. Adjust delivered volume towards zero excess and compare the calculated concentration at equivalence.","मानक चुनें। आधिक्य शून्य तक आयतन बदलें और तुल्यता पर सांद्रता निकालें।","5cV = z cₛVₛ with z = 2 or 1","Why does the factor z change?","The reference species exchange different numbers of electrons.","The volume unit changes.");
salt();

