const CountryGateWear=(()=>{
 const markup=`<details open id="cg-fit"><summary>AI clothing · WearAct</summary>
 <div class="fx-row"><select id="fit-kind" aria-label="Clothing"><option value="tee">Black graphic tee</option><option value="jacket">Tweed jacket</option><option value="custom">My shirt photo</option><option value="coat">My jacket photo</option></select>
 <select id="fit-size" aria-label="Try-on resolution"><option value="512">Fast · 512</option><option value="640">Detail · 640</option></select></div>
 <input type="file" id="fit-file" accept="image/jpeg,image/png,image/webp" hidden>
 <div class="fx-row"><button id="fit-go" style="background:#195943;color:white;flex:1">Try on locally</button><button disabled id="fit-use">Apply to camera</button></div>
 <p id="fit-note" class="helper" role="status">Local GPU · Video will lag behind audio. Start with a preview.</p>
 <p class="helper">OmeTV prohibits altered live video. Applying effects to a call risks a ban.</p></details>`;
 function create(root,enable){
   const get=id=>root.querySelector('#fit-'+id),go=get('go'),use=get('use'),kind=get('kind'),size=get('size'),file=get('file'),note=get('note');
   const out=document.createElement('canvas'),input=document.createElement('canvas');
   out.id='fit-result';out.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#10191c;pointer-events:none';
   out.hidden=true;root.querySelector('.monitor').append(out);
   const ctx=out.getContext('2d'),g=input.getContext('2d',{alpha:false});
   let port=null,epoch=0,applied=false,busy=false,ready=false,paused=false,first=true;
   let queue=[],frames=[],partial=[],timer,alarm,inFlight=0,last=0,next=0,delay=65,source=null,shown=0;
   function route(on){
     applied=on;use.textContent=on?'Preview only':'Apply to camera';
     out.dataset.live=on?'1':'0';
     out.dispatchEvent(new Event('cg-fit-route',{bubbles:true,composed:true}));
   }
   function flush(){
     epoch++;first=true;frames=[];queue.forEach(b=>b.close());queue=[];partial=[];shown=0;
     ctx.clearRect(0,0,out.width,out.height);out.hidden=true;use.disabled=true;
     if(applied)route(false);
   }
   function stop(message='Try-on stopped.'){
     if(!port&&!timer)return;
     const p=port;port=null;clearInterval(timer);timer=null;clearTimeout(alarm);
     p?.disconnect();flush();source=null;ready=busy=false;go.textContent='Try on locally';note.textContent=message;
     kind.disabled=file.disabled=size.disabled=false;
   }
   function timeout(ms){clearTimeout(alarm);alarm=setTimeout(()=>stop('WearAct timed out. Close other GPU apps and retry.'),ms)}
   function tick(){
     if(!ready||paused||!port)return;
     const video=document.querySelector('#local-video-wrapper > video#local-video');
     const raw=video?.srcObject?.getVideoTracks?.()[0];
     if(!raw||!raw.enabled||raw.muted||raw.readyState!=='live'||video.readyState<2||video.paused){
       if(source){flush();source=null}
       note.textContent='Waiting for the local camera.';return;
     }
     if(raw!==source){flush();source=raw;note.textContent='Fitting the first frames…'}
     const now=performance.now(),w=input.width,h=input.height;
     if(now-last>=delay-4){
       last=now;
       const s=Math.max(w/video.videoWidth,h/video.videoHeight);
       g.drawImage(video,(w-s*video.videoWidth)/2,(h-s*video.videoHeight)/2,s*video.videoWidth,s*video.videoHeight);
       frames.push(input.toDataURL('image/jpeg',.89).split(',')[1]);
       const count=first?5:8;
       if(frames.length>count)frames.shift();
       if(frames.length===count&&!busy){
         busy=true;inFlight=epoch;partial=[];first=false;timeout(18000);
         port.postMessage({batch:frames});frames=[];
       }
     }
     if(queue.length&&now>=next){
       const img=queue.shift();ctx.drawImage(img,0,0);img.close();
       next=now+delay*(queue.length>9?.73:.96);shown=now;
       use.disabled=false;out.hidden=applied;
       note.textContent=(applied?'Applied to camera':'Local preview')+' · '+Math.round(1000/delay)+' fps target · F9 restores original';
     }
     if(shown&&now-shown>2500)stop('Stream stalled. Restored normal video.');
   }
   kind.onchange=()=>file.hidden=!['custom','coat'].includes(kind.value);
   go.onclick=async e=>{
     if(!e.isTrusted)return;
     if(port)return stop();
     const width=+size.value,height=width*3/4;
     input.width=out.width=width;input.height=out.height=height;
     let image;
     if(!file.hidden){
       const f=file.files[0];
       if(!f||f.size>12582912){note.textContent='Choose a clear garment photo under 12 MB.';return}
       try{
         const img=await createImageBitmap(f),s=Math.min(width/img.width,height/img.height);
         g.fillStyle='black';g.fillRect(0,0,width,height);
         g.drawImage(img,(width-s*img.width)/2,(height-s*img.height)/2,s*img.width,s*img.height);img.close();
         image=input.toDataURL('image/jpeg',.95).split(',')[1];
       }catch{note.textContent='Unable to read this photo.';return}
     }
     if(port)return;
     const p=port=chrome.runtime.connect({name:'wearact'});
     delay=width===512?65:100;
     go.textContent='Stop try-on';kind.disabled=file.disabled=size.disabled=true;
     note.textContent='Starting WearAct on your GPU…';timeout(90000);
     p.onDisconnect.addListener(()=>{void chrome.runtime.lastError;if(port===p)stop('Local WearAct host disconnected. Check WSL and retry.')});
     p.onMessage.addListener(async m=>{
       if(p!==port)return;
       if(m.error)return stop(m.error);
       if(m.ready){clearTimeout(alarm);ready=true;return}
       if(m.frame){if(inFlight===epoch)partial.push(m.frame);return}
       const id=inFlight,images=partial;partial=[];
       try{
         const bitmaps=await Promise.all(images.map(data=>createImageBitmap(new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type:'image/jpeg'}))));
         if(p!==port||id!==epoch)bitmaps.forEach(b=>b.close());
         else{
           if(bitmaps.length===8)delay=Math.max(52,Math.min(180,Math.round(.65*delay+.35*(m.ms+40)/8)));
           queue.push(...bitmaps);while(queue.length>13)queue.shift().close();
         }
       }catch{if(port===p)stop('Unable to display GPU frames.')}
       if(p===port){clearTimeout(alarm);busy=false}
     });
     p.postMessage({kind:['jacket','coat'].includes(kind.value)?'jacket':'tee',width,image});
     timer=setInterval(()=>{try{tick()}catch{stop('Try-on interrupted. Restored normal video.')}},13);
   };
   use.onclick=e=>{
     if(!e.isTrusted||!port||use.disabled)return;
     if(!applied)enable();
     route(!applied);out.hidden=applied;
   };
   document.addEventListener('countrygate:media',e=>{
     if(e.detail==='busy')return;
     const hold=e.detail!=='ready';
     if(hold&&!paused&&port){flush();source=null;note.textContent='Paused by F8. Resume to preview again.'}
     paused=hold;
   });
   document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
   window.addEventListener('pagehide',()=>stop());
   return {stop};
 }
 return {markup,create};
})();
