import { $,tr,modal,show,content,action,notify,download } from "./ui.js";
import { cleanSnapshot,newId,limit,toCode,fromCode } from "./transfer.js";

// No signalling server or relay. Partners exchange WebRTC session descriptions
// manually, or use a short-lived BroadcastChannel in two tabs on the same device.
const together=tr("Work together","साथ में काम करें");
const privacy=tr("The host shares the current bench, settings, readings and notes. Saved labs and teacher records stay private. Only share codes with your partner.","आयोजक की मेज़, सेटिंग, माप व नोट्स साझा होंगे। सहेजे प्रयोग और कक्षा अभिलेख निजी रहेंगे। कोड केवल साथी को दें।");
const bad=tr("Check the code and try again.","कोड जाँचें और फिर प्रयास करें।");
const restricted=tr("This browser could not offer a local connection. Try two tabs or pass a bench file.","इस ब्राउज़र में स्थानीय कनेक्शन उपलब्ध नहीं है। दो टैब या मेज़ फ़ाइल का उपयोग करें।");
const network=tr("Use the same Wi-Fi or local network. Codes contain network connection details. Direct connections may be blocked on some networks. There is no relay.","एक ही वाई-फ़ाई या स्थानीय नेटवर्क पर रहें। कोड में नेटवर्क जानकारी है। कुछ नेटवर्क सीधे कनेक्शन रोकते हैं। कोई रिले नहीं है।");

function box(id,label,readOnly=false){
 const wrap=document.createElement("label");
 const field=document.createElement("textarea");
 field.id=id;field.rows=3;field.readOnly=readOnly;field.maxLength=50000;
 field.autocomplete="off";field.spellcheck=false;
 wrap.append(label,field);content.append(wrap);
 if(readOnly)action(content,tr("Copy code","कोड कॉपी करें"),async e=>{
    field.select();
    try{await navigator.clipboard.writeText(field.value);e.target.textContent=tr("Copied","कॉपी हुआ")}
    catch{e.target.textContent=tr("Code selected. Use Copy.","कोड चुना है। कॉपी करें।")}
 });
 return field;
}
function message(str,cls="hint"){
 const p=document.createElement("p");p.className=cls;p.textContent=str;content.append(p);
 return p;
}
async function signal(pc,description){
 await pc.setLocalDescription(description);
 if(pc.iceGatheringState!=="complete")await new Promise(resolve=>{
   const finish=()=>{clearTimeout(timer);pc.onicegatheringstatechange=null;resolve()};
   const timer=setTimeout(finish,7000);
   pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==="complete")finish()};
 });
 const {type,sdp}=pc.localDescription;
 if(!/^a=candidate:/m.test(sdp))throw new Error("No usable ICE candidates");
 return toCode({type,sdp});
}
function parse(code,type){
 const d=fromCode(code.trim());
 if(d.type!==type||typeof d.sdp!=="string"||!/^v=0/.test(d.sdp)||/^m=(audio|video)/m.test(d.sdp))throw Error();
 return {type,sdp:d.sdp};
}

export function setupPairing({current,begin,load,finish,update,saveCopy,importCopy}){
 let channel,pc,session,handshake,timeout,heartbeat,lastSeen;
 let peer="",me="",last="",buffer="",queued,tick;
 const connected=()=>!!session?.connected;
 function cleanup(){
   clearTimeout(timeout);clearInterval(heartbeat);clearTimeout(tick);tick=null;queued=null;handshake=null;
   if(channel){channel.onclose=channel.onerror=channel.onmessage=null;channel.close();channel=null}
   if(pc){pc.onconnectionstatechange=null;pc.close();pc=null}
   peer=me=last=buffer="";
 }
 modal.addEventListener("close",()=>{if(!modal.open&&!connected())cleanup()});
 function close(remote=false){
    if(!connected()){cleanup();return}
    const copy=current();
    if(!remote)try{send({kind:"leave"})}catch{}
    session.connected=false;
    session=null;cleanup();modal.close();finish();
    show(tr("Shared session ended","साझा सत्र समाप्त"),"classView");
    message(tr("Your previous bench is back. You can also save a separate copy of the shared work in Saved labs.","आपकी पिछली मेज़ लौट आई। चाहें तो साझा काम की अलग प्रति सहेजें।"));
    action(content,tr("Save shared copy","साझा प्रति सहेजें"),()=>{saveCopy(copy);modal.close()},"primary").id="keepShared";
    action(content,tr("Close","बंद करें"),()=>modal.close());
 }
 function send(packet){
   const data=JSON.stringify(packet);
   if(data.length>limit)throw Error();
   if(me)channel.postMessage({me,to:peer,data});
   else{
     // Keep individual SCTP messages below even conservative 16 KiB limits.
     if(channel.readyState!=="open"||channel.bufferedAmount>4*limit)throw Error();
     for(let i=0;i<data.length;){
       let end=Math.min(i+3800,data.length);
       if(end<data.length&&/[\uD800-\uDBFF]/.test(data[end-1]))end--;
       channel.send((end<data.length?"+":".")+data.slice(i,end));
       i=end;
     }
   }
 }
 function sync(snapshot){
   if(!session?.driver)return;
   queued=snapshot;
   if(tick)return;
   tick=setTimeout(()=>{
     tick=null;
     if(!queued||!session?.driver)return;
     const next=JSON.stringify(queued);
     if(next===last)return;
     try{
       send({kind:"bench",snapshot:queued,turn:session.turn});last=next;
     }catch{close(true)}
   },65);
 }
 function pass(){
   if(!session?.driver)return;
   try{
     send({kind:"pass",snapshot:current(),turn:session.turn});
     session.turn++;session.driver=false;session.request=false;queued=null;last="";
     modal.close();refresh();
   }catch{close(true)}
 }
 function ask(){
   if(!session||session.driver)return;
   try{
     send({kind:"request",turn:session.turn});
     session.request=true;refresh();
   }catch{close(true)}
 }
 function refresh(){
   const bar=$("session");bar.hidden=false;bar.replaceChildren();
   const text=document.createElement("span");
   text.textContent=session.driver?(session.request?tr("Partner requests control","साथी ने नियंत्रण माँगा"):tr("Live · Your turn","लाइव · आपकी बारी")):tr("Live · Partner’s turn","लाइव · साथी की बारी");
   bar.append(text);
   if(session.driver)action(bar,tr("Pass control","नियंत्रण दें"),pass,"primary").id="passControl";
   else action(bar,session.request?tr("Requested","अनुरोध भेजा"):tr("Request control","नियंत्रण माँगें"),ask).disabled=session.request;
   action(bar,tr("Leave","बाहर जाएं"),()=>close()).id="leaveRoom";
   update();
 }
 function start(driver,data){
    clearTimeout(timeout);handshake=null;
    session={connected:true,driver,turn:0,sync};
    begin(session);
    if(data)load(data);
    refresh();
    modal.close();
    lastSeen=Date.now();
    heartbeat=setInterval(()=>{
      if(Date.now()-lastSeen>90000){close(true);return}
      try{send({kind:"ping"})}catch{close(true)}
    },12000);
 }
 function receive(raw){
   try{
     if(typeof raw!=="string"||raw.length>limit)throw Error();
     const p=JSON.parse(raw);
     if(!connected()){
       if(handshake==="host"&&p.kind==="hello"){
         const snapshot=current();
         cleanSnapshot(snapshot);
         send({kind:"welcome",snapshot});
         start(true);
       }else if(handshake==="guest"&&p.kind==="welcome")start(false,cleanSnapshot(p.snapshot));
       return;
     }
     lastSeen=Date.now();
     if(p.kind==="leave")return close(true);
     if(p.kind==="ping"||p.turn!==session.turn)return;
     if(p.kind==="request"&&session.driver){
       session.request=true;
       notify(tr("Your partner wants a turn.","साथी ने बारी माँगी है।"));refresh();
     }
     if(!session.driver&&(p.kind==="bench"||p.kind==="pass")){
       const snapshot=cleanSnapshot(p.snapshot);
       if(snapshot.index!==current().index||snapshot.guided!==current().guided)throw Error();
       load(snapshot);
       if(p.kind==="pass"){
         modal.close();session.turn++;session.driver=true;session.request=false;
         refresh();
       }
     }
   }catch{
      if(connected())close(true);
      else fail(bad);
   }
 }
 function fail(reason){
    cleanup();
    if(!modal.open)return;
    show(together,"classView");
    message(reason,"error");action(content,tr("Try again","फिर प्रयास करें"),open);
 }
 function wait(){
   clearTimeout(timeout);
   timeout=setTimeout(()=>fail(tr("No connection. Check that both students are on the same network and exchange fresh codes.","कनेक्शन नहीं हुआ। एक ही नेटवर्क पर रहकर नए कोड साझा करें।")),120000);
 }
 function tabs(host){
    show(together,"classView");message(privacy);
    message(tr("Open a second tab in the same browser and choose Classroom → Work together → Join a tab.","इसी ब्राउज़र में दूसरा टैब खोलें और कक्षा → साथ में काम करें → टैब से जुड़ें चुनें।"));
    const code=box("roomCode",tr("Pairing code","जोड़ने का कोड"),host);
    const status=message("");
    function join(value){
      if(!/^[a-f0-9]{12}$/.test(value)){status.textContent=bad;return}
      cleanup();
      me=newId();handshake=host?"host":"guest";
      channel=new BroadcastChannel("lab-"+value);
      channel.onmessage=({data})=>{
         if(!data||typeof data.me!=="string"||data.me===me||data.to&&data.to!==me||peer&&peer!==data.me)return;
         if(!peer)peer=data.me;
         receive(data.data);
      };
      status.textContent=tr("Waiting for a partner…","साथी की प्रतीक्षा है…");
      if(!host)send({kind:"hello"});
      wait();
    }
    if(host){code.value=newId().slice(0,12);join(code.value)}
    else action(content,tr("Join","जुड़ें"),()=>join(code.value.trim().toLowerCase()),"primary").id="joinRoom";
 }
 function attach(pipe,host){
    channel=pipe;
    pipe.onopen=()=>{if(!host)send({kind:"hello"})};
    pipe.onmessage=e=>{
       const value=e.data;
       if(typeof value!=="string"||buffer.length+value.length>limit+1||!["+", "."].includes(value[0]))return close(true);
       buffer+=value.slice(1);
       if(value[0]==="."){const data=buffer;buffer="";receive(data)}
    };
    pipe.onerror=pipe.onclose=()=>connected()?close(true):fail(network);
 }
 function connection(host){
    cleanup();handshake=host?"host":"guest";
    const conn=pc=new RTCPeerConnection({iceServers:[]});
    pc.onconnectionstatechange=()=>{
      if(conn===pc&&conn.connectionState==="failed")connected()?close(true):fail(network);
    };
    if(host)attach(pc.createDataChannel("bench"),true);
    else pc.ondatachannel=e=>{if(!channel&&e.channel.label==="bench")attach(e.channel,false)};
    wait();
    return conn;
 }
 async function hostRTC(){
    show(tr("Host a shared bench","साझा मेज़ बनाएं"),"classView");message(network);
    const info=message(tr("Preparing connection…","कनेक्शन तैयार हो रहा है…"));
    try{
      const conn=connection(true);
      const offer=await signal(conn,await conn.createOffer());
      if(conn!==pc)return;
      info.textContent=tr("1. Give this invitation to your partner.","1. साथी को यह निमंत्रण दें।");
      box("offer",tr("Invitation","निमंत्रण"),true).value=offer;
      const answer=box("answer",tr("2. Paste your partner’s reply here.","2. साथी का उत्तर यहाँ चिपकाएं।"));
      const status=message("");
      action(content,tr("Connect","जोड़ें"),async e=>{
         const b=e.currentTarget;
         try{
           b.disabled=true;
           await conn.setRemoteDescription(parse(answer.value,"answer"));
           status.textContent=tr("Connecting…","जोड़ रहे हैं…");
         }catch{status.textContent=bad;b.disabled=false}
      },"primary").id="connectRoom";
    }catch{if(info.isConnected)fail(restricted)}
 }
 function joinRTC(){
    show(tr("Join a shared bench","साझा मेज़ से जुड़ें"),"classView");message(network);
    const offer=box("offer",tr("Paste the host’s invitation","आयोजक का निमंत्रण चिपकाएं"));
    const status=message("");
    action(content,tr("Create reply","उत्तर बनाएं"),async e=>{
       const b=e.currentTarget;
       try{
         b.disabled=true;
         const conn=connection(false);
         await conn.setRemoteDescription(parse(offer.value,"offer"));
         const answer=await signal(conn,await conn.createAnswer());
         if(conn!==pc)return;
         status.textContent=tr("Send this reply back to your host and keep this page open.","उत्तर आयोजक को भेजें। यह पृष्ठ खुला रखें।");
         box("answer",tr("Reply","उत्तर"),true).value=answer;b.remove();
       }catch(e){status.textContent=e.message==="No usable ICE candidates"?restricted:bad;b.disabled=false;cleanup()}
    },"primary").id="makeAnswer";
 }
 function handoff(){
    show(tr("Pass a bench file","मेज़ फ़ाइल साझा करें"),"classView");
    message(tr("Take turns offline. Download a copy and send it to your partner. They can open it here, change the setup and pass it back. Check your notes before sharing.","ऑफ़लाइन काम करने के लिए मेज़ की प्रति डाउनलोड कर साथी को दें। वे यहाँ फ़ाइल खोलकर बदलाव कर वापस दे सकते हैं। साझा करने से पहले नोट्स जाँचें।"));
    const status=message("","error");
    action(content,tr("Download bench","मेज़ डाउनलोड करें"),()=>{
      try{
        const data={type:"lab-bench-1",snapshot:cleanSnapshot(current())};
        const blob=new Blob([JSON.stringify(data)],{type:"application/json"});
        if(blob.size>limit)throw Error();
        download(blob,"science-bench.json");
      }catch{status.textContent=tr("The bench is too large to share.","साझा करने के लिए मेज़ बहुत बड़ी है।")}
    },"primary").id="exportBench";
    const label=document.createElement("label"),input=document.createElement("input");
    input.id="importBench";input.type="file";input.accept=".json,application/json";
    label.append(tr("Open a partner’s bench file","साथी की मेज़ फ़ाइल खोलें"),input);
    content.append(label);
    input.onchange=async()=>{
      try{
         const f=input.files[0];
         if(!f||f.size>limit)throw Error();
         const data=JSON.parse(await f.text());
         if(data.type!=="lab-bench-1")throw Error();
         const copy=cleanSnapshot(data.snapshot);
         modal.close();importCopy(copy);
         notify(tr("Opened a copy. Use Undo to return.","प्रति खुली है। वापस जाने के लिए पूर्ववत चुनें।"));
      }catch{status.textContent=tr("Invalid or oversized bench file.","अमान्य या बहुत बड़ी फ़ाइल।")}
    };
 }
 function open(){
    cleanup();
    show(together,"classView");
    message(privacy);
    message(tr("One partner controls the equipment at a time. Pass control to take turns. Save a copy before leaving if you want to keep the results.","एक बार में एक व्यक्ति मेज़ चलाता है। बारी बदलने के लिए नियंत्रण दें। परिणाम रखने के लिए प्रति सहेजें।"));
    if(globalThis.RTCPeerConnection){
      message(network);
      action(content,tr("Host on this network","नेटवर्क पर शुरू करें"),hostRTC,"primary").id="hostLan";
      action(content,tr("Join on this network","नेटवर्क पर जुड़ें"),joinRTC).id="joinLan";
    }
    if(globalThis.BroadcastChannel){
      message(tr("For two tabs on one device","एक डिवाइस पर दो टैब के लिए"));
      action(content,tr("Host in this tab","इस टैब में शुरू करें"),()=>tabs(true)).id="hostTab";
      action(content,tr("Join a tab","टैब से जुड़ें"),()=>tabs(false)).id="joinTab";
    }
    action(content,tr("Pass a bench file","मेज़ फ़ाइल साझा करें"),handoff,"wide").id="handoff";
    if(!globalThis.RTCPeerConnection&&!globalThis.BroadcastChannel)message(tr("Use a browser with WebRTC or BroadcastChannel support.","WebRTC या BroadcastChannel वाला ब्राउज़र चुनें।"));
 }
 function controls(){
    show(together,"classView");message(privacy);
    message(session.driver?tr("You control the bench.","मेज़ आपके नियंत्रण में है।"):tr("Your partner has control.","मेज़ साथी के नियंत्रण में है।"));
    action(content,tr("Save shared copy","साझा प्रति सहेजें"),()=>{saveCopy(current());modal.close()},"primary");
    action(content,tr("Leave session","सत्र छोड़ें"),()=>close());
 }
 window.addEventListener("pagehide",()=>{if(connected())try{send({kind:"leave"})}catch{}cleanup()});
 return {open,controls};
}
