const {chromium}=require('playwright-core'),fs=require('fs'),assert=require('node:assert/strict'),path=require('path');
const id='hmnojamilcdalagcpkbagfglddbjapbh',tmp='dist/';
require('node:fs').mkdirSync('dist',{recursive:true});
const contexts=[];
(async()=>{
 async function browser(role,dir,chan='msedge'){
  const ext=path.resolve(dir);
  const c=await chromium.launchPersistentContext('',{channel:chan,headless:true,viewport:{width:1100,height:940},args:['--disable-extensions-except='+ext,'--load-extension='+ext,'--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--enable-unsafe-swiftshader','--disable-background-timer-throttling']});
  contexts.push(c);
  await c.route('https://ome.tv/**',r=>r.fulfill({contentType:'text/html',body:fs.readFileSync('tests/fixtures/desktop.html')}));
  if(process.env.CG_TEST_TURN){
   const settings=await c.newPage();
   await settings.goto('chrome-extension://'+id+'/settings.html');
   await settings.locator('#mode').selectOption('relay');
   await settings.locator('#url').fill(process.env.CG_TEST_TURN);
   await settings.locator('#user').fill(process.env.CG_TEST_USER);
   await settings.locator('#pass').fill(process.env.CG_TEST_PASS);
   await settings.locator('#save').click();
   await settings.waitForFunction(()=>document.querySelector('#result').textContent.startsWith('Saved.'),null,{timeout:16500});
   console.log(role,'relay test passed');
   await settings.close();
  }
  const p=await c.newPage();p.setDefaultTimeout(10000);
  p.on('pageerror',e=>console.log(role,e.message.slice(0,150)));p.on('console',m=>{if(m.type()==='error')console.log(role,m.text().slice(0,160))});
  await p.goto(role==='host'?'https://ome.tv/':'chrome-extension://'+id+'/rooms/index.html');
  await p.evaluate(async role=>{
   window.gen=()=>{const cv=document.createElement('canvas');cv.width=640;cv.height=480;const g=cv.getContext('2d');let count=0;
    setInterval(()=>{g.fillStyle=role==='host'?'#cc2222':'#2244cc';g.fillRect(0,0,640,480);g.fillStyle='white';g.font='bold 40px Arial';g.fillText(role,280,70);g.fillRect((count++*4)%640,390,30,20)},36);
    return cv.captureStream(25)};
   window.pix=(el,x=.5,y=.5)=>{if(!el||el.readyState<2)return [];let c=document.createElement('canvas');c.width=100;c.height=100;const g=c.getContext('2d');g.drawImage(el,0,0,100,100);return [...g.getImageData(100*x,100*y,1,1).data].slice(0,3)};
   if(role==='guest'){
     navigator.mediaDevices.getUserMedia=async c=>{if(c.audio)throw Error('mic requested');return window.guestCamera=gen()};return;
   }
   fixture.state('connected','MX');
   const wrap=document.createElement('div');wrap.id='local-video-wrapper';window.local=document.createElement('video');local.id='local-video';local.muted=true;wrap.append(local);document.querySelector('#roulette').append(wrap);
   local.srcObject=gen();await local.play();window.raw=local.srcObject.getVideoTracks()[0];
   window.a=new RTCPeerConnection();window.b=new RTCPeerConnection();
   a.onicecandidate=e=>e.candidate&&b.addIceCandidate(e.candidate);b.onicecandidate=e=>e.candidate&&a.addIceCandidate(e.candidate);
   window.received=document.createElement('video');received.muted=true;b.ontrack=e=>{received.srcObject=new MediaStream([e.track]);received.play()};
   window.sender=a.addTrack(raw);await a.setLocalDescription(await a.createOffer());await b.setRemoteDescription(a.localDescription);await b.setLocalDescription(await b.createAnswer());await a.setRemoteDescription(b.localDescription);
  },role);return p;
 }
 const h=await browser('host',process.argv[2]||'extension'),g=await browser('guest',process.argv[3]||'extension','chromium');
 const click=(p,id)=>p.locator('#duo-'+id).click(),note=p=>p.locator('#duo-info').textContent({timeout:1200});
 try{
 const relay=!!process.env.CG_RELAY_TEST;
 await h.locator('.launcher').click();await h.waitForTimeout(450);await h.screenshot({path:tmp+'controls.png'});await h.locator('[data-panel=rooms]').click();
 await h.waitForTimeout(450);await h.screenshot({path:tmp+'rooms.png'});
 await click(h,relay?'relay':'host');
 await h.locator('#duo-copy:enabled').waitFor({timeout:38000});
 let code=await h.locator('#duo-key').inputValue();
 if(relay){
   await contexts[0].grantPermissions(['clipboard-read','clipboard-write'],{origin:'https://ome.tv'});
   await h.bringToFront();await click(h,'copy');
   await h.getByText('Copied',{exact:true}).first().waitFor();
   code=await h.evaluate(()=>navigator.clipboard.readText());
   assert(code.startsWith('CG2.'));
 }else assert.equal(code.length,14);console.log('room open');
 await g.locator('#duo-code').fill(code);await click(g,'join');assert((await note(g)).includes('Confirm'));
 await g.locator('#duo-consent').check();await click(g,'join');
 await h.locator('#duo-yes').waitFor({timeout:23000});
 const pin=(await h.locator('#duo-match').textContent()).slice(-4);await g.waitForFunction(pin=>document.querySelector('#duo-info').textContent.includes(pin),pin);await click(h,'yes');
 await h.locator('#duo-live:enabled').waitFor({timeout:23000});console.log('connected',await note(h),await note(g));
 await h.waitForFunction(()=>sender.track===raw&&pix(received,.8)[0]>154);
 await g.waitForFunction(()=>pix(document.querySelector('#duo-preview'),.75)[2]>150);
 await click(h,'live');await h.waitForFunction(()=>pix(received,.75)[2]>150&&pix(received,.25)[0]>150);
 await h.getByText('Sending both',{exact:true}).first().waitFor();console.log('split',await h.evaluate(()=>[pix(received,.25),pix(received,.75)]));
 await click(h,'swap');await h.waitForFunction(()=>pix(received,.25)[2]>150);
 await click(h,'inset');await h.waitForFunction(()=>pix(received,.80,.8)[2]>150&&pix(received,.25)[0]>150);
 await h.locator('#duo-size').press('ArrowRight');
 await h.locator('#duo-edge').selectOption('mint');
 await h.locator('#duo-preview').scrollIntoViewIfNeeded();
 const r=await h.locator('#duo-preview').boundingBox();
 await h.mouse.move(r.x+r.width*.79,r.y+r.height*.77);await h.mouse.down();await h.mouse.move(r.x+r.width*.22,r.y+r.height*.24,{steps:10});await h.mouse.up();
 await h.waitForFunction(()=>pix(received,.22,.24)[2]>150&&pix(received,.8,.8)[0]>150);
 await h.screenshot({path:tmp+'live.png'});console.log('inset moved');
 await h.keyboard.press('F8');await h.waitForFunction(()=>sender.track===null);
 await h.keyboard.press('F8');await h.waitForFunction(()=>sender.track&&pix(received,.22,.24)[2]>150);
 await h.keyboard.press('F9');await h.waitForFunction(()=>sender.track===raw);
 await click(h,'live');await h.waitForFunction(()=>sender.track!==raw);
 await click(g,'leave');await h.waitForFunction(()=>sender.track===raw);assert(await g.evaluate(()=>guestCamera.getVideoTracks()[0].readyState==='ended'));
 console.log('PASS F8 F9 guest release & original restored');
 }finally{console.log('final',await note(h).catch(()=>'-'),await note(g).catch(()=>'-'))}
})().catch(e=>{console.log(e.message);process.exitCode=1}).finally(async()=>{for(const c of contexts)await c.close()});
