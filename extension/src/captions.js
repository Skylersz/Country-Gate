const CountryGateCaptions = (() => {
  const defaults = {mode:'auto',target:'original',position:'bottom',size:26,opacity:78,x:50,y:88,
    color:'white',weight:'600',width:68,lines:3,stay:5,stutter:'instant'};
  const markup = `
    <section id="subtitles" hidden>
      <div class="section-title"><h2>Live captions</h2><span class="muted">Local · NVIDIA GPU</span></div>
      <p class="helper" id="cap-status" role="status">Ask your partner before starting. Nothing is saved.</p>
      <label class="consent"><input type="checkbox" id="agree"> My current partner agreed to local captions</label>
      <button class="primary" id="cap-start" disabled>Start captions</button> <button id="warm">Prepare GPU</button>
      <div class="pair">
        <label>Speech<select id="mode"><option value="auto">Auto-detect</option><option value="mx">Mexican Spanish</option><option value="en">English</option></select></label>
        <label>Show<select id="target"><option value="original">Original language</option><option value="en">English</option><option value="es">Spanish</option></select></label>
      </div>
      <p class="helper">Mexican Spanish adds slang cues and keeps recognition in Spanish.</p>
      <div class="preview"><span>¿Qué onda, güey? ¿Jalas por unos tacos?</span></div>
      <div class="pair">
        <label>Position<select id="position"><option value="top">Top</option><option value="middle">Center</option><option value="bottom">Bottom</option><option value="left">Lower left</option><option value="right">Lower right</option><option value="custom">Custom</option></select></label>
        <label>Text color<select id="color"><option value="white">White</option><option value="#ffe686">Yellow</option><option value="#a4f2e2">Mint</option></select></label>
        <label hidden>Horizontal <output></output><input type="range" id="x" min="0" max="100"></label>
        <label hidden>Vertical <output></output><input type="range" id="y" min="0" max="100"></label>
        <label>Weight<select id="weight"><option value="400">Regular</option><option value="600">Semibold</option><option value="800">Bold</option></select></label>
        <label>Lines<select id="lines"><option>2</option><option>3</option><option>4</option><option>5</option></select></label>
        <label>Size <output></output><input type="range" id="size" min="14" max="54"></label>
        <label>Background <output></output><input type="range" id="opacity" min="0" max="100"></label>
        <label>Width <output></output><input type="range" id="width" min="25" max="94"></label>
        <label>Keep visible <output></output><input type="range" id="stay" min="2" max="12"></label>
      </div>
    </section>`;

  function create(shadow) {
    const find = sel => shadow.querySelector(sel);
    const start = find('#cap-start'), consent = find('#agree'), status = find('#cap-status');
    const quick = find('#cap-stop');
    // Keep speech text outside the dashboard's open shadow tree.
    const host = document.createElement('div');
    host.style.cssText = 'all:initial!important;position:fixed!important;inset:0!important;pointer-events:none!important;z-index:2147483644!important';
    const layer = host.attachShadow({mode:'closed'});
    const line = document.createElement('div');
    layer.append(line);
    document.documentElement.append(host);
    const cfg = {...defaults};
    let session, erase, consentMatch, prepared;
    const warm = find('#warm');
    function release() {
      const cached = prepared;
      prepared = null;
      if (cached) { clearTimeout(cached.timer); cached.port.disconnect(); }
      warm.textContent='Prepare GPU';
    }
    warm.onclick = e => {
      if (!e.isTrusted || session) return;
      if (prepared) { release(); status.textContent='GPU released.'; return; }
      const gpu = prepared = {port:chrome.runtime.connect({name:'captions'}),ready:false};
      warm.textContent='Cancel loading';
      status.textContent='Preparing GPU with silence. No audio is captured.';
      gpu.timer=setTimeout(()=>{ if (prepared===gpu) { release(); status.textContent='GPU released after inactivity.'; } },180000);
      gpu.port.onDisconnect.addListener(()=>{
        void chrome.runtime.lastError;
        if (prepared===gpu) { release(); status.textContent='Run Setup captions and reload the extension.'; }
      });
      gpu.port.onMessage.addListener(msg=>{
        if (prepared!==gpu) return;
        if (msg.error) { release(); status.textContent=msg.error; return; }
        gpu.ready=true;
        warm.textContent='Release GPU';
        status.textContent='GPU ready. Ask your partner before starting.';
      });
    };
    function style() {
      const common = 'white-space:pre-line;overflow-wrap:anywhere;border-radius:9px;padding:.23em .56em;text-align:center;text-shadow:0 1px 4px #0009;font:' +
        cfg.weight+' '+cfg.size+'px/1.3 system-ui;color:'+cfg.color+';background:rgba(0,0,0,'+cfg.opacity/100+')';
      for (const axis of ['#x','#y']) find(axis).parentElement.hidden = cfg.position !== 'custom';
      const positions = {custom:'left:'+cfg.x+'%;top:'+cfg.y+'%;translate:-'+cfg.x+'% -'+cfg.y+'%',top:'top:6%;left:50%;translate:-50% 0', middle:'top:50%;left:50%;translate:-50% -50%',
        bottom:'bottom:9%;left:50%;translate:-50% 0',left:'bottom:10%;left:3%',right:'bottom:16%;right:3%'};
      line.style.cssText = common+';position:absolute;width:max-content;max-width:'+cfg.width+'vw;box-sizing:border-box;overflow:hidden;max-height:calc('+cfg.lines+'lh + .46em);'+positions[cfg.position];
      line.hidden = !line.textContent;
      line.scrollTop = line.scrollHeight;
      find('.preview span').style.cssText = common+';font-size:'+Math.min(32,cfg.size)+'px';
      for (const [name,unit] of Object.entries({size:' px',x:'%',y:'%',opacity:'%',width:'%',stay:' s'}))
        find('#'+name).previousElementSibling.value = cfg[name]+unit;
    }
    function updateMode() {
      document.dispatchEvent(new CustomEvent('countrygate:mode',{detail:cfg.stutter}));
      find('#warning').hidden = cfg.stutter !== 'stutter';
      document.dispatchEvent(new Event('countrygate:media-query'));
    }
    function load(values) {
      for (const name of Object.keys(defaults)) {
        const field = find('#'+name);
        field.value = values?.[name] ?? defaults[name];
        if (!field.value) field.value = defaults[name];
        cfg[name] = field.value;
      }
      style(); updateMode();
    }
    load(defaults);
    chrome.storage.local.get('cgPreferences').then(data => load(data.cgPreferences)).catch(()=>{status.textContent='Preferences unavailable. Using defaults.';});
    for (const name of Object.keys(defaults)) {
      const field = find('#'+name);
      field.addEventListener('input',e => {
        if (!e.isTrusted) return;
        cfg[name] = field.value;
        style(); if (name === 'stutter') updateMode();
      });
      field.addEventListener('change',e => {
        if (e.isTrusted) chrome.storage.local.set({cgPreferences:{...cfg}});
      });
    }
    function match() {
      const snap = CountryGateOmeTV.inspect();
      if (snap.phase !== 'connected' || !snap.notice || document.hidden) return null;
      const tracks = new Set();
      for (const el of document.querySelectorAll('#app > #roulette #remote-video-wrapper :is(video,audio)')) {
        if (el.srcObject instanceof MediaStream)
          for (const track of el.srcObject.getAudioTracks()) if (track.readyState === 'live') tracks.add(track);
      }
      return tracks.size === 1 ? {notice:snap.notice,track:[...tracks][0],country:snap.country} : null;
    }
    function valid() {
      const next = match();
      return next && next.notice === consentMatch?.notice && next.track === consentMatch.track && next.country === consentMatch.country;
    }
    function stop(reason='Captions stopped. Ask again before restarting.') {
      const old = session;
      warm.hidden=false;
      session = null;
      consentMatch = null;
      if (old) {
        clearTimeout(old.timeout);
        old.port.disconnect();
        if (old.node) { if (old.node.port) old.node.port.close(); else old.node.onaudioprocess = null; old.node.disconnect(); }
        old.source?.disconnect();
        old.ctx.close().catch(()=>{});
        old.buffer.fill(0);
      }
      clearTimeout(erase);
      line.textContent = '';
      line.hidden = true;
      consent.checked = consent.disabled = false;
      start.disabled = true;
      quick.hidden = true;
      start.textContent = 'Start captions';
      status.textContent = reason;
      find('#mode').disabled = find('#target').disabled = false;
    }
    function guard() {
      if (consentMatch && !valid()) stop('Match or audio changed. Ask again before starting.');
    }
    CountryGateOmeTV.watch(guard);
    // srcObject changes don't necessarily produce a DOM mutation.
    setInterval(()=>{ if (consentMatch) guard(); },400);
    document.addEventListener('visibilitychange',guard);
    window.addEventListener('pagehide',()=>stop());
    document.addEventListener('click',e => {
      if (consentMatch && CountryGateOmeTV.isManualMatchAction(e)) stop();
    },true);
    consent.onchange = e => {
      if (!e.isTrusted) return;
      consentMatch = consent.checked ? match() : null;
      if (consent.checked && !consentMatch) return stop('Waiting for a connected match with one remote audio track.');
      start.disabled = !consentMatch;
      status.textContent = 'Only incoming speech is processed on this PC. Nothing is saved.';
    };
    quick.onclick = e => { if (e.isTrusted) stop(); };
    start.onclick = async e => {
      if (!e.isTrusted) return;
      if (session) return stop();
      if (!valid()) return stop('Check the current match and ask for permission again.');
      try {
        const ctx = new AudioContext({sampleRate:16000});
        const cached = prepared;
        prepared=null;
        warm.hidden=true;
        if (cached) clearTimeout(cached.timer);
        const port = cached?.port || chrome.runtime.connect({name:'captions'});
        const s = session = {ctx,port,buffer:new Int16Array(160000)};
        consent.disabled = find('#mode').disabled = find('#target').disabled = true;
        quick.hidden = false;
        quick.textContent = 'Loading · Stop';
        start.textContent = 'Stop captions';
        status.textContent = 'Loading Faster-Whisper on your GPU…';
        const timeout = () => {
          clearTimeout(s.timeout);
          s.timeout = setTimeout(()=>{ if (s === session) stop('GPU timeout. Check the local caption setup.'); },90000);
        };
        timeout();
        port.onDisconnect.addListener(()=>{
          void chrome.runtime.lastError;
          if (s === session) stop('Local service unavailable. Run Setup captions and reload the extension.');
        });
        let used=0, quiet=0, next=14336, busy=false, queued=null;
        function submit(final) {
          if ((!final && busy) || used < 6144) return;
          if (!valid()) return stop();
          const bytes = new Uint8Array(s.buffer.buffer,0,used*2);
          let raw='';
          for(let i=0;i<bytes.length;i+=8192) raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
          const request={pcm:btoa(raw),mode:cfg.mode,target:cfg.target,final};
          if (busy) queued=request;
          else { busy=true; timeout(); port.postMessage(request); }
          if (final) {
            s.buffer.fill(0);
            used=quiet=0; next=14336;
          } else next=used+14336;
        }
        function process(chunk) {
          if (session !== s) return;
          let square=0;
          for (const x of chunk) square+=x*x;
          const speech=square/chunk.length>.000006;
          if (!speech && !used) return;

          quiet=speech?0:quiet+chunk.length;
          if (used+chunk.length<=s.buffer.length) {
            for (const x of chunk) s.buffer[used++]=Math.max(-32768,Math.min(32767,x*32768));
          }
          const finalDue=quiet>=7168 || used>=153600;
          if (finalDue || used>=next) submit(finalDue);
        }
        const receive = async msg=>{
          if (s !== session) return;
          clearTimeout(s.timeout);
          if (!valid()) return stop();
          if (msg.error) return stop(msg.error);
          if (msg.ready) {
            try {
              // Some Chromium builds restrict extension worklets on a page.
              try {
                await ctx.audioWorklet.addModule(chrome.runtime.getURL('src/pcm.js'));
                if (session !== s) return;
                s.node=new AudioWorkletNode(ctx,'countrygate-frames',{channelCount:1,channelCountMode:'explicit'});
                s.node.port.onmessage=e=>process(e.data);
              } catch {
                if (session !== s) return;
                s.node=ctx.createScriptProcessor(1024,1,1);
                s.node.onaudioprocess=e=>process(e.inputBuffer.getChannelData(0));
              }
              if (!valid()) return stop();
              s.source=ctx.createMediaStreamSource(new MediaStream([consentMatch.track]));
              s.source.connect(s.node).connect(ctx.destination);
            } catch { return stop('Browser could not process remote audio. Check the player and try again.'); }
            quick.textContent='CC on · Stop';
            status.textContent='Listening locally. Switching matches stops captions.';
            return;
          }
          busy=false;
          if (msg.text) {
            line.textContent=msg.text;
            line.hidden=false;
            line.scrollTop=line.scrollHeight;
            quick.textContent=msg.language.toUpperCase()+' · Stop CC';
            clearTimeout(erase);
            erase=setTimeout(()=>{line.hidden=true;line.textContent='';},cfg.stay*1000);
          }
          if (queued) {
            busy=true;
            timeout();
            port.postMessage(queued);
            queued=null;
          } else if (used>=next) submit(false);
        };
        port.onMessage.addListener(receive);
        if (cached?.ready) receive({ready:true});
        await ctx.resume();
      } catch { stop('Unable to start local audio. Check the extension and reload.'); }
    };
  }
  return {create,markup};
})();
