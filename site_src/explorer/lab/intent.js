// A small supervised nearest-neighbour model. Each labelled clause is one
// training example. Token IDF favours subject terms, character trigrams make
// the classifier tolerant of spelling and inflection. No network is needed.
const examples={
 next:"what should i do next|help me get started|show me the steps|guide me through this experiment|how do i do this|give me a hint|क्या करूँ|आगे कैसे बढ़ूँ|मदद करें|प्रयोग कैसे करें|अगला कदम",
 setup:"check my setup|what is wrong with the circuit|why is record disabled|what mistake did i make|why won't it work|repair my wiring|is this connected properly|what equipment is missing|i can't take a reading|मेरी गलती क्या है|संयोजन जाँचें|काम क्यों नहीं कर रहा|दर्ज नहीं हो रहा|क्या कमी है",
 wire:"which terminal do i connect|how do i wire this|where should the leads go|connect ammeter and voltmeter|how to make connections|which pins|तार कहाँ लगाऊँ|सिरे कैसे जोड़ें|जोड़ना है|परिपथ के तार|कनेक्शन",
 graph:"how do i plot a graph|choose the axes|slope gradient intercept|linear fit|what should be on the x axis and y axis|best line|how do i get a straight line|ग्राफ कैसे बनाएं|ढाल और अंतःखंड|आलेख के अक्ष|ग्राफ़ की ढाल",
 theory:"what is the formula|explain the physics|explain theory|how do i calculate the result|derive the equation|what is the principle|tell me about ohm law|what does this mean|सिद्धांत बताएं|सूत्र क्या है|गणना कैसे करूँ|नियम समझाओ",
 trend:"what if i increase the voltage|predict what happens|what if i double the length|lower the resistance|decrease supply voltage|change the setting|what happens when i move the object|what if i halve it|increase voltage to 9|compare with a new value|क्या होगा अगर|दुगना करें|बढ़ाने पर|घटाने से|अनुमान लगाएं|बदलने पर क्या होगा",
 data:"interpret my readings|explain these numbers|what is the current reading|analyse my data|compare results|what value did i get|look at my observations|read my meter|मेरे माप समझाएं|मेरा परिणाम क्या है|प्रेक्षण का मान बताएं",
 calibration:"least count|how to calibrate|zero correction|how do i read the scale|is my meter accurate|parallax|why do the readings vary|realistic readings|uncertainty|अल्पतमांक|शून्य त्रुटि कैसे हटाएं|पैमाना कैसे पढ़ें|अंशांकन",
 error:"what are the precautions|sources of error|what affects accuracy|percentage error|how to avoid errors|how can i improve my result|त्रुटि के स्रोत|सावधानी|प्रतिशत त्रुटि|शुद्धता",
 viva:"quiz me|prepare for viva|ask a question|test me|give me an oral exam|oral question|मौखिक परीक्षा|सवाल पूछें|मुझसे प्रश्न पूछें",
 record:"why is the count not increasing|how many readings are needed|which value should i change|what should i vary|count duplicate|how do i record another observation|not enough readings|कितने माप लेने हैं|कौन सा मान बदलें|गिनती नहीं बढ़ रही",
 report:"how do i export|my practical file|download pdf|how to write a conclusion|where are my notes|practical notebook|csv|i want to save|प्रयोग फ़ाइल|पीडीएफ डाउनलोड|निष्कर्ष लिखना है|नोटबुक|सहेजना",
 equipment:"what does this instrument do|what is this part|how do i use the equipment|what is the purpose of a rheostat|how does this apparatus work|describe the selected instrument|उपकरण का उपयोग|यह क्या करता है|यह यंत्र कैसे काम करता है"
};
const common=new Set("a an the is it with are in to my of how this i me we do can what for you should have है यह का की के मैं क्या को हैं से करें".split(" "));
export const tokens=text=>(text.toLowerCase().normalize("NFKC").match(/[\p{L}\p{M}\d]+/gu)||[]).filter(w=>!common.has(w));
function features(text){
 const f=new Map();
 for(const word of tokens(text)){
   f.set(word,2.5);
   const padded="^"+word+"$";
   for(let i=0;i<=padded.length-3;i++)f.set("#"+padded.slice(i,i+3),.56);
 }
 return f;
}
export function classifier(labels){
 const rows=Object.entries(labels).flatMap(([intent,text])=>text.split("|").map(x=>[intent,features(x)]));
 const counts=new Map();
 for(const [,f] of rows)for(const k of f.keys())counts.set(k,(counts.get(k)||0)+1);
 function normalize(f){
   let norm=0;
   for(const [k,n] of f){
    const v=n*(1+Math.log((rows.length+1)/((counts.get(k)||0)+1)));
    f.set(k,v);norm+=v*v;
   }
   for(const [k,v] of f)f.set(k,v/Math.sqrt(norm));
   return f;
 }
 for(const [,f] of rows)normalize(f);
 return text=>{
   const query=normalize(features(text));
   const ranking=rows.map(([label,row])=>{
      let score=0;
      for(const [k,n] of row)score+=n*(query.get(k)||0);
      return {label,score};
   }).sort((a,b)=>b.score-a.score);
   const votes=new Map();
   for(const {label,score} of ranking.slice(0,4))votes.set(label,(votes.get(label)||0)+score**3);
   const label=[...votes].sort((a,b)=>b[1]-a[1])[0][0];
   return {label,confidence:ranking[0].score};
 };
}
export const recognise=classifier(examples);

