const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),path=require('path');
require('node:fs').mkdirSync('dist',{recursive:true});
const contexts=[];
async function open(channel,dir){
 const ext=path.resolve(dir);
 const b=await chromium.launchPersistentContext('',{channel,headless:true,viewport:{width:950,height:905},args:['--disable-extensions-except='+ext,'--load-extension='+ext,'--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--disable-gpu','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
 contexts.push(b);
 const p=await b.newPage();
 p.on('pageerror',e=>console.error(e.message));
 await p.goto('chrome-extension://hmnojamilcdalagcpkbagfglddbjapbh/popup.html');
 const [room]=await Promise.all([b.waitForEvent('page'),p.locator('#room').click()]);
 await room.waitForLoadState();
 room.on('pageerror',e=>console.error('ROOM',e.message));room.on('console',m=>console.log(m.text().slice(0,135)));
 await room.evaluate(()=>{
   const devices=navigator.mediaDevices,real=devices.getUserMedia.bind(devices);
   window.sources=[];
   devices.getUserMedia=async cfg=>{let s=await real(cfg);sources.push(s);const t=s.getVideoTracks()[0];console.log('GUM',t.readyState,t.label);t.onended=()=>console.log('track ended');t.onmute=()=>console.log('mute');t.onunmute=()=>console.log('unmute');return s};
 });
 room.setDefaultTimeout(18000);
 return room;
}
(async()=>{
 const h=await open(process.argv[4]||'msedge',process.argv[2]),g=await open('chromium',process.argv[3]);
 const click=(p,id)=>p.locator('#duo-'+id).click();
 for(const accept of [false,true]){
  await click(h,'host');await h.waitForTimeout(2300);console.log('host status',await h.locator('#duo-info').innerText(),await h.evaluate(()=>sources.map(s=>s.getTracks().map(t=>[t.kind,t.readyState]))));await h.locator('#duo-copy:enabled').waitFor();
  await g.locator('#duo-code').fill(await h.locator('#duo-key').inputValue());
  await g.locator('#duo-consent').check();await click(g,'join');
  await h.locator('#duo-match').waitFor();
  await click(h,accept?'yes':'no');
  if(accept){
    for(const p of [h,g]){
     await p.waitForFunction(()=>document.querySelector('#duo-badge').textContent==='Connected');
     assert(await p.locator('#duo-live').isHidden());
     assert(await p.evaluate(()=>sources.at(-1).getTracks().length===1&&sources.at(-1).getVideoTracks()[0].readyState==='live'));
    }
    await click(h,'inset');await h.locator('#duo-shape').selectOption('circle');
    await click(g,'pause');await g.waitForFunction(()=>document.querySelector('#duo-badge').textContent==='Video paused');
    await click(g,'pause');await click(h,'leave');
  }
  for(const p of [h,g]){
   await p.locator('#duo-host').waitFor();
   assert(await p.evaluate(()=>sources.every(s=>s.getVideoTracks()[0].readyState==='ended')));
  }
  console.log('PASS standalone',accept?'connect, pause, host leave':'decline');
 }
 await h.reload();await click(h,'host');await h.locator('#duo-copy:enabled').waitFor();
 assert.equal(await h.locator('#duo-shape').inputValue(),'circle');
 await click(h,'leave');console.log('PASS layout persistence');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{for(const c of contexts)await c.close()});
