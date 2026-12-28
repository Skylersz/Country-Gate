'use strict';
const el=id=>document.getElementById(id);
el('version').textContent='v'+chrome.runtime.getManifest().version;
function report(id,text,error=false){
  el(id).textContent=text;el(id).dataset.error=String(error);
}
chrome.storage.local.get('cgTurn').then(({cgTurn:t})=>{
  if(!t)return;
  el('mode').value=t.mode;
  el('url').value=t.urls;el('user').value=t.username;el('pass').value=t.credential;
  report('result','Saved relay configured. Test it again if your VPN changes.');
});
el('mode').onchange=()=>{if(el('mode').value==='relay')el('details').open=true};
el('json').oninput=()=>{
  const raw=el('json').value;
  if(!raw)return;
  el('json').value='';
  try{
    const parsed=JSON.parse(raw);
    const choices=[parsed.iceServers||parsed].flat().flatMap(s=>[s.urls].flat()
      .filter(u=>typeof u==='string'&&/^turns?:/i.test(u)&&!u.includes('transport=udp')&&
        typeof s.username==='string'&&typeof s.credential==='string')
      .map(url=>({url,user:s.username,pass:s.credential,score:2*Number(url.startsWith('turns:'))+Number(url.includes(':443'))})));
    const best=choices.sort((a,b)=>b.score-a.score)[0];
    if(!best)throw Error();
    for(const field of ['url','user','pass'])el(field).value=best[field];
    el('mode').value='relay';
    report('result','Review the relay address, then choose Test and save.');
  }catch{report('result','Paste the JSON list of TURN servers from your provider, or fill out the three fields manually.',true)}
};
function settings(){
  const mode=el('mode').value,username=el('user').value.trim(),credential=el('pass').value;
  let urls=el('url').value.trim();
  if(!urls&&!username&&!credential&&mode==='auto')return null;
  if(!/^turns?:(?:[\w.-]+|\[[a-f0-9:]+\])(?::\d{1,5})?(?:\?transport=tcp)?$/i.test(urls)||!username||!credential){
    el('details').open=true;throw Error('Enter a TURN address, TURN username and TURN password for TCP or TLS.');
  }
  if(!urls.includes('?'))urls+='?transport=tcp';
  return {mode,urls,username,credential};
}
async function test(save){
  for(const id of ['test','save','clear','mode','url','user','pass'])el(id).disabled=true;
  let pc;
  try{
    const t=settings();
    report('result','Testing the network…');
    pc=new RTCPeerConnection({iceServers:t?[t]:[{urls:['stun:stun.cloudflare.com:3478','stun:stun.l.google.com:19302']}],iceTransportPolicy:t?'relay':'all'});
    const result=new Promise(resolve=>{
      const timer=setTimeout(()=>resolve(false),12000);
      pc.onicecandidate=({candidate:c})=>{
        if(!c||c.type===(t?'relay':'srflx')){clearTimeout(timer);resolve(!!c)}
      };
    });
    pc.createDataChannel('probe');
    await pc.setLocalDescription(await pc.createOffer());
    const ok=await result;
    if(!ok&&t)throw Error('Relay unavailable. Check the TURN credentials and try a TLS endpoint on port 443. No changes saved.');
    if(save){
      if(t)await chrome.storage.local.set({cgTurn:t});else await chrome.storage.local.remove('cgTurn');
    }
    report('result',(save?'Saved. ':'')+(t?'Relay allocation succeeded. Start a new room.':ok?'Direct discovery works. Some VPNs may still require a relay.':'Direct discovery failed. Try setting up a relay on both computers.'),!ok);
  }catch(e){report('result',e.message,true)}
  finally{pc?.close();for(const id of ['test','save','clear','mode','url','user','pass'])el(id).disabled=false}
}
el('test').onclick=()=>test(false);
el('save').onclick=()=>test(true);
el('clear').onclick=async()=>{
  await chrome.storage.local.remove('cgTurn');
  for(const id of ['url','user','pass'])el(id).value='';
  el('mode').value='auto';report('result','Relay removed. New rooms will use automatic mode.');
};
async function update(action){
  try{
    if(action==='enable'){
      if(!window.showDirectoryPicker)throw Error('Directory access is unavailable. Use the release download.');
      const dir=await showDirectoryPicker({mode:'readwrite'});
      const raw=await (await (await dir.getFileHandle('manifest.json')).getFile()).text();
      const m=JSON.parse(raw),current=chrome.runtime.getManifest();
      if(!current.key||m.key!==current.key||m.version!==current.version||cgEdition(m)!==cgEdition(current))throw Error('Choose the matching installed CountryGate extension folder.');
      await cgDirectory(dir);
      action='check';
    }
    if(action==='disable'){await cgDirectory(null);action='status'}
    if(action==='check')report('report','Checking GitHub…');
    const r=await chrome.runtime.sendMessage({type:'cg-update',action});
    if(!r)throw Error('Reopen this page to check the installed version.');
    el('disable').hidden=!r.auto;el('enable').textContent=r.auto?'Choose folder again':'Enable auto-update';
    report('report',(r.auto?'Auto-install enabled. ':'Auto-install off. ')+r.message,r.error);
  }catch(e){report('report',e.name==='NotFoundError'?'Select the extension folder containing manifest.json.':e.message,true)}
}
for(const id of ['check','enable','disable'])el(id).onclick=()=>update(id);
update('status');
