// Exercise the real update worker against a disposable browser file system.
const {chromium}=require('playwright-core'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const envelope=JSON.parse(fs.readFileSync('updates/latest.json'));
const release=JSON.parse(envelope.payload);
const id='hmnojamilcdalagcpkbagfglddbjapbh';
async function test(dir){
 const ext=path.resolve(dir);
 const c=await chromium.launchPersistentContext('',{channel:'chromium',headless:true,args:['--disable-extensions-except='+ext,'--load-extension='+ext]});
 try{
  const page=await c.newPage();
  page.on('pageerror',e=>console.log(e.message));
  await page.goto('chrome-extension://'+id+'/settings.html');
  await page.waitForFunction(()=>document.querySelector('#report').textContent.includes('Auto-install'),null,{timeout:8000});
  const worker=c.serviceWorkers()[0];
  assert(worker);
  const result=await worker.evaluate(async envelope=>{
    const current=chrome.runtime.getManifest(),edition=cgEdition(current);
    const checked=await verified(envelope);
    if(!current.key||checked.version!==current.version)throw Error('Mismatch');
    let rejected=false;
    try{await verified({...envelope,payload:envelope.payload+' '})}catch{rejected=true}
    if(!rejected)throw Error('Accepted modified index');
    const sourceRoot=await navigator.storage.getDirectory();
    const d=await sourceRoot.getDirectoryHandle('test',{create:true});
    await cgDirectory(d);
    const root=await cgDirectory();
    const original=await (await fetch(chrome.runtime.getURL('manifest.json'))).json();
    original.version='4.9.9';
    await write(root,'manifest.json',utf8.encode(JSON.stringify(original)));
    let corrupt=true;
    const oldRequest=request;
    request=async path=>{
      if(corrupt)return new Response('tampered');
      const key=Object.keys(checked.editions[edition]).find(k=>path==='v'+checked.version+'/'+checked.editions[edition][k].base+'/'+k);
      const res=await fetch(chrome.runtime.getURL(key));
      if(await hash(await res.clone().arrayBuffer())!==checked.editions[edition][key].sha)throw Error('Mismatch '+path+' '+key);
      return res;
    };
    let refused=false;
    try{await install(root,checked,{...current,version:original.version})}catch(e){refused=e.message.includes('verification failed')}
    if(!refused)throw Error('Did not reject altered asset');
    corrupt=false;
    if(!await install(root,checked,{...current,version:original.version}))throw Error('Unexpected busy state');
    for(const [name,entry] of Object.entries(checked.editions[edition])){
      if(await hash(await read(root,name))!==entry.sha)throw Error(name);
    }
    request=oldRequest;
    await cgDirectory(null);
    return [edition,current.version,!!current.key];
  },envelope);
  console.log('PASS signed update, modified index and asset rejected, installed file hashes verified',result);
  if(process.env.CG_TEST_PUBLIC){
    await page.locator('#check').click();
    await page.waitForFunction(()=>!document.querySelector('#report').textContent.includes('Checking GitHub'));
    const info=await page.locator('#report').innerText();console.log(info);assert(info.includes('Up to date'));
  }
 }finally{await c.close()}
}
(async()=>{for(const dir of process.argv.slice(2))await test(dir)})().catch(e=>{console.error(e);process.exitCode=1});
