const fs=require('fs'),path=require('path');
const d='dist/portable';
fs.mkdirSync(d,{recursive:true});
for(const name of fs.readdirSync('extension',{recursive:true})){
 const p=path.join('extension',name);
 if(fs.statSync(p).isDirectory()||['src/bridge.js','src/wear.js','src/pcm.js','src/captions.js'].includes(name.replaceAll('\\','/')))continue;
 fs.mkdirSync(path.join(d,path.dirname(name)),{recursive:true});
 fs.copyFileSync(p,path.join(d,name));
}
const read=f=>fs.readFileSync(d+'/'+f,'utf8');
const write=(f,s)=>fs.writeFileSync(d+'/'+f,s);
const manifest=JSON.parse(read('manifest.json'));
manifest.description='Two-person camera rooms, browser camera effects, country filters and video freeze controls.';
manifest.permissions=['storage','alarms'];manifest.background={service_worker:'updater.js'};
for(const c of manifest.content_scripts){
 c.js=c.js.filter(f=>f!=='src/wear.js');
 for(const f of c.js)if(!fs.existsSync(path.join(d,f))&&f!=='src/captions.js')throw Error('Missing '+f);
}
manifest.web_accessible_resources[0].resources=['vision/index.html'];
write('manifest.json',JSON.stringify(manifest,null,2));
fs.copyFileSync('installer/basic.js',d+'/src/captions.js');
write('popup.html',read('popup.html').replace(/  <button id="check".*\n/,''));
write('popup.js',read('popup.js').replace(/const check =[^]*?button.addEventListener/,'button.addEventListener'));
write('src/dashboard.js',read('src/dashboard.js').replace(/<button data-panel="subtitles".*?<\/button>/,'').replace(/.*id="cap-stop".*\n/,''));
write('src/studio.js',read('src/studio.js').replace('${CountryGateWear.markup}','').replace(/    const fitting=.*\n/,'').replaceAll('if(enabled)fitting.stop();','').replaceAll('fitting.stop();','').replace(/^ +$/gm,''));
write('src/camera.js',read('src/camera.js').replace('let outfit=null,roomFeed','let roomFeed').replace(/ document.addEventListener\('cg-fit-route'[^]*?\},true\);/,'').replace(/   let fitted;[^]*?     if\(!gl\)/,`   function draw(now,c){
     const picture=v;
     if(!gl)`));
for(const f of ['src/studio.js','src/camera.js','src/dashboard.js','popup.js','src/captions.js']){const s=read(f);new Function(s);if(/fitting\.|outfit|CountryGateWear|nativeMessaging|connectNative/.test(s))throw Error(f)}
console.log('Browser-only package verified');
