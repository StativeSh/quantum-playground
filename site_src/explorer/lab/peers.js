import { $,modal,show,content,action,notify,download } from "./ui.js";
import { cleanSnapshot,newId,limit,toCode,fromCode } from "./transfer.js";

// No signalling server or relay. Partners exchange WebRTC session descriptions
// manually, or use a short-lived BroadcastChannel in two tabs on the same device.
const together="Work together";
const privacy="The host shares the current bench, settings, readings and notes. Saved labs and teacher records stay private. Only share codes with your partner.";
const bad="Check the code and try again.";
const restricted="This browser could not offer a local connection. Try two tabs or pass a bench file.";
const network="Use the same Wi-Fi or local network. Codes contain network connection details. Direct connections may be blocked on some networks. There is no relay.";

function box(id,label,readOnly=false){
 const wrap=document.createElement("label");
 const field=document.createElement("textarea");
 field.id=id;field.rows=3;field.readOnly=readOnly;field.maxLength=50000;
 field.autocomplete="off";field.spellcheck=false;
 wrap.append(label,field);content.append(wrap);
 if(readOnly)action(content,"Copy code",async e=>{
    field.select();
    try{await navigator.clipboard.writeText(field.value);e.target.textContent="Copied"}
    catch{e.target.textContent="Code selected. Use Copy."}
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
    show("Shared session ended","classView");
    message("Your previous bench is back. You can also save a separate copy of the shared work in Saved labs.");
    action(content,"Save shared copy",()=>{saveCopy(copy);modal.close()},"primary").id="keepShared";
    action(content,"Close",()=>modal.close());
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
   text.textContent=session.driver?(session.request?"Partner requests control":"Live · Your turn"):"Live · Partner’s turn";
   bar.append(text);
   if(session.driver)action(bar,"Pass control",pass,"primary").id="passControl";
   else action(bar,session.request?"Requested":"Request control",ask).disabled=session.request;
   action(bar,"Leave",()=>close()).id="leaveRoom";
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
       notify("Your partner wants a turn.");refresh();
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
    message(reason,"error");action(content,"Try again",open);
 }
 function wait(){
   clearTimeout(timeout);
   timeout=setTimeout(()=>fail("No connection. Check that both students are on the same network and exchange fresh codes."),120000);
 }
 function tabs(host){
    show(together,"classView");message(privacy);
    message("Open a second tab in the same browser and choose Classroom → Work together → Join a tab.");
    const code=box("roomCode","Pairing code",host);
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
      status.textContent="Waiting for a partner…";
      if(!host)send({kind:"hello"});
      wait();
    }
    if(host){code.value=newId().slice(0,12);join(code.value)}
    else action(content,"Join",()=>join(code.value.trim().toLowerCase()),"primary").id="joinRoom";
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
    show("Host a shared bench","classView");message(network);
    const info=message("Preparing connection…");
    try{
      const conn=connection(true);
      const offer=await signal(conn,await conn.createOffer());
      if(conn!==pc)return;
      info.textContent="1. Give this invitation to your partner.";
      box("offer","Invitation",true).value=offer;
      const answer=box("answer","2. Paste your partner’s reply here.");
      const status=message("");
      action(content,"Connect",async e=>{
         const b=e.currentTarget;
         try{
           b.disabled=true;
           await conn.setRemoteDescription(parse(answer.value,"answer"));
           status.textContent="Connecting…";
         }catch{status.textContent=bad;b.disabled=false}
      },"primary").id="connectRoom";
    }catch{if(info.isConnected)fail(restricted)}
 }
 function joinRTC(){
    show("Join a shared bench","classView");message(network);
    const offer=box("offer","Paste the host’s invitation");
    const status=message("");
    action(content,"Create reply",async e=>{
       const b=e.currentTarget;
       try{
         b.disabled=true;
         const conn=connection(false);
         await conn.setRemoteDescription(parse(offer.value,"offer"));
         const answer=await signal(conn,await conn.createAnswer());
         if(conn!==pc)return;
         status.textContent="Send this reply back to your host and keep this page open.";
         box("answer","Reply",true).value=answer;b.remove();
       }catch(e){status.textContent=e.message==="No usable ICE candidates"?restricted:bad;b.disabled=false;cleanup()}
    },"primary").id="makeAnswer";
 }
 function handoff(){
    show("Pass a bench file","classView");
    message("Take turns offline. Download a copy and send it to your partner. They can open it here, change the setup and pass it back. Check your notes before sharing.");
    const status=message("","error");
    action(content,"Download bench",()=>{
      try{
        const data={type:"lab-bench-1",snapshot:cleanSnapshot(current())};
        const blob=new Blob([JSON.stringify(data)],{type:"application/json"});
        if(blob.size>limit)throw Error();
        download(blob,"science-bench.json");
      }catch{status.textContent="The bench is too large to share."}
    },"primary").id="exportBench";
    const label=document.createElement("label"),input=document.createElement("input");
    input.id="importBench";input.type="file";input.accept=".json,application/json";
    label.append("Open a partner’s bench file",input);
    content.append(label);
    input.onchange=async()=>{
      try{
         const f=input.files[0];
         if(!f||f.size>limit)throw Error();
         const data=JSON.parse(await f.text());
         if(data.type!=="lab-bench-1")throw Error();
         const copy=cleanSnapshot(data.snapshot);
         modal.close();importCopy(copy);
         notify("Opened a copy. Use Undo to return.");
      }catch{status.textContent="Invalid or oversized bench file."}
    };
 }
 function open(){
    cleanup();
    show(together,"classView");
    message(privacy);
    message("One partner controls the equipment at a time. Pass control to take turns. Save a copy before leaving if you want to keep the results.");
    if(globalThis.RTCPeerConnection){
      message(network);
      action(content,"Host on this network",hostRTC,"primary").id="hostLan";
      action(content,"Join on this network",joinRTC).id="joinLan";
    }
    if(globalThis.BroadcastChannel){
      message("For two tabs on one device");
      action(content,"Host in this tab",()=>tabs(true)).id="hostTab";
      action(content,"Join a tab",()=>tabs(false)).id="joinTab";
    }
    action(content,"Pass a bench file",handoff,"wide").id="handoff";
    if(!globalThis.RTCPeerConnection&&!globalThis.BroadcastChannel)message("Use a browser with WebRTC or BroadcastChannel support.");
 }
 function controls(){
    show(together,"classView");message(privacy);
    message(session.driver?"You control the bench.":"Your partner has control.");
    action(content,"Save shared copy",()=>{saveCopy(current());modal.close()},"primary");
    action(content,"Leave session",()=>close());
 }
 window.addEventListener("pagehide",()=>{if(connected())try{send({kind:"leave"})}catch{}cleanup()});
 return {open,controls};
}
