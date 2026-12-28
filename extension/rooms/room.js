const CountryGateRoom=(()=>{
 const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
 const code=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),n=>alphabet[n%32]).join('');
 const format=id=>id.match(/.{4}/g).join('-');
 const rawCode=v=>v.replace(/[\s-]/g,'').toUpperCase();
 const blank=canvas=>{const c=canvas.getContext('2d');c.fillStyle='#17272a';c.fillRect(0,0,canvas.width,canvas.height)};
 const video=()=>Object.assign(document.createElement('video'),{muted:true,playsInline:true,autoplay:true});
 const message=(target,type,detail)=>target.dispatchEvent(new CustomEvent(type,{bubbles:true,composed:true,detail}));
 function create(root,standalone=false){
   const get=id=>root.querySelector('#duo-'+id),show=(k,on)=>get(k).hidden=!on;
   const stage=get('preview'),base=get('base'),mix=CGMixer.create(get,chrome.storage.local);
   const status=(text,bad=false)=>{get('info').textContent=text;get('info').dataset.error=String(bad)};
   const quick=root.querySelector('#duo-quick');
   let room=null,held=false;
   show('policy',!standalone);
   function showMode(s){
     const on=!!s,host=!!s?.host;
     show('idle',!on);show('inside',on);
     show('invite',host&&!s?.linked);show('edit',host);show('check',!!s?.pending);
     show('live',host&&!standalone);
     get('badge').textContent=!s?'Video only':s.paused||held?'Video paused':s.live?(s.sending?'Sending both':'Waiting for sender'):s.linked?'Connected':host?'Hosting':'Joining';
     get('label').textContent=!s?.linked?'Local preview':s.host?(s.live?(s.sending?'Sending both':'Waiting for call'):'Room preview'):'Host preview';
     get('pause').textContent=s?.paused?'Resume room':'Pause room';
     get('pause').disabled=!s?.local;
     get('live').textContent=s?.live?'Remove from camera':'Share both on camera';
     get('live').setAttribute('aria-pressed',String(!!s?.live));
     get('live').disabled=!s?.linked||held||s?.paused;
     if(quick){quick.hidden=!s;quick.textContent=s?.live?'End camera room':'Leave room'}
   }
   function route(s,on){
     if(!s.host||standalone)return;
     s.live=on;s.sending=false;
     message(stage,'cg-duo-route',on?'on':'off');showMode(s);
   }
   function leave(msg='Room closed.',bad=false){
     const s=room;if(!s)return;
     if(s.live)route(s,false);
     if(s.host&&!standalone)message(base,'cg-duo-feed','off');
     room=null;
     clearInterval(s.timer);clearTimeout(s.deadline);clearTimeout(s.drop);clearTimeout(s.expiry);
     for(const t of [s.tx,s.owned].flatMap(m=>m?.getTracks()||[]))t.stop();
     try{if(s.link?.open)s.link.send({kind:'left'})}catch{}
     try{s.call?.close();s.link?.close();s.peer?.destroy()}catch{}
     if(s.owned)s.local.srcObject=null;
     s.remote.srcObject=null;
     blank(stage);blank(base);
     get('key').value=get('code').value='';get('consent').checked=false;
     showMode(null);status(msg,bad);
   }
   function deadline(s,ms,msg){
     clearTimeout(s.deadline);
     s.deadline=setTimeout(()=>{if(room===s)leave(msg,true)},ms);
   }
   function protect(s){
     if(room!==s)return;
     const pause=held||s.paused;
     for(const t of s.tx?.getVideoTracks()||[])t.enabled=!pause;
     if(pause){blank(stage);blank(s.send);blank(base);base.dataset.stamp='0'}
     if(s.paused&&s.live)route(s,false);
     showMode(s);
   }
   function draw(s){
     if(s!==room||held||s.paused)return;
     const v=s.local;
     if(!v)return;
     const track=v.srcObject?.getVideoTracks?.()[0];
     if(!track||track.readyState!=='live'||(!standalone&&v!==document.querySelector('#local-video-wrapper > video#local-video'))){
       leave('Camera changed. Create a new room to share it.',true);return;
     }
     if(track.muted||!track.enabled||v.readyState<2||v.paused){blank(stage);blank(s.send);return}
     const remote=s.remote.readyState>=2&&s.remote.videoWidth>0&&!s.remote.paused&&s.remote.srcObject?.getVideoTracks()[0]?.readyState==='live'?s.remote:null;
     if(s.linked&&!remote){
       if(s.live)route(s,false);
       blank(stage);
       return;
     }
     if(remote&&!s.linked){
       clearTimeout(s.deadline);clearTimeout(s.expiry);s.linked=true;
       if(!s.host)resize(stage,remote);
       showMode(s);status(s.host?'Connected. Adjust the layout before applying.':'Connected. Your friend controls the layout.');
     }
     const useBase=s.host&&performance.now()-Number(base.dataset.stamp)<250;
     mix.render(useBase?base:v,remote,!s.host&&!!remote);
     if(!s.host)CGMixer.cover(s.send.getContext('2d'),v,0,0,s.send.width,s.send.height);
     if(s.live)stage.dataset.stamp=String(performance.now());
   }
   function resize(canvas,source){
     const a=(source.videoWidth||640)/(source.videoHeight||480);
     const w=Math.min(960,Math.max(320,source.videoWidth||640),720*a);
     canvas.width=2*Math.round(w/2);canvas.height=2*Math.round(w/a/2);
   }
   function watchCall(s,call){
     s.call=call;
     call.on('stream',stream=>{
       if(room!==s||s.call!==call)return;
       const t=stream.getVideoTracks()[0];
       if(!t)return;
       t.addEventListener('ended',()=>{if(room===s)leave('Your friend stopped sharing.')});
       s.remote.srcObject=new MediaStream([t]);s.remote.play().catch(()=>{if(room===s)leave('Could not play your friend’s video.',true)});
     });
     call.on('error',()=>{if(room===s)leave('Video connection failed. Try another network.',true)});
     call.on('close',()=>{if(room===s)leave('Your friend left.')});
     const pc=call.peerConnection;
     pc?.addEventListener('connectionstatechange',()=>{
       if(room!==s)return;
       if(['failed','closed'].includes(pc.connectionState))leave('Video connection ended.');
       if(pc.connectionState==='disconnected'){
         if(s.live)route(s,false);
         blank(stage);clearTimeout(s.drop);
         s.drop=setTimeout(()=>{if(room===s)leave('Connection lost.',true)},6500);
       }
       if(pc.connectionState==='connected')clearTimeout(s.drop);
     });
   }
   function control(s,link){
     if(s!==room||s.link){link.close();return}
     s.link=link;
     link.on('open',()=>{
       if(s!==room){link.close();return}
       if(!s.host){
         link.send({kind:'request',version:1});
         status('Waiting for the host. Confirm '+s.pin+' with your friend.');
       }
     });
     link.on('data',data=>{
       if(room!==s||s.link!==link)return;
       if(data?.kind==='left')return leave('Your friend left the room.');
       if(data?.kind==='declined')return leave('The host declined the request.');
       if(data?.kind==='request'&&s.host&&!s.accepted&&data.version===1&&/^cg5guest-[A-Z2-9]{12}-\d{4}$/.test(link.peer)){
         if(s.ready)return;
         s.ready=true;
         if(s.approved){accept(s);return}
         s.pending=true;get('match').textContent='Friend request · '+link.peer.slice(-4);
         showMode(s);status('Accept only if the digits match.');deadline(s,60000,'Request expired. Start a new room.');
       }
     });
     link.on('close',()=>{if(room===s&&s.link===link)leave('Room connection closed.')});
     link.on('error',()=>{if(room===s)leave('Could not reach the other device. Test VPN setup on both devices.',true)});
   }
   async function start(host){
     if(room)return;
     const id=host?code():rawCode(get('code').value);
     if(!host&&(id.length!==12||[...id].some(c=>!alphabet.includes(c))))return status('Enter all 12 characters of the room code.',true);
     if(!host&&!get('consent').checked)return status('Confirm that you want to share video with the host.',true);
     const s=room={host,remote:video(),send:host?stage:document.createElement('canvas'),pin:String(1000+crypto.getRandomValues(new Uint16Array(1))[0]%9000)};
     get('key').value='';get('copy').textContent='Copy code';get('copy').disabled=true;
     showMode(s);status('Preparing your camera…');
     try{
       const {cgTurn:t}=await chrome.storage.local.get('cgTurn');
       if(room!==s)return;
       const force=t?.mode==='relay',iceServers=[];
       if(t)iceServers.push({urls:t.urls,username:t.username,credential:t.credential});
       if(!force){
         iceServers.push({urls:['stun:stun.cloudflare.com:3478','stun:stun.l.google.com:19302']});
         if(!t)iceServers.push({urls:['eu','us'].flatMap(region=>{
           const url='turn:'+region+'-0.turn.peerjs.com:3478';
           return [url,url+'?transport=tcp'];
         }),username:'peerjs',credential:'peerjsp'});
       }
       const config={iceServers,iceTransportPolicy:force?'relay':'all'};
       if(standalone){
         const media=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:960},height:{ideal:720},frameRate:{ideal:24}},audio:false});
         if(room!==s){media.getTracks().forEach(t=>t.stop());return}
         s.owned=media;s.local=video();s.local.srcObject=media;await s.local.play();
       }else{
         s.local=document.querySelector('#local-video-wrapper > video#local-video');
         if(!s.local?.srcObject?.getVideoTracks?.().length||s.local.readyState<2||s.local.paused)
           return leave('Wait for your camera preview, or open Camera room from the extension icon.',true);
       }
       if(room!==s)return;
       resize(stage,s.local);resize(s.send,s.local);blank(stage);
       if(host&&!standalone)message(base,'cg-duo-feed','on');
       s.tx=s.send.captureStream(24);
       protect(s);draw(s);if(room!==s)return;
       s.timer=setInterval(()=>draw(s),40);
       status('Connecting to PeerJS…');deadline(s,22000,'Room service unavailable. Check your network and retry.');
       const hostId='cg5room-'+id;
       const peer=s.peer=new Peer(host?hostId:'cg5guest-'+code()+'-'+s.pin,{secure:true,debug:0,config});
       peer.on('open',()=>{
         if(room!==s)return;
         clearTimeout(s.deadline);
         if(host){
           get('key').value=format(id);get('copy').disabled=false;status('Share this code privately. It expires in 10 minutes.');
           s.expiry=setTimeout(()=>{if(room===s&&!s.linked)leave('Unused room expired.')},600000);
         }else{
           status('Connecting. Confirm '+s.pin+' with your friend.');
           control(s,peer.connect(hostId,{reliable:true,serialization:'json'}));
           deadline(s,110000,'No answer. Check the code and VPN setup with your friend.');
         }
       });
       peer.on('connection',link=>{
         if(!host||room!==s||s.link){link.on('open',()=>link.close());return}
         if(!/^cg5guest-[A-Z2-9]{12}-[0-9]{4}$/.test(link.peer)){link.close();return}
         control(s,link);
         s.pending=true;
         get('match').textContent='Friend request · '+link.peer.slice(-4);
         showMode(s);
         status('Connecting to your friend. Check the digits before accepting.');
         deadline(s,45000,'The VPN blocked the connection or the peer went offline. Open VPN setup on both devices and test a relay.');
       });
       peer.on('call',call=>{
         if(host||room!==s||s.call||call.peer!==hostId||!s.link?.open){call.close();return}
         deadline(s,45000,'Could not establish video. Try a different network.');
         watchCall(s,call);call.answer(s.tx);status('Opening video…');
       });
       peer.on('error',err=>{
         if(room!==s)return;
         if(s.linked&&['network','socket-error','disconnected'].includes(err.type))return;
         leave(err.type==='peer-unavailable'?'Room not found. Check the code with your friend.':'Connection failed ('+err.type+'). Open VPN setup and test both devices.',true);
       });
       peer.on('disconnected',()=>{if(room===s&&!s.linked)leave('Room service disconnected. Try again.',true)});
     }catch(err){if(room===s)leave(err.name==='NotAllowedError'?'Allow camera access to enter the room.':'Could not start video. Check your camera and network. '+err.name,true)}
   }
   const click=(id,fn)=>get(id).onclick=e=>{if(e.isTrusted)fn()};
   click('host',()=>start(true));click('join',()=>start(false));click('leave',()=>leave());
   click('no',()=>{if(room?.link?.open)room.link.send({kind:'declined'});leave('Request declined. Code retired.')});
   function accept(s){
     if(!s?.host||s!==room||s.accepted)return;
     if(!s.ready||!s.link?.open){
       s.approved=true;s.pending=false;showMode(s);
       status('Accepted. Waiting for the network path. No video has been shared yet.');return;
     }
     s.accepted=true;s.pending=false;showMode(s);status('Opening video…');
     deadline(s,45000,'Could not establish video. Try a different network.');
     try{watchCall(s,s.peer.call(s.link.peer,s.tx))}catch{leave('Unable to start video.',true)}
   }
   click('yes',()=>{if(room?.pending)accept(room)});
   click('config',()=>chrome.runtime.sendMessage({type:'cg-options'}).catch(()=>status('Open the extension icon and choose VPN & updates.')));
   click('copy',async()=>{try{await navigator.clipboard.writeText(get('key').value);get('copy').textContent='Copied'}catch{get('key').select();status('Copy the selected code.')}});
   click('pause',()=>{if(room){room.paused=!room.paused;protect(room);status(room.paused?(standalone?'Room video paused.':'Room paused. Your normal camera can still be live on OmeTV.'):'Room video resumed.')}});
   click('live',()=>{if(room?.linked&&!held&&!room.paused){route(room,!room.live);status(room.live?'Mix ready. Waiting for the outgoing camera.':'Room preview only.')}});
   document.addEventListener('cg4-info',e=>{
     if(!room?.live||held||room.paused)return;
     const sending=e.detail?.state==='Room · sender';
     if(sending!==room.sending){
       room.sending=sending;showMode(room);
       status(sending?'Both cameras routed to the outgoing video. F9 restores your original.':'Mix ready. Waiting for the outgoing camera.');
     }
     if(e.detail?.state==='Check camera')status('Camera switch failed. Stop sharing and reconnect.',true);
   });
   if(quick)quick.onclick=e=>{if(e.isTrusted)leave()};
   document.addEventListener('countrygate:media',e=>{
     if(e.detail==='busy')return;
     held=e.detail!=='ready';if(room)protect(room);
   });
   document.addEventListener('cg-duo-original',()=>{if(room?.live){route(room,false);status('Camera mix removed. Your room is still connected.')}});
   window.addEventListener('pagehide',()=>leave());
   showMode(null);
 }
 return {create};
})();
