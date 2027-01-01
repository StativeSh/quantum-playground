import { apparatus, select, practical, courses } from "./stations.js";
const g=9.8, rad=Math.PI/180;
const mechanics="Mechanics", heat="Heat & fluids";
const mass=["Mass (g)",100,10,1000,10], angle=["Angle (°)",30,0,90,1], temp=["Temperature (°C)",25,0,95,1], time=["Time (s)",60,0,1200,5];
const load=get=>get("mass")?.[0]??1;
const gauge=get=>get("gauge")?.[0]??0.5;
const springLoad=get=>g*load(get);
const clock=get=>get("watch")?.[0]??20;
const bobPeriod=L=>2*Math.PI*Math.sqrt(L/100/g);
const body=(type,name,icon,settings,model)=>apparatus(type,name,mechanics,icon,settings,model);
const liquid=(type,name,icon,settings,model)=>apparatus(type,name,heat,icon,settings,model);

body("watch","Stopwatch","watch",[["Cycles",20,1,100,1]]);
body("caliperBody","Vernier sample","vessel",[
 select("Object","Beaker","Sphere","Cylinder"),["Depth / height (mm)",40,5,100,0.1]
],([shape,h],get)=>{
 const d=get("vernier")?.[0]??10;
 return {"Diameter (mm)":d,"Volume (mL)":Math.PI*d*d*(shape===1?d/6:h/4)/1000,"Depth / height (mm)":h};
});
body("sample","Wire & sheet","wire",[select("Specimen","Wire","Sheet")],([specimen],get)=>{
 const d=gauge(get);
 return {"Specimen (0=wire)":specimen,"Thickness (mm)":d,...(!specimen?{"Area (mm²)":Math.PI*d*d/4}:{})};
});
body("lamina","Irregular lamina","lamina",[["Full squares",72,1,200,1],["Half squares",16,0,60,1],["Grid step (mm)",5,1,10,1]],
 ([n,m,a],get)=>({"Area (cm²)":(n+m/2)*a*a/100,"Volume (cm³)":(n+m/2)*a*a*gauge(get)/1000,"Thickness (mm)":gauge(get)}));
body("surface","Spherical surface","convex",[],(_,get)=>{
 const [l,h]=get("spher")??[3,0.375];
 return {"Sag (mm)":h,"Radius (cm)":10*l*l/(6*h)+h/20,"Spacing (cm)":l};
});
body("balance","Beam balance","balance",[select("Object","A","B"),["Counterweight (g)",50,0,200,0.1]],
 ([sample,counter])=>({"Counterweight (g)":counter,"Imbalance (g)":[50,82.4][sample]-counter,"Object (0=A)":sample}));
body("forceBoard","Force board","vectors",[["Pull P (N)",3,0.5,10,0.1],["Pull Q (N)",4,0.5,10,0.1],["Included angle (°)",90,0,180,1]],
 ([p,q,a])=>({"Angle (°)":a,"Weight (N)":Math.sqrt(Math.max(0,p*p+q*q+2*p*q*Math.cos(a*rad))),"P (N)":p,"Q (N)":q}));
body("pendulum","Simple pendulum","pendulum",[["Length (cm)",98,10,200,1],mass,["Amplitude (°)",5,1,10,1]],
 ([l,m],get)=>({"Length (m)":l/100,"T² (s²)":bobPeriod(l)**2,"Period (s)":bobPeriod(l),"Mass (g)":m,"Elapsed (s)":bobPeriod(l)*clock(get)}));
body("friction","Friction block","block",[["Static friction μ",0.35,0.05,0.9,0.01],mass],
 ([mu,m],get)=>{const normal=g*(m/1000+load(get));return {"Normal (N)":normal,"Limiting force (N)":mu*normal,"Coefficient":mu}});
body("incline","Inclined plane","incline",[angle,mass],
 ([a,m])=>({"sin θ":Math.sin(a*rad),"Downhill force (N)":m*g*Math.sin(a*rad)/1000,"Angle (°)":a,"Normal (N)":m*g*Math.cos(a*rad)/1000}));
body("paperScale","Paper scale","scale",[["Length (cm)",10,1,50,1],["Divisions",50,1,100,1]],
 ([l,n])=>({"Divisions":n,"Least count (cm)":l/n,"Length (cm)":l}));
body("pivot","Knife edge","balance",[["Load arm (cm)",20,1,50,1],["Other arm (cm)",40,1,50,1]],
 ([a,b],get)=>({"Load arm (cm)":a,"Balanced mass (g)":load(get)*1000*a/b,"Moment (N m)":springLoad(get)*a/100}));
body("data","Plotting card","grid",[["X",1,0,50,0.1],["Y",3,0,100,0.1],["Uncertainty ±",0.2,0.01,10,0.01]],
 ([x,y,dy])=>({X:x,Y:y,"Error ±":dy}));
body("roller","Roller","wheel",[["Rolling coefficient",0.02,0.001,0.2,0.001],mass],
 ([mu,m],get)=>({"Normal (N)":g*(m/1000+load(get)),"Rolling force (N)":g*(m/1000+load(get))*mu}));
body("launcher","Projectile launcher","launcher",[angle,["Launch speed (m/s)",10,1,40,0.5]],
 ([a,v])=>({"Angle (°)":a,"Range (m)":v*v*Math.sin(2*a*rad)/g,"Flight time (s)":2*v*Math.sin(a*rad)/g}));
body("doubleRamp","Double incline","ramp",[["Drop height (cm)",30,1,100,1],["Energy loss (%)",0,0,90,1],mass],
 ([h,loss,m])=>({"Drop (cm)":h,"Return height (cm)":h*(1-loss/100),"Initial PE (J)":m*g*h/1e5,"Final PE (J)":m*g*h*(1-loss/100)/1e5}));
body("damping","Damped pendulum","pendulum",[time,["Initial amplitude (cm)",8,2,15,0.5],["Decay rate (/s)",0.01,0,0.1,0.001]],
 ([t,A,k])=>({"Time (s)":t,"Amplitude² (cm²)":A*A*Math.exp(-2*k*t),"Amplitude (cm)":A*Math.exp(-k*t)}));
body("elastic","Searle’s apparatus","elastic",[["Wire length (m)",2,0.5,4,0.1],["Modulus (GPa)",200,60,250,1]],
 ([l,E],get)=>{
   const stress=springLoad(get)/(Math.PI*gauge(get)**2/4);
   return {"Stress (MPa)":stress,"Strain":stress/(1000*E),"Extension (mm)":stress*l/E,"Load (N)":springLoad(get)};
 });
body("spring","Helical spring","spring",[["Spring constant (N/m)",100,10,500,1]],
 ([k],get)=>({"Extension (m)":springLoad(get)/k,"Load (N)":springLoad(get),"Elastic energy (J)":springLoad(get)**2/(2*k)}));
liquid("gas","Boyle’s tube","syringe",[["Volume (mL)",50,10,100,1],temp],
 ([v,t])=>({"1/V (mL⁻¹)":1/v,"Pressure (kPa)":101.325*50*(t+273.15)/(298.15*v),"Volume (mL)":v}));
liquid("capillary","Capillary tube","tube",[["Radius (mm)",0.5,0.1,2,0.01],["Contact angle (°)",0,0,80,1]],
 ([r,a],get)=>{
   const concentration=get("detergent")?.[0]??0;
   const S=0.03+0.042*Math.exp(-concentration);
   return {"1/r (mm⁻¹)":1/r,"Rise (mm)":2*S*Math.cos(a*rad)*1000/(g*r),"Surface tension (mN/m)":S*1000,"Detergent (%)":concentration};
 });
liquid("viscous","Viscosity column","tube",[["Sphere radius (mm)",1,0.2,1.5,0.1],["Viscosity (Pa s)",1.5,1,4,0.1],["Distance (cm)",20,5,40,1]],
 ([r,eta,d])=>{const v=2*r*r*1e-6*(7800-1260)*g/(9*eta);return {"Radius² (mm²)":r*r,"Terminal speed (m/s)":v,"Fall time (s)":d/(100*v)}});
liquid("cool","Cooling bath","vessel",[time,["Initial (°C)",80,40,95,1],["Ambient (°C)",25,5,35,1],["Cooling rate (/min)",0.1,0.02,0.4,0.01]],
 ([t,T,A,k])=>({"Time (s)":t,"Temperature (°C)":A+(T-A)*Math.exp(-k*t/60),"Excess (°C)":(T-A)*Math.exp(-k*t/60)}));
liquid("mix","Calorimeter","vessel",[mass,["Water mass (g)",100,50,500,10],["Solid (°C)",90,50,95,1],["Water (°C)",25,5,40,1],select("Solid","Copper","Aluminium","Iron")],
 ([m,w,t,T,s])=>{const c=[385,900,450][s],equilibrium=(m*c*t+w*4180*T)/(m*c+w*4180);
 return {"Solid mass (g)":m,"Final (°C)":equilibrium,"Specific heat (J/kg K)":w*4180*(equilibrium-T)/(m*(t-equilibrium))}});
body("fork","Tuning fork","fork",[["Frequency (Hz)",100,50,1000,1]],([freq],get)=>{
 const [L,mu]=get("sono")??[50,0.98],f=0.5*Math.sqrt(springLoad(get)*1000/mu)/(L/100);
 return {"1/L (m⁻¹)":100/L,"Frequency (Hz)":f,"L (cm)":L,"√T (√N)":Math.sqrt(springLoad(get)),"Fork (Hz)":freq,"Amplitude":1/Math.hypot(1,(freq-f)/2)};
});
body("resonance","Resonance tube","tube",[temp,["Tube radius (cm)",1.5,0.5,3,0.1]],
 ([t,r],get)=>{const f=get("fork")?.[0]??512,v=331.3+0.606*t,d=v/(4*f),e=0.006*r;
 return {"Frequency (Hz)":f,"1st length (m)":d-e,"2nd length (m)":3*d-e,"Sound speed (m/s)":v}});
liquid("wax","Wax bath","vessel",[time],
 ([t])=>({"Time (s)":t,"Temperature (°C)":t<200?80-t/10:t<500?60:25+35*Math.exp(-(t-500)/300),"Solid (%)":Math.min(100,Math.max(0,(t-200)/3))}));
liquid("strip","Bimetallic strip","strip",[temp,["Length (cm)",15,5,25,1]],
 ([t,l])=>({"Temperature (°C)":t,"Deflection (mm)":1.5*8e-6*(t-20)*(l*10)**2/(2*1.5)}));
liquid("expansion","Expansion flask","flask",[temp,["Initial volume (mL)",100,50,250,10]],
 ([t,V])=>({"Temperature (°C)":t,"Apparent volume (mL)":V*(1+0.00018*(t-20))}));
liquid("detergent","Detergent","bottle",[["Detergent (%)",1,0,5,0.1]]);
liquid("heating","Heat-loss vessel","vessel",[["Exposed area (cm²)",100,20,200,5],["Excess (°C)",40,1,70,1],select("Surface","Polished","Blackened")],
 ([A,T,s])=>({"Area (cm²)":A,"Heat loss (W)":(s?13:8)*A*T/1e4,"Excess (°C)":T}));
body("flex","Loaded beam","scale",[["Span (cm)",50,20,100,1],select("Support","Clamped end","Simply supported centre")],
 ([l,s],get)=>({"Load (N)":springLoad(get),"Depression (mm)":1000*springLoad(get)*(l/100)**3/((s?48:3)*40),"Span (cm)":l}));
liquid("venturi","Venturi tube","venturi",[["Inlet speed (m/s)",1,0.1,3,0.1],["Area ratio",2,1,4,0.1]],
 ([v,r])=>({"Throat speed (m/s)":r*v,"Pressure drop (Pa)":500*v*v*(r*r-1),"Inlet (m/s)":v}));

const first=courses.length;
let section="A · Experiments";
const lab=(chapter,...args)=>practical("Physics XI",section,chapter,...args);
const measure=(...args)=>lab("Measurement",...args),motion=(...args)=>lab("Mechanics",...args),thermal=(...args)=>lab("Heat & fluids",...args),waves=(...args)=>lab("Oscillations & sound",...args);
measure("Vernier callipers and volume","caliperBody vernier",
"Select a sample. Set the jaw opening for each diameter and the depth for the beaker. Convert mm³ to mL.","V = πd²h/4 (cylinder), πd³/6 (sphere)","Which jaws measure the inner diameter?","The small inside jaws touch the inner walls.","The large outside jaws.");
measure("Wire diameter and sheet thickness","sample gauge",
"Use the screw gauge at three positions. Switch between wire and sheet. Check the zero before each series.","Reading = main scale + circular divisions × least count","What is least count?","Pitch divided by divisions per turn.","Pitch multiplied by the number of divisions.");
measure("Volume of an irregular lamina","lamina gauge graph",
"Count squares covered by the outline. Measure thickness at several points and use the mean.","V = (N + n/2)a²t","Why count half squares?","They approximate the area at the boundary.","They measure thickness.");
measure("Radius with a spherometer","surface spher",
"Note the leg spacing. Change the central sag and calculate radius in cm. Keep the feet level.","R = l²/(6h) + h/2","What is h?","The difference in readings on curved and plane surfaces.","The distance between two feet.");
measure("Mass by beam balance","balance mass",
"Select A or B and adjust counterweight until the imbalance vanishes. Record each balance point.","m₁gL = m₂gL","Why must the arms be equal?","Equal masses then give equal moments.","To make gravity vanish.",{minimum:2});
motion("Parallelogram of forces","forceBoard pulley mass pro",
"Change the included angle between two pulls. Compare the resultant with the balancing weight.","W² = P² + Q² + 2PQ cos θ","What balances the resultant?","An equal and opposite force.","A perpendicular force of equal magnitude.");
waves("Length of a seconds pendulum","pendulum watch stand scale",
"Time 20 small oscillations at each length. Plot T² against length and find L for T = 2 s.","T² = 4π²L/g","What is the period of a seconds pendulum?","Two seconds for a full cycle.","One second for a full cycle.");
waves("Pendulum period and bob mass","pendulum watch stand",
"Keep length and amplitude fixed. Compare at least three masses using the same number of cycles.","T = 2π√(L/g)","Why is period independent of bob mass?","Mass cancels between inertia and the restoring force.","The bob has no inertia.",{axes:["Mass (g)","Period (s)"]});
motion("Limiting friction","friction mass scale",
"Change the slotted load. Plot limiting force against normal reaction on the same surface.","F = μN","What is the slope of F against N?","The static friction coefficient.","The mass of the block.");
motion("Force down an incline","incline roller pro",
"Set the inclination from zero upwards. Plot the component along the plane against sin θ.","F = mg sin θ","What is the force along a horizontal plane from gravity?","Zero because sin 0° is zero.","The full weight.");
section="A · Activities";
measure("Make a paper scale","paperScale scale",
"Choose a strip length. Change the division count to obtain 0.2 cm and 0.5 cm per division.","LC = L/N","How do you halve least count at fixed length?","Double the number of divisions.","Halve the number of divisions.");
motion("Mass by moments","pivot mass scale",
"Balance a known load at different arms. Infer the mass on the other side.","m₁d₁ = m₂d₂","Where is the moment of a force zero?","When its line of action passes through the pivot.","At the longest lever arm.");
measure("Graph with error bars","data graph",
"Enter X, Y and uncertainty for each point. Inspect the vertical error bars in Notebook.","Y ± ΔY","What do the bars represent?","A stated range of measurement uncertainty.","The full range of the axes.",{minimum:3});
motion("Rolling resistance","roller mass",
"Change the load and compare rolling force with normal reaction.","Fᵣ = μᵣ N","Where does rolling resistance originate?","Energy is dissipated in contact deformation.","From an extra propulsive force.");
motion("Projectile range","launcher pro scale",
"Set the angle at fixed speed. Compare complementary angles and find the maximum range on level ground.","R = u² sin(2θ)/g","Which angle gives maximum range at equal heights without drag?","45° because sin 90° is one.","90° gives maximum horizontal range.",{curve:true});
motion("Energy on a double incline","doubleRamp mass scale",
"Vary the release height. Start with zero loss, then add a loss and compare the return height.","mgh₂ = mgh₁ − E loss","How high can an ideal roller return?","Its original height, by conservation of energy.","Twice the release height.");
waves("Energy loss in a pendulum","damping watch stand",
"Advance time. Plot amplitude squared against time for a fixed damping rate.","A² = A₀² exp(−2kt)","Why plot amplitude squared?","Small-oscillation energy is proportional to A².","Energy is inversely proportional to A².",{curve:true});
section="B · Experiments";
motion("Young’s modulus","elastic gauge mass scale",
"Measure diameter. Change load in small steps and calculate stress divided by strain.","Y = FL/(AΔL)","What must the wire stay below?","The elastic limit so deformation is reversible.","The boiling point alone.");
motion("Spring constant","spring mass stand scale",
"Increase the slotted load and record extension. Fit load against extension within the elastic region.","F = kx","What does the slope give?","The spring constant in N/m.","Acceleration in m/s².");
thermal("Boyle’s law","gas",
"Compress the air at constant temperature. Plot pressure against volume and reciprocal volume.","PV = constant","What must remain constant?","Gas amount and temperature.","Pressure throughout the experiment.");
thermal("Surface tension by capillary rise","capillary vessel scale",
"Compare different capillary radii at constant contact angle. Read the height to the meniscus.","S = ρgrh/(2 cos θ)","Which tube gives the greatest rise?","The narrowest clean tube.","The widest tube.");
thermal("Viscosity from terminal speed","viscous watch scale",
"Time a small steel sphere over a known distance after steady speed is reached. Vary its radius.","v = 2r²(ρs − ρf)g/(9η)","Why wait for terminal velocity?","Drag then balances the effective weight.","Drag is then zero.");
thermal("Newton’s law of cooling","cool watch thermometer",
"Take readings at equal time intervals. Compare temperature excess with ambient temperature.","T − T₀ = (Ti − T₀) exp(−kt)","What happens to cooling near room temperature?","Its rate decreases as the temperature difference falls.","The rate stays constant.",{curve:true});
thermal("Specific heat by mixtures","mix thermometer balance",
"Choose a metal and change its mass. Record the common final temperature in an insulated vessel.","mc(Ts − Tf) = Mw cw(Tf − Tw)","Why insulate the vessel?","To minimise heat transfer to the room.","To prevent equilibrium.");
waves("String frequency and length","fork sono mass supports pulley",
"Keep tension fixed. Adjust length and match the fork to resonance. Plot f against 1/L.","f = √(T/μ)/(2L)","What happens if length doubles?","The frequency halves at constant tension.","The frequency doubles.");
waves("String length and tension","fork sono mass supports pulley",
"Keep the fork at 100 Hz. Change load, then tune length to maximum amplitude. Plot L against √T.","L = √(T/μ)/(2f)","What happens when tension quadruples?","Resonant length doubles at a fixed frequency.","Length quadruples.",{axes:["√T (√N)","L (cm)"]});
waves("Speed of sound by resonance","resonance fork thermometer",
"Compare the first two resonance lengths for several forks. Use the difference to cancel end correction.","v = 2f(L₂ − L₁)","Why take two positions?","A common end correction cancels.","The frequency cancels.",{settings:{1:[512]}});
section="B · Activities";
thermal("Cooling molten wax","wax watch thermometer",
"Advance time across the freezing interval. Locate the plateau in the cooling curve.","Q = mL","What is released on the plateau?","Latent heat during solidification.","No energy.",{curve:true});
thermal("Bimetallic strip","strip thermometer",
"Raise the temperature and watch the deflection. Compare strips of different lengths.","Curvature ∝ (α₁ − α₂)ΔT","Why does a strip bend?","Its metals expand by different amounts.","Both expand equally.");
thermal("Apparent liquid expansion","expansion thermometer",
"Change temperature and record liquid volume relative to the glass vessel.","ΔV = V₀(βliquid − βglass)ΔT","Why is the expansion apparent?","The container expands too.","Only the glass changes mass.");
thermal("Detergent and surface tension","capillary detergent vessel",
"Use the same capillary. Compare the rise in pure water and at increasing detergent concentrations.","h ∝ S at fixed radius and contact angle","What does detergent do?","It lowers surface tension and capillary rise.","It always raises surface tension.",{axes:["Detergent (%)","Rise (mm)"],curve:true});
thermal("Factors affecting heat loss","heating thermometer",
"Change area or surface finish, one at a time. Compare the rates for the same excess temperature.","Rate ≈ hAΔT","What happens if exposed area doubles?","The model predicts twice the heat loss rate.","The rate halves.");
motion("Bending of a metre scale","flex mass clamp",
"Change the load for each support type. Keep the span fixed and compare deflections.","δ = FL³/(3EI) or FL³/(48EI)","Which arrangement bends more at the same span?","The cantilever in this model.","The simply supported beam.");
thermal("Pressure and fluid speed","venturi vessel",
"Change the inlet speed. Compare speed and static pressure at the throat of a level tube.","Δp = ρ(v₂² − v₁²)/2","What happens at a narrow throat?","Speed rises and static pressure falls.","Both speed and static pressure rise.");

// The accessible list uses the same controls and models with explicit prompts.
section="Accessible practicals";
for(const [id,title,settings] of [
 [0,"Outside diameter",{0:[1]}],[0,"Beaker capacity",{}],
 [1,"Wire diameter",{0:[0]}],[1,"Sheet thickness",{0:[1]}],
 [4],[5],[6],[18],[24],[25],[26]
]){
 const l=courses[first+id];
 courses.push({...l,title:title||l.title,settings:settings??l.settings,section});
}

