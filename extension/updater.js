'use strict';
importScripts(chrome.runtime.getURL('directory.js'));
const publicKey='BC5FIMz6oTCh/KZqFO7+WYgvrwguXMVkanAY9SzTaf30oVDUyDKH24jMhXNcQiqHMJ+hy3aub1fiptFwfMGrSsQ=';
const source='https://raw.githubusercontent.com/Skylersz/Country-Gate/';
const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const utf8=new TextEncoder();
const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),n=>n.toString(16).padStart(2,'0')).join('');
function newer(a,b){
  if(!/^\d+\.\d+\.\d+$/.test(a))throw Error('Invalid update version.');
  const old=b.split('.').map(Number);
  for(const [i,n] of a.split('.').map(Number).entries())if(old[i]!==n)return n>old[i];
  return false;
}
async function verified(envelope){
  const alg={name:'ECDSA',namedCurve:'P-256'};
  const key=await crypto.subtle.importKey('raw',decode(publicKey),alg,false,['verify']);
  if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,decode(envelope.signature),utf8.encode(envelope.payload)))throw Error('Invalid release signature. No update installed.');
  return JSON.parse(envelope.payload);
}
async function request(path){
  const r=await fetch(source+path,{credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(20000)});
  if(!r.ok)throw Error('GitHub unavailable. Will retry later.');
  return r;
}
async function file(root,path,create=false){
  const parts=path.split('/'),name=parts.pop();
  for(const part of parts)root=await root.getDirectoryHandle(part,{create});
  return root.getFileHandle(name,{create});
}
async function read(root,path){
  try{return await (await (await file(root,path)).getFile()).arrayBuffer()}
  catch(e){if(e.name==='NotFoundError')return null;throw e}
}
async function write(root,path,bytes){
  const f=await file(root,path,true);
  const w=await f.createWritable();
  try{await w.write(bytes);await w.close()}catch(e){await w.abort().catch(()=>{});throw e}
}
async function busy(){
  const pages=await chrome.tabs.query({url:'https://ome.tv/*'});
  const rooms=await chrome.runtime.getContexts({documentUrls:[chrome.runtime.getURL('rooms/index.html')]});
  return pages.length>0||rooms.length>0;
}
async function install(root,release,current){
  const edition=cgEdition(current);
  const prior=JSON.parse(new TextDecoder().decode(await read(root,'manifest.json')));
  if(!current.key||prior.key!==current.key||prior.version!==current.version||cgEdition(prior)!==edition)throw Error('Folder version or edition changed. Check the installed extension.');
  const plan=release.editions[edition];
  if(!plan?.['manifest.json'])throw Error('Missing edition.');
  const staged=[];
  for(const [path,entry] of Object.entries(plan)){
    if(!/^(?:(?:rooms|src|icons|vision)\/)?[a-zA-Z0-9_-][\w.-]*\.(?:js|mjs|html|css|json|png|txt|wasm|task|tflite)$/.test(path)||!['extension','updates/'+edition].includes(entry.base))throw Error('Unexpected release file.');
    const before=await read(root,path);
    if(before&&await hash(before)===entry.sha)continue;
    const bytes=await (await request('v'+release.version+'/'+entry.base+'/'+path)).arrayBuffer();
    if(await hash(bytes)!==entry.sha)throw Error('File verification failed. No changes made.');
    staged.push({path,before,bytes});
  }
  const manifest=staged.find(f=>f.path==='manifest.json');
  if(!manifest)throw Error('No new manifest.');
  const next=JSON.parse(new TextDecoder().decode(manifest.bytes));
  const normalize=v=>JSON.stringify(v,(_,x)=>x&&typeof x==='object'&&!Array.isArray(x)
    ?Object.fromEntries(Object.keys(x).sort().map(key=>[key,x[key]])):x);
  if(next.key!==current.key||next.version!==release.version||cgEdition(next)!==edition||
     ['permissions','host_permissions','content_scripts','optional_permissions','optional_host_permissions'].some(k=>normalize(next[k])!==normalize(current[k])))throw Error('This version requires a manual update. See releases.');
  if(await busy())return false;
  const applied=[];
  try{
    for(const item of [...staged.filter(i=>i!==manifest),manifest]){
      applied.push(item);await write(root,item.path,item.bytes);
      if(await hash(await read(root,item.path))!==plan[item.path].sha)throw Error('Verification failed after writing.');
    }
  }catch(e){
    for(const {path,before} of applied.reverse())if(before)await write(root,path,before);
    throw e;
  }
  return true;
}
let running;
async function checkUpdate(){
  const current=chrome.runtime.getManifest();
  let data={message:'Up to date · '+current.version};
  try{
    const release=await verified(await (await request('main/updates/latest.json')).json());
    if(newer(release.version,current.version)){
      data.available=release.version;
      const root=await cgDirectory();
      if(!root)data.message='Version '+release.version+' available. Enable auto-update or open releases.';
      else if(await root.queryPermission({mode:'readwrite'})!=='granted')data.message='Select your extension folder again to restore write permission.';
      else if(await busy()||!await install(root,release,current)){
        data.message='Update ready. Close OmeTV and room tabs to finish.';
        await chrome.alarms.create('cg-retry',{delayInMinutes:10});
      }else data={message:'Updated to '+release.version,reload:true};
    }
  }catch(e){data.message=e.message||'Update check failed.';data.error=true}
  await chrome.storage.local.set({cgUpdateStatus:data});
  await chrome.action.setBadgeText({text:data.available?'NEW':''});
  if(data.reload)setTimeout(()=>chrome.runtime.reload(),500);
  return data;
}
function checkOnce(){
  if(!running)running=checkUpdate().finally(()=>{running=null});
  return running;
}
function schedule(){
  chrome.alarms.create('cg-update',{delayInMinutes:1,periodInMinutes:720});
}
chrome.runtime.onStartup.addListener(schedule);
chrome.runtime.onInstalled.addListener(schedule);
chrome.alarms.onAlarm.addListener(a=>{if(['cg-update','cg-retry'].includes(a.name))void checkOnce()});
chrome.runtime.onMessage.addListener((msg,sender,respond)=>{
  if(sender.id!==chrome.runtime.id)return;
  if(msg?.type==='cg-open-room'&&sender.frameId===0&&sender.origin==='https://ome.tv'){
    chrome.tabs.create({url:chrome.runtime.getURL('rooms/index.html')}).then(()=>respond(true),()=>respond(false));
    return true;
  }
  if(msg?.type==='cg-options'){chrome.runtime.openOptionsPage().then(()=>respond(true),()=>respond(false));return true}
  if(msg?.type!=='cg-update'||sender.url!==chrome.runtime.getURL('settings.html'))return;
  (async()=>{
    const data=msg.action==='check'?await checkOnce():(await chrome.storage.local.get('cgUpdateStatus')).cgUpdateStatus;
    respond({auto:!!await cgDirectory(),message:'Scheduled checks active.',...data});
  })().catch(()=>respond({error:true,message:'Unable to check the update folder.'}));
  return true;
});
