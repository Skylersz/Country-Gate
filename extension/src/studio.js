const CountryGateStudio=(()=>{
  const sculpt=[
    ['Nose',[['noseSize','Nose size'],['nose','Width'],['lengthN','Length'],['bridge','Bridge width'],['tip','Tip size'],['tipLift','Tip lift']]],
    ['Eyes',[['eyes','Eye size'],['tiltEye','Outer tilt'],['brow','Brow height'],['gaze','Center gaze',0]]],
    ['Lips',[['lipWidth','Mouth width'],['fullness','Lip fullness']]],
    ['Contour',[['slim','Jaw taper'],['cheek','Cheek width'],['chin','Chin length']]],
    ['Skin',[['smooth','Skin smoothing',0],['rose','Blush',0],['relight','Face lighting',0]]]
  ].map(([name,items])=>[name,items.map(([id,label,min=-100])=>[id,label,min,100,0])]);
  const faceFields=sculpt.flatMap(g=>g[1]);
  const groups=[
    ['Face effects',[
      ['gear','Accessory',['Off','Smoke lenses','Gold crown','Velvet ears','Masquerade','Rose heart lenses','Cheek hearts','Freckles']],
      ['react','Reaction',['Off','Smile → hearts','Blink → glints','Open mouth → stars','Open mouth → hearts']]]],
    ['Light & color',[
      ['grade','Film stock',['Neutral','Teal & amber','Golden hour','Noir','Cool dusk']],
      ['light','Brightness',50,160,100],['contrast','Contrast',40,180,100],['sat','Saturation',0,200,100],
      ['warm','Warmth',-60,60,0]]],
    ['Background',[
      ['bg','Backdrop',['Original','Lens blur','Aurora','Sunset','Graphite','Photo']],
      ['blur','Blur radius',1,30,12]]],
    ['Framing',[
      ['mirror','Mirror',['Off','On']],['follow','Face tracking',['Off','Follow']],
      ['zoom','Zoom / crop',100,260,100],['angle','Rotation',-180,180,0],
      ['pan','Horizontal',-100,100,0],['tilt','Vertical',-100,100,0]]],
    ['Style & motion',[
      ['toon','Illustration',['Off','Cartoon','Anime']],['fps','Frame rate',1,30,30],
      ['pixel','Pixelation',0,48,0],['wave','Distortion',0,100,0],['vhs','VHS',0,100,0],
      ['glitch','Glitch',0,100,0],['trail','Motion trails',0,90,0],['lag','Video delay · ms',0,1000,0,50]]]
  ];
  const fields=[...faceFields,...groups.flatMap(g=>g[1])];
  const defaults=Object.fromEntries(fields.map(([id,,type,,v])=>[id,Array.isArray(type)?0:v]));
  function field([id,name,min,max,v,step=1]){
    const attr='id="fx-'+id+'" data-fx="'+id+'"';
    return '<label>'+name+(Array.isArray(min)?'<select '+attr+'>'+min.map((t,i)=>'<option value="'+i+'">'+t+'</option>').join('')+'</select>':
      '<output></output><input '+attr+' aria-label="'+name+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'">')+'</label>';
  }
  const markup=`<section hidden id="studio">
    <div class="lens"><div class="monitor"><canvas id="fx-view" width="480" height="270"></canvas>
    <span id="fx-state">Waiting for camera</span><span id="fx-rate"></span></div>
    <div class="fx-row"><button id="fx-power">Enable effects</button><button id="fx-clear">Reset</button>
    <button id="fx-original">Original</button></div>
    <label class="fx-self"><input id="fx-self" type="checkbox" role="switch" checked>Show effects in my OmeTV self-view</label>
    <p id="fx-health" role="status" class="helper">Waiting for OmeTV’s camera</p></div>
    ${CountryGateWear.markup}
    <details open class="sculpt"><summary>Face sculpt</summary>
      <div class="parts">${sculpt.map(([name],i)=>'<button data-part="'+i+'" aria-pressed="'+(i===0)+'">'+name+'</button>').join('')}</div>
      ${sculpt.map(([,fields],i)=>'<div class="pair" data-group="'+i+'" '+(i?'hidden':'')+'>'+fields.map(field).join('')+'</div>').join('')}
      <div class="sculpt-actions"><span>Double-click a slider to reset it.</span><button id="fx-reset-face">Reset face</button></div>
    </details>
    ${groups.map(([name,items],i)=>'<details '+(i===0?'open':'')+'><summary>'+name+'</summary><div class="pair">'+items.map(field).join('')+'</div>'+
    (i===2?'<input aria-label="Choose local background" type="file" accept="image/png,image/jpeg,image/webp" id="fx-photo"><p class="helper">Photos stay in this tab. Background masking can miss edges.</p>':
    i===0?'<div class="sculpt-actions"><span id="fx-tipline">Select a reaction to try it.</span><button id="fx-play" disabled>Play once</button></div>':
    i===4?'<p class="helper">Delay affects video only. F8 clears buffered frames.</p>':'')+'</details>').join('')}
    <div class="fx-row"><select id="fx-preset" aria-label="Camera look"><option>Soft portrait</option><option>Film night</option><option>Retro tape</option><option>Ink</option><option>Custom 1</option><option>Custom 2</option><option>Custom 3</option></select>
    <button id="fx-load">Apply</button><button id="fx-save">Save</button></div>
    <p class="helper" id="fx-note">Save to a custom slot. Effects start off on a fresh page.</p>
    <details><summary>Keyboard shortcuts</summary><div class="pair">${['Toggle effects','Next look','Original'].map((t,i)=>'<label>'+t+'<select id="fx-key'+i+'">'+['Off','F6','F7','F9','F10','Alt+1','Alt+2','Alt+3','Alt+4'].map(k=>'<option>'+k+'</option>').join('')+'</select></label>').join('')}</div></details>
  </section>`;
  const css=`
  #studio{padding-top:0} .lens{position:sticky;top:0;background:white;z-index:1;padding:12px 0 9px;border-bottom:1px solid var(--edge)}
  .monitor{background:radial-gradient(ellipse at top,#243b43,#10191c);border-radius:16px;position:relative;overflow:hidden}
  #fx-view{display:block;width:100%;height:clamp(94px,22vh,228px);object-fit:contain}
  .monitor span{position:absolute;color:white;background:#091419b8;border-radius:9px;padding:4px 8px;font:12px system-ui;bottom:9px;left:10px}
  #fx-rate{left:auto;right:10px;font-variant-numeric:tabular-nums}#fx-rate:empty{display:none}
  .fx-row{display:flex;gap:7px;margin-top:10px} .fx-row button,.fx-row select{padding:8px 12px;background:#f1f3f3;border-radius:11px;font-size:13px}
  .fx-row select,#fx-power{flex:1}#fx-power{background:#123731;color:white}#fx-power.on{background:#13755b}
  #studio summary{font-size:14px;color:#172527;font-weight:600;padding-bottom:8px}#studio details{padding:13px 1px 5px;border-bottom:1px solid #eee}
  #studio .pair{margin:7px 0 12px}#studio output{font-weight:400;color:#35665c}#studio input{accent-color:#13755b}
  #studio .sculpt .pair{margin:13px 0 5px;gap:9px 22px}
  .parts{display:flex;gap:2px;background:#f1f4f3;border-radius:12px;padding:3px}
  .parts button{flex:1;font-size:12px;padding:7px 0;border-radius:9px;color:#505e5a}
  .parts [aria-pressed=true]{background:#fff;color:#125642;box-shadow:0 1px 4px #17382720}
  .sculpt-actions{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:12px;color:#64706c;margin-bottom:6px}
  .sculpt-actions button{color:#106149;background:#e7f4ef;padding:6px 10px;border-radius:9px;white-space:nowrap}
  #studio .sculpt output{font-variant-numeric:tabular-nums}
  #studio .sculpt input[type=range]{margin:2px 0}
  #studio .sculpt input[min="-100"]{background:linear-gradient(#7f928d,#7f928d) center / 1px 16px no-repeat}
  #studio input[type=range],#studio select,#studio summary{scroll-margin-top:calc(22vh + 137px)}
  @media(max-height:790px){#fx-view{height:16vh}.lens{padding:7px 0}.fx-row{margin-top:6px}#studio details{padding-top:9px}}
  .fx-self{display:flex;align-items:center;gap:9px;font-size:13px;font-weight:550;margin:11px 0 6px;cursor:pointer}
  #fx-self{appearance:none;flex:none;width:34px;height:20px;border:0;border-radius:20px;background:#a3acab;padding:3px;cursor:pointer}
  #fx-self:checked{background:#13755b}#fx-self:before{content:"";display:block;background:white;width:14px;height:14px;border-radius:50%;box-shadow:0 1px 2px #0003}
  #fx-self:checked:before{transform:translateX(14px)}
  #fx-photo{max-width:100%;font-size:12px}#fx-health{font-size:12px}#fx-health.warn{color:#a33718}
  @media(max-height:610px){.lens{position:static}}`;
  function create(root){
    const get=id=>root.querySelector('#fx-'+id), power=get('power'),slot=get('preset'),note=get('note');
    let enabled=false,cfg={...defaults},keys=['F6','F7','F9'],saved=[],dirty=false;
    const looks=[{smooth:46,relight:34,warm:8,bg:1},{grade:1,contrast:113,sat:90},{fps:15,vhs:72,glitch:18,trail:25},{toon:2,contrast:109}];
    const send=()=>{
      power.textContent=enabled?'Effects on':'Enable effects';power.classList.toggle('on',enabled);
      power.setAttribute('aria-pressed',String(enabled));
      get('play').disabled=!enabled||!cfg.react;
      get('tipline').textContent=!cfg.react?'Select a reaction to try it.':!enabled?'Enable effects to try it.':'Plays on your outgoing video.';
      document.dispatchEvent(new CustomEvent('cg4-settings',{detail:JSON.stringify({...cfg,enabled,selfView:get('self').checked})}));
    };
    function show(){
      for(const [id] of fields){
        const el=get(id); el.value=String(cfg[id]);
        if(el.previousElementSibling)el.previousElementSibling.value=el.min==='-100'&&cfg[id]>0?'+'+el.value:el.value;
      }
      get('save').disabled=slot.selectedIndex<4;
      keys.forEach((k,i)=>get('key'+i).value=k);
    }
    function persist(){
      dirty=true;
      chrome.storage.local.set({cgStudio4:{saved,keys,selfView:get('self').checked}}).catch(()=>note.textContent='Could not save preferences.');
    }
    chrome.storage.local.get('cgStudio4').then(({cgStudio4:data})=>{
      if(data&&!dirty){saved=data.saved||[];keys=data.keys||keys;get('self').checked=data.selfView!==false;show();send()}
    }).catch(()=>note.textContent='Local storage unavailable.');
    get('self').onchange=e=>{if(e.isTrusted){send();persist()}};
    for(const [id] of fields)get(id).oninput=e=>{
      if(!e.isTrusted)return;
      cfg[id]=Number(e.target.value);show();send();
      if(!enabled)note.textContent='Enable effects to send this look.';
    };
    const act=(id,fn)=>get(id).onclick=e=>{if(e.isTrusted)fn()};
    for(const button of root.querySelectorAll('[data-part]'))button.onclick=()=>{
      for(const other of root.querySelectorAll('[data-part]'))other.setAttribute('aria-pressed',String(other===button));
      for(const panel of root.querySelectorAll('[data-group]'))panel.hidden=panel.dataset.group!==button.dataset.part;
    };
    for(const [id] of faceFields)get(id).ondblclick=e=>{
      if(e.isTrusted){cfg[id]=0;show();send()}
    };
    act('reset-face',()=>{for(const [id] of faceFields)cfg[id]=0;show();send()});
    act('play',()=>{if(enabled&&cfg.react)document.dispatchEvent(new Event('cg4-react'))});
    const fitting=CountryGateWear.create(root,()=>{enabled=true;send()});
    const toggle=()=>{if(enabled)fitting.stop();enabled=!enabled;send()};
    const original=()=>{document.dispatchEvent(new Event('cg-duo-original'));fitting.stop();enabled=false;send()};
    function load(){
      const i=slot.selectedIndex,look=i<4?looks[i]:saved[i-4];
      if(!look){note.textContent='Empty slot. Save your current look first.';return}
      cfg={...defaults,...look};enabled=true;show();send();note.textContent='Applied '+slot.value;
    }
    act('power',toggle);act('original',original);act('clear',()=>{fitting.stop();cfg={...defaults};show();send()});
    act('load',load);slot.onchange=show;
    act('save',()=>{if(slot.selectedIndex>=4){saved[slot.selectedIndex-4]={...cfg};persist();note.textContent='Saved '+slot.value}});
    get('photo').onchange=async e=>{
      const file=e.target.files[0];if(!e.isTrusted||!file)return;
      try{
        if(file.size>12582912||!['image/jpeg','image/webp','image/png'].includes(file.type))throw Error();
        const img=await createImageBitmap(file,{resizeWidth:1280});
        if(img.height>4096){img.close();throw Error()}
        const box=document.createElement('canvas');box.width=img.width;box.height=img.height;
        box.getContext('2d').drawImage(img,0,0);img.close();
        document.dispatchEvent(new CustomEvent('cg4-photo',{detail:box.toDataURL('image/jpeg',.9)}));
        cfg.bg=5;show();send();note.textContent='Photo loaded for this tab.';
      }catch{note.textContent='Choose a PNG, JPEG or WebP under 12 MB.'}
    };
    keys.forEach((_,i)=>get('key'+i).onchange=e=>{
      if(!e.isTrusted)return;
      const key=e.target.value;keys=keys.map(k=>k===key?'Off':k);keys[i]=key;show();persist();
    });
    window.addEventListener('keydown',e=>{
      if(!e.isTrusted||e.repeat||e.ctrlKey||e.metaKey||e.shiftKey||e.composedPath()[0]?.closest?.('input,textarea,select,[contenteditable=true]'))return;
      const key=(e.altKey?'Alt+':'')+e.code.replace('Digit',''),i=keys.indexOf(key);
      if(i<0||key==='Off')return;
      e.preventDefault();e.stopImmediatePropagation();
      if(i===0)toggle();else if(i===2)original();else{
        do{slot.selectedIndex=(slot.selectedIndex+1)%7}while(slot.selectedIndex>=4&&!saved[slot.selectedIndex-4]);
        load();
      }
    },true);
    document.addEventListener('cg4-info',e=>{
      const {state,rate,health,warn}=e.detail||{};
      get('state').textContent=state;get('rate').textContent=rate||'';
      get('health').textContent=!enabled&&health?.startsWith('Original camera')?'Enable effects to apply adjustments. Original restores the camera.':health;
      get('health').classList.toggle('warn',!!warn);
    });
    const visibility=new MutationObserver(()=>document.dispatchEvent(new Event('cg4-view')));
    visibility.observe(root.querySelector('dialog'),{attributes:true,attributeFilter:['open']});
    visibility.observe(root.querySelector('#studio'),{attributes:true,attributeFilter:['hidden']});
    show();get('view').dispatchEvent(new Event('cg4-screen',{composed:true,bubbles:true}));send();
  }
  return {markup,css,create};
})();
