(()=>{
 const studio=window.cgHoldStudio;delete window.cgHoldStudio;
 let loading=false;
 const faces=window.cgFaceStudio;delete window.cgFaceStudio;
 const renderer=window.cg4Renderer;delete window.cg4Renderer;
 if(location.pathname!=='/'||!window.RTCPeerConnection||!window.RTCRtpSender)return;
 // Wrap the 3.x hold controller. Every Studio switch passes through its
 // replaceTrack implementation, including switches during a hold.
 const pc=RTCPeerConnection.prototype,sp=RTCRtpSender.prototype;
 const swap=sp.replaceTrack,bindings=new Map(),pipes=new Map();
 let cfg={enabled:false},screen,photo,media='ready',problem='',generation=0;
 let localVideo=null,selected=null,overlay=null,studioVisible=false,lastIdle='';
 const localSelector='#local-video-wrapper > video#local-video';
 const held=()=>!['ready','stuttering'].includes(media);
 const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
 const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
 const tell=(state,health,rate='',warn=false)=>document.dispatchEvent(new CustomEvent('cg4-info',{detail:{state,health,rate,warn}}));
 let outfit=null,roomFeed=null,roomMix=null;
 const processing=()=>cfg.enabled||!!roomMix;
 document.addEventListener('cg-duo-feed',e=>{
   const el=e.composedPath()[0];
   if(el instanceof HTMLCanvasElement&&el.id==='duo-base'){roomFeed=e.detail==='on'?el:null;clean()}
 },true);
 document.addEventListener('cg-duo-route',e=>{
   const el=e.composedPath()[0];
   if(!(el instanceof HTMLCanvasElement)||el.id!=='duo-preview')return;
   const before=processing();
   roomMix=e.detail==='on'?el:null;
   for(const p of pipes.values())p.flush();
   if(before!==processing())switchTracks();
   clean();
 },true);
 document.addEventListener('cg-fit-route',e=>{
   const target=e.composedPath()[0];
   if(target instanceof HTMLCanvasElement&&target.id==='fit-result'){
     outfit=target.dataset.live==='1'?target:null;
     for(const pipe of pipes.values())pipe.flush();
   }
 },true);
 const needFace=faces.needs;
 function vision(update){
   const frame=document.createElement('iframe'),channel=new MessageChannel(),port=channel.port1;
   const origin='chrome-extension://hmnojamilcdalagcpkbagfglddbjapbh';
   let ready=false,busy=false,dead=false,last=0;
   frame.hidden=true;frame.title='Local camera effects';frame.src=origin+'/vision/index.html';
   frame.onload=()=>{if(!dead)frame.contentWindow.postMessage('init',origin,[channel.port2])};
   port.onmessage=({data})=>{if(data.ready)ready=true;else{busy=false;update(data)}};
   document.documentElement.append(frame);
   return {close(){dead=true;port.close();frame.remove()},async request(v,now,track,segment){
     if(!ready||busy||now-last<(track?43:70))return;
     busy=true;last=now;
     try{
       const width=Math.min(v.videoWidth||v.width,track?512:384);
       const img=await createImageBitmap(v,{resizeWidth:width,resizeHeight:Math.round(width*(v.videoHeight||v.height)/(v.videoWidth||v.width))});
       if(dead){img.close();return}
       port.postMessage({frame:img,track,segment},[img]);
     }catch(e){busy=false;update({error:e.message})}
   }};
 }
 function pipeline(raw){
   const settings=raw.getSettings(),scale=Math.min(1,1280/(settings.width||640),960/(settings.height||480));
   const w=2*Math.round((settings.width||640)*scale/2),h=2*Math.round((settings.height||480)*scale/2);
   const v=Object.assign(document.createElement('video'),{muted:true,playsInline:true,srcObject:new MediaStream([raw])});
   const out=canvas(w,h),ctx=out.getContext('2d',{alpha:false}),work=canvas(w,h),mix=work.getContext('2d',{alpha:false});
   const gpu=canvas(w,h),track=out.captureStream(30).getVideoTracks()[0];
   let gl,ai,detected,mask,error='',updated=0,start=0,lastAI=0,last=0,count=0,rate='',since=performance.now(),timer,closed=false;
   let cx=.5,cy=.5,burst=-5000,reacting=false,reaction=0,queue=[],previous=false;
   let painted=false;
   function flush(){
     painted=false;
     queue=[];previous=false;mask=detected=null;updated=0;burst=-5000;reacting=false;
     ctx.fillStyle='#10191c';ctx.fillRect(0,0,w,h);
   }
   function reset(){flush();ai?.close();ai=null;error='';start=0;since=performance.now();count=0;rate=''}
   function update(data){
     if(data.error){error=data.error;return}
     if(raw.muted||!raw.enabled||held())return;
     const now=performance.now();
     detected=faces.track(data,w,h,detected,now-updated);updated=now;mask=data.mask;
     if(!detected){reacting=false;burst=-5000;return}
     if(reaction!==cfg.react){reaction=cfg.react;reacting=false;burst=-5000}
     const score=faces.reaction(detected,reaction);
     const threshold=reaction===2 ? .49 : reaction===1 ? .45 : .35;
     if(!reacting&&score>threshold&&now-burst>1650){burst=now;reacting=true}
     if(score<threshold*.6)reacting=false;
   }
   let fitted;
   function draw(now,c){
     let picture=v;
     if(outfit&&outfit.isConnected&&raw===selected){
       fitted??=canvas(w,h);
       const k=Math.max(w/outfit.width,h/outfit.height);
       fitted.getContext('2d').drawImage(outfit,(w-k*outfit.width)/2,(h-k*outfit.height)/2,k*outfit.width,k*outfit.height);
       picture=fitted;
     }
     if(!gl)gl=renderer(gpu);
     const wants=needFace(c);
     if(wants||c.bg){
       lastAI=now;
       if(!ai){ai=vision(update);start=now}
       if(!error)ai.request(picture,now,wants,!!c.bg);
     }else if(ai&&now-lastAI>4500){
       // A signed slider often passes through zero. Pause inference there
       // but retain the model briefly to avoid a reload while dragging.
       ai.close();ai=null;detected=mask=null;updated=0;error='';
     }
     const fresh=updated&&now-updated<700,f=wants&&updated&&now-updated<Math.max(220,1400/c.fps)?detected:null;
     if(c.bg&&!(fresh&&mask)){ctx.fillStyle='#142126';ctx.fillRect(0,0,w,h);previous=false;painted=false;queue=[];return}
     gl.draw(picture,c,f,mask,photo,now);
     const z=c.zoom/100*(c.follow?1.35:1),r=c.angle*Math.PI/180;
     const max=.5-.5/z;
     cx+=((c.follow&&f?f.box[0]:.5)-cx)*.14;cy+=((c.follow&&f?f.box[1]:.5)-cy)*.14;
     const x=clamp(cx+c.pan/100*max,.5-max,.5+max),y=clamp(cy+c.tilt/100*max,.5-max,.5+max);
     mix.save();mix.globalAlpha=previous?1-c.trail/100:1;
     if(!c.trail||!previous){mix.fillStyle='black';mix.fillRect(0,0,w,h)}
     mix.translate(w/2,h/2);mix.rotate(r);mix.scale(c.mirror?-z:z,z);mix.translate(-x*w,-y*h);
     mix.drawImage(gpu,0,0);if(f&&(c.gear||c.react))faces.draw(mix,f,c,now,c.react===reaction?burst:-5000);
     mix.restore();previous=true;
     if(c.lag){
       const limit=Math.max(4,Math.floor(48*1024*1024/(w*h*4)));
       let reuse;
       while(queue.length&&now-queue[0].time>=c.lag){reuse=queue.shift().img;ctx.drawImage(reuse,0,0);painted=true}
       if(queue.length<limit&&(!queue.length||now-queue.at(-1).time>=c.lag/limit)){
         const img=reuse||canvas(w,h);img.getContext('2d').drawImage(work,0,0);queue.push({time:now,img});
       }
     }else{queue=[];ctx.drawImage(work,0,0);painted=true}
   }
   function loop(){
     if(closed)return;
     const now=performance.now(),c=cfg,active=processing(),paused=held()&&media!=='busy';
     timer=setTimeout(loop,active?Math.min(65,Math.max(10,Math.floor(500/c.fps))):90);
     if(raw.readyState==='ended'){finish();return}
     if(loading||(!active&&!studioVisible))return;
     if(!raw.enabled||raw.muted||paused){
       if(previous||queue.length||updated)flush();
       if(raw===selected){
         if(!raw.enabled||raw.muted)removeOverlay();
         preview(null,paused?'F8 · '+media:'Camera muted',paused?'F8 hold · check the media indicator before resuming.':'The camera track is muted.','',false);
       }
       return;
     }
     if(v.readyState<2){
       if(raw===selected)preview(null,'Camera starting','Waiting for the first frame from OmeTV.','',false);
       return;
     }
     if(now-last<1000/(active?c.fps:15)-2)return;
     last=now;
     try{
       if(c.enabled)draw(now,c);
       if(raw===selected&&roomFeed?.isConnected&&c.enabled&&painted){
         if(roomFeed.width!==w||roomFeed.height!==h){roomFeed.width=w;roomFeed.height=h}
         roomFeed.getContext('2d',{alpha:false}).drawImage(out,0,0);
         roomFeed.dataset.stamp=String(now);
       }
       if(roomMix){
         // Consume only recent composed frames and never feed a previous mix back into the preview.
         const fresh=roomMix.isConnected&&now-Number(roomMix.dataset.stamp)<450;
         if(fresh||!c.enabled){
           ctx.drawImage(fresh?roomMix:v,0,0,w,h);painted=true;
         }
       }
       if(raw!==selected)return;
       count++;
       if(now-since>=1000){
       rate=active?Math.round(count*1000/(now-since))+' fps · '+(performance.now()-now).toFixed(1)+' ms draw'+(c.lag?' + '+c.lag+' ms':''):'';
         since=now;count=0;
       }
       const usesVision=needFace(c)||c.bg;
       const warm=usesVision&&ai&&(!updated||now-updated>700);
       const health=usesVision&&error?'Vision unavailable · '+error:warm?(now-start>9000?'Vision stalled. Check the extension and reload.':'Preparing local vision…'):
         c.bg===5&&!photo?'Choose a photo. Using graphite.':needFace(c)&&!detected?'Searching for a face':
         (usesVision?'Local AI · '+(detected?'Face tracked ':'')+(mask?'Background active':''):'Local processing · F8 controls camera and mic');
       const attached=[...bindings].some(([s,b])=>b.raw===raw&&s.track===(active?track:raw));
       const state=roomMix?(attached&&roomMix.isConnected&&now-Number(roomMix.dataset.stamp)<450?'Room · sender':'Room · local'):attached?(active?'Studio · sender':'Original · sender'):(active?'Studio · local':'Original · local');
       if(active&&c.selfView&&localVideo)paintSelf(out);
       preview(active?out:v,state,active?health:'Original camera · choose a look and press Apply.',rate,!!error||!!(warm&&now-start>9000));
     }catch(e){flush();if(raw===selected){removeOverlay();preview(null,'Studio error',e.message,'',true)}}
   }
   function finish(){
     for(const [sender,b] of bindings)if(b.raw===raw)bindings.delete(sender);
     dispose();clean();
   }
   function dispose(){
     if(closed)return;closed=true;clearTimeout(timer);ai?.close();gl?.close();track.stop();v.srcObject=null;queue=[];
     raw.removeEventListener('ended',finish);pipes.delete(raw);
   }
   raw.addEventListener('ended',finish);
   v.play().catch(()=>{if(!closed)problem='Camera preview could not start.'});
   timer=setTimeout(loop,0);
   return {track,dispose,reset,flush,frame(source){
     if(!raw.enabled||raw.muted||raw.readyState!=='live')return;
     if(source===track)return painted&&out;
     if(source===raw&&v.readyState>=2)return v;
   },play(){if(detected&&cfg.react&&!held()){reaction=cfg.react;burst=performance.now();reacting=true}}};
 }
 // Only mirror a completed output frame. Never replace the site's srcObject,
 // play/pause its camera, or give the page a reference to the sender canvas.
 function removeOverlay(){overlay?.remove();overlay=null}
 function paintSelf(src){
   if(!localVideo.isConnected||!localVideo.matches(localSelector))return;
   if(!overlay||overlay.previousElementSibling!==localVideo){
     removeOverlay();
     overlay=canvas(src.width,src.height);
     overlay.dataset.cg4Self='';
     overlay.setAttribute('aria-hidden','true');
     // The local player is mirrored and cropped. Stay in its stacking order,
     // below the hover menu and camera controls. Never intercept clicks.
     overlay.style.cssText='position:absolute;inset:-0.5%;width:101%;height:101%;display:block;pointer-events:none;object-fit:cover;z-index:auto;max-width:none;max-height:none';
     const style=getComputedStyle(localVideo);
     overlay.style.transform=style.transform;
     overlay.style.objectPosition=style.objectPosition;
     localVideo.after(overlay);
   }
   if(overlay.width!==src.width||overlay.height!==src.height){
     overlay.width=src.width;overlay.height=src.height;
   }
   overlay.getContext('2d',{alpha:false}).drawImage(src,0,0);
 }
 let lastInfo=0;
 function preview(src,state,health,rate,warn){
   if(studioVisible&&screen){
     const g=screen.getContext('2d'),w=screen.width,h=screen.height;
     g.clearRect(0,0,w,h);
     if(src){
       const a=src.videoWidth||src.width,b=src.videoHeight||src.height,k=Math.min(w/a,h/b);
       g.drawImage(src,(w-k*a)/2,(h-k*b)/2,a*k,b*k);
     }
   }
   if(performance.now()-lastInfo<180)return;
   lastInfo=performance.now();
   tell(problem?'Check camera':state,problem||health||'Outgoing tracks held · F8 to resume',rate,warn||!!problem);
 }
 function get(raw){
   if(!pipes.has(raw))pipes.set(raw,pipeline(raw));
   return pipes.get(raw);
 }
 function route(raw){return processing()?get(raw).track:raw}
 function clean(){
   // Before Start and between partners there is no sender. Borrow the one
   // live track already attached to OmeTV's self-view. Never call getUserMedia.
   studioVisible=!!screen?.getClientRects().length;
   const player=document.querySelector(localSelector);
   const stream=player?.srcObject;
   const list=stream instanceof MediaStream?stream.getVideoTracks().filter(t=>camera(t)&&t.readyState==='live'):[];
   const local=list.length===1?list[0]:null;
   const active=new Set();
   for(const [sender,b] of bindings){
     if(b.peer?.signalingState==='closed'||b.raw?.readyState==='ended'){bindings.delete(sender);continue}
     if(b.raw)active.add(b.raw);
   }
   // If the site uses a different camera clone on a call, preview the actual
   // outbound source. Do not run two vision models or route a preview to a peer.
   const wantLocal=!!local&&(studioVisible||roomFeed||(processing()&&cfg.selfView));
   const next=active.has(local)?local:active.values().next().value||(wantLocal?local:null);
   if(next!==selected||localVideo!==player||(!processing()&&!loading)||cfg.selfView===false||!local)removeOverlay();
   localVideo=local?player:null;
   if(next!==selected){
     selected=next;lastInfo=0;problem='';
     if(screen)screen.getContext('2d').clearRect(0,0,screen.width,screen.height);
   }
   if(selected)active.add(selected);
   for(const [raw,p] of pipes)if(!active.has(raw))p.dispose();
   if(selected){
     lastIdle='';get(selected);
   }else if(!loading){
     const idle=cfg.enabled?'Effects ready when OmeTV starts your camera.':'Waiting for OmeTV’s local camera. No device opened.';
     if(lastIdle!==idle){tell('Waiting for camera',idle);lastIdle=idle}
   }
 }
// Sample only the routed picture, once, before the hold clears Studio.
 // Do not open a device or fall back to raw video behind a Studio effect.
 if(studio)studio.start=source=>{
   clean();
   const local=localVideo?.srcObject?.getVideoTracks()[0];
   let image;
   if(source){
     for(const pipe of pipes.values()){
       image=pipe.frame(source);
       if(image)break;
     }
   }else if(processing()){
     const pipe=pipes.get(local);
     image=pipe?.frame(pipe.track);
   }
   if(!image&&!processing()&&local&&(!source||source===local)&&local.enabled&&!local.muted&&localVideo.readyState>=2)image=localVideo;
   if(!image)return;
   const width=image.videoWidth||image.width,height=image.videoHeight||image.height;
   if(!(width&&height))return;
   const scale=Math.min(1,1280/width,960/height);
   const w=2*Math.round(width*scale/2),h=2*Math.round(height*scale/2),size=Math.min(w,h);
   // Overscan the downsampled still to keep blurred edges fully opaque.
   const small=canvas(Math.ceil(w/4),Math.ceil(h/4)),s=small.getContext('2d',{alpha:false});
   const pad=Math.ceil(size*.019);
   s.filter='blur('+Math.max(1,size*.0055)+'px) brightness(0.72)';
   if(!s.filter?.includes('blur'))return;
   s.drawImage(image,-pad,-pad,small.width+2*pad,small.height+2*pad);
   const out=canvas(w,h),g=out.getContext('2d',{alpha:false});
   const radius=size*.052,tau=Math.PI*2;
   const ring=g.createConicGradient(0,w/2,h/2);
   ring.addColorStop(0,'rgba(255,255,255,0)');
   ring.addColorStop(.45,'rgba(255,255,255,.36)');
   ring.addColorStop(.96,'white');
   function draw(){
     g.drawImage(small,0,0,w,h);
     g.save();
     g.translate(w/2,h/2);
     g.rotate(performance.now()*tau/940);
     g.translate(-w/2,-h/2);
     g.lineWidth=Math.max(2,size*.010);
     g.strokeStyle=ring;g.lineCap='round';
     g.beginPath();g.arc(w/2,h/2,radius,0,tau*.965);g.stroke();
     g.restore();
   }
   draw();
   const track=out.captureStream(30).getVideoTracks()[0];
   if(!track)return;
   loading=true;
   const timer=setInterval(()=>{
     draw();
     if(localVideo&&cfg.selfView!==false)paintSelf(out);
     preview(out,source?'Loading loop':'Local preview','Blurred still · F8 to resume','',false);
   },33);
   return {track,stop(){
     clearInterval(timer);track.stop();loading=false;removeOverlay();
     small.width=out.width=0;
     if(screen)screen.getContext('2d').clearRect(0,0,screen.width,screen.height);
   }};
 };

 function bind(peer,sender,raw){
   if(!sender||raw?.kind!=='video')return;
   const b={peer,raw};bindings.set(sender,b);
   if(raw.readyState==='live')get(raw);
   else bindings.delete(sender);
   clean();
 }
 const camera=t=>t instanceof MediaStreamTrack&&t.kind==='video'&&!t.getSettings().displaySurface;
 // srcObject changes and track swaps need not change any DOM attributes.
 document.addEventListener('cg4-view',clean);
 for(const type of ['loadedmetadata','playing','emptied'])document.addEventListener(type,e=>{
   if(e.target?.matches?.(localSelector))clean();
 },true);
 setInterval(()=>{if(studioVisible||selected||(processing()&&cfg.selfView))clean()},400);
 for(const name of ['addTrack','addTransceiver']){
   const add=pc[name];
   pc[name]=function(raw,...args){
     const use=camera(raw);
     let result;
     try{result=add.call(this,use?route(raw):raw,...args)}catch(e){clean();throw e}
     const sender=name==='addTrack'?result:result.sender;
     owners.set(sender,this);
     if(use)bind(this,sender,raw);
     return result;
   };
 }
 const owners=new WeakMap();
 for(const name of ['getSenders','getTransceivers']){
   const orig=pc[name];pc[name]=function(...args){
     const list=orig.apply(this,args);for(const x of list)owners.set(x.sender||x,this);return list;
   };
 }
 if(pc.addStream){
   const add=pc.addStream;
   pc.addStream=function(stream){
     const tracks=stream.getTracks(),mapped=tracks.map(t=>camera(t)?route(t):t);
     const before=new Set(this.getSenders());
     const result=add.call(this,processing()?new MediaStream(mapped):stream);
     const added=this.getSenders().filter(s=>!before.has(s));
     tracks.forEach((t,i)=>{if(camera(t))bind(this,added.find(s=>s.track===mapped[i])||added[i],t)});
     return result;
   }
 }
 sp.replaceTrack=function(raw){
   const old=bindings.get(this),peer=old?.peer||owners.get(this);
   if(!camera(raw)&&!old)return swap.call(this,raw);
   if([...pipes.values()].some(p=>p.track===raw))return swap.call(this,raw);
   const b={peer,raw:camera(raw)?raw:null};bindings.set(this,b);
   const operation=swap.call(this,camera(raw)?route(raw):raw);
   return operation.then(()=>{
     if(bindings.get(this)!==b)return;
     if(camera(raw))bind(peer,this,raw);else{bindings.delete(this);clean()}
   },e=>{if(bindings.get(this)===b){if(old)bindings.set(this,old);else bindings.delete(this);clean()}throw e});
 };
 const remove=pc.removeTrack,close=pc.close;
 pc.removeTrack=function(s){const r=remove.call(this,s);bindings.delete(s);clean();return r};
 pc.close=function(){const r=close.call(this);for(const [s,b] of bindings)if(b.peer===this)bindings.delete(s);clean();return r};
 document.addEventListener('countrygate:media',e=>{
   media=e.detail;
   if(held()&&media!=='busy')for(const p of pipes.values())p.flush();
 });
 document.addEventListener('countrygate:boundary',()=>{for(const p of pipes.values())p.flush()});
 document.addEventListener('cg4-screen',e=>{const target=e.composedPath()[0];if(target instanceof HTMLCanvasElement)screen=target},true);
 document.addEventListener('cg4-react',()=>{for(const p of pipes.values())p.play()});
 document.addEventListener('cg4-photo',e=>{
   if(typeof e.detail!=='string'||!e.detail.startsWith('data:image/jpeg;base64,'))return;
   const img=new Image();img.onload=()=>photo=img;img.src=e.detail;
 });
 document.addEventListener('cg4-settings',e=>{
   const next=JSON.parse(e.detail),old=cfg;cfg=next;
   const changed=old.enabled!==cfg.enabled;
   for(const p of pipes.values()){
     if(changed)p.reset();
     else if(old.lag!==cfg.lag||old.bg!==cfg.bg)p.flush();
   }
   if((changed&&!roomMix)||problem)switchTracks();
   clean();
 });
 function switchTracks(){
     problem='';const id=++generation;
     for(const [sender,b] of bindings){
       if(!b.raw||b.raw.readyState!=='live')continue;
       swap.call(sender,route(b.raw)).catch(()=>{
         if(id===generation&&bindings.get(sender)===b)problem='Video switch failed. Previous track may still be live. Stop or reconnect.';
       });
     }
   }
})();
